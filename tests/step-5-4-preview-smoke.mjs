import { chromium } from "playwright";
import assert from "node:assert/strict";

const branch = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || "main";
const slug = branch.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 28).replace(/-$/g, "");
const base = String(process.env.PREVIEW_URL || (branch === "main" ? "https://flysmartglobal.pages.dev" : "https://" + slug + ".flysmartglobal.pages.dev")).replace(/\/$/, "");
async function get(path) {
  const response = await fetch(base + path, { headers: { "cache-control": "no-cache" } });
  const body = await response.text();
  assert.ok(response.ok, path + " returned HTTP " + response.status);
  return { response, body };
}

async function post(path, payload) {
  let response, data;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      response = await fetch(base + path, {
        method: "POST",
        headers: { "content-type": "application/json", "cache-control": "no-cache", origin: base },
        body: JSON.stringify(payload),
        // A stalled Pages → Worker → Workers AI request must not hold the
        // staging concurrency group until the entire job-level timeout.
        signal: AbortSignal.timeout(25000)
      });
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        throw new Error("Live Workers AI translation request timed out after 25 seconds for " +
          (payload.targetLanguage || "unknown locale") + "; the endpoint is unavailable, not a successful translation.");
      }
      throw error;
    }
    const rawBody = await response.text();
    try { data = JSON.parse(rawBody); } catch { data = null; }
    // Cloudflare Error 1027 may arrive as an HTML edge error page rather than
    // Worker JSON. Detect the raw response and stop immediately: no retry.
    const dailyQuotaError = response.status === 1027 ||
      data?.error_code === 1027 || data?.error_name === "workers_daily_limit" ||
      /error\s*1027|daily request limit|workers daily limit/i.test(rawBody);
    if (dailyQuotaError) return { response, data, rawBody, dailyQuotaError: true };
    // A 429 is also not retried here: the browser test should record an explicit
    // unavailable state, not amplify a shared API rate limit.
    if (response.status === 429) break;
    const retryable = response.status === 503 && /rate limit/i.test(data?.error || "");
    if (!retryable || attempt === 2) break;
    console.log("Transient translation rate limit; waiting 65 seconds before one retry", attempt);
    await new Promise(resolve => setTimeout(resolve, 65000));
  }
  return { response, data };
}

async function postThroughVerifiedPagesBridge(path, payload) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    last = await post(path, payload);
    const marker = last.response.headers.get("x-fsg-api-bridge");
    if (marker === "staging-pages-function") return last;
    const diagnostic = {
      attempt,
      status: last.response.status,
      finalUrl: last.response.url,
      redirected: last.response.redirected,
      bridge: marker,
      contentType: last.response.headers.get("content-type"),
      server: last.response.headers.get("server"),
      body: JSON.stringify(last.data).slice(0, 500)
    };
    console.warn("Pages API bridge marker missing; retrying without counting this as a translation:", JSON.stringify(diagnostic));
    // A branch-alias edge can briefly serve a stale deployment while Pages
    // finishes propagating. Retry only when the marker proves the request did
    // not traverse the Pages Function; do not retry Worker 429/quota responses.
    if (last.dailyQuotaError || last.response.status === 429 ||
        last.data?.error_code === 1027 || last.data?.error_name === "workers_daily_limit" || attempt === 3) {
      throw new Error("Preview API bridge was not invoked for " + payload.targetLanguage +
        ": " + JSON.stringify(diagnostic));
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  throw new Error("Preview API bridge verification failed for " + payload.targetLanguage);
}

const manifest = await get("/locales/manifest.json");
const localeData = JSON.parse(manifest.body);
assert.equal(localeData.languages.length, 15, "The deployed locale manifest must expose 15 languages.");
assert.ok(localeData.languages.some(item => item.code === "ar" && item.dir === "rtl"));
assert.ok(localeData.languages.some(item => item.code === "zh-cn"));
assert.ok(localeData.languages.some(item => item.code === "zh-tw"));

// The sitemap must expose each existing public page in every supported locale,
// with hreflang alternates rather than only listing EN/ES/VI URLs.
const sitemap = await get("/sitemap.xml");
const sitemapLocs = new Set([...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
for (const locale of localeData.languages.map(item => item.code)) {
  const expected = locale === "en" ? "/travel-tools/" : "/" + locale + "/travel-tools/";
  assert.ok(sitemapLocs.has("https://flysmartglobal.pages.dev" + expected),
    "Sitemap must include travel-tools route for " + locale);
}
assert.ok(sitemap.body.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
assert.match(sitemap.body, /hreflang="x-default"/);

// Validate all 12 public routes in every one of the 15 locales.
const sitemapRoutes = new Set([...sitemapLocs].map(url => {
  const pathname = url.replace("https://flysmartglobal.pages.dev", "");
  const parts = pathname.split("/").filter(Boolean);
  if (localeData.languages.some(item => item.code === (parts[0] || ""))) parts.shift();
  return "/" + parts.join("/") + (parts.length ? "/" : "");
}));
assert.equal(sitemapRoutes.size, 12, "Sitemap must represent all 12 public routes.");
for (const route of sitemapRoutes) {
  for (const locale of localeData.languages.map(item => item.code)) {
    const expectedPath = locale === "en" ? route : "/" + locale + (route === "/" ? "/" : route);
    assert.ok(sitemapLocs.has("https://flysmartglobal.pages.dev" + expectedPath),
      "Sitemap is missing " + locale + " version of " + route);
  }
}
const sitemapBlocks = [...sitemap.body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(match => match[1]);
assert.equal(sitemapBlocks.length, 180, "Sitemap must contain 12 routes × 15 locales.");
for (const block of sitemapBlocks) {
  assert.equal((block.match(/hreflang=/g) || []).length, 16,
    "Every localized URL must declare 15 language alternates and x-default.");
}

for (const code of ["de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]) {
  const page = await get("/" + code + "/travel-tools/");
  assert.equal(page.response.headers.get("x-fsg-route-locale"), code, code + " route locale must be preserved");
  assert.equal(page.response.headers.get("x-fsg-locale-fallback"), "true", code + " must be explicitly marked as English-source fallback");
  assert.match(page.body, new RegExp('FSG_ROUTE_LOCALE="' + code + '"'));
  assert.match(page.body, /FSG_CONTENT_LANGUAGE="en"/);
  assert.match(page.body, /fsg-language-switcher\.js/);
  assert.match(page.body, /fsg-global-dom-localizer\.js/);
  assert.match(page.body, new RegExp('<link rel="canonical" href="https://flysmartglobal\\.pages\\.dev/' + code + '/travel-tools/">'));
  assert.equal((page.body.match(/hreflang=/g) || []).length, 16,
    code + " page must expose all 15 hreflang alternates plus x-default.");
  if (code === "ar") {
    assert.match(page.body, /<html[^>]+lang="ar" dir="rtl"/i,
      "Arabic page must declare RTL direction at the document root.");
  }
}

const liveLocales = ["de","fr","it","pt","ja","ko","zh-cn","zh-tw","th","id","ar","ru"];
const liveResults = [];
let translationBlocked = false;
let quotaExhausted = false;
let rateLimited = false;
// Previous workflow attempts share the same GitHub-hosted egress IP and the
// Worker rate limit is per IP. Let any earlier run age out before reserving
// the 12 locale slots; then space calls so this smoke test does not burst.
console.log("Waiting 65 seconds for the shared per-IP translation window to clear.");
await new Promise(resolve => setTimeout(resolve, 65000));
for (const [localeIndex, locale] of liveLocales.entries()) {
  if (localeIndex > 0) await new Promise(resolve => setTimeout(resolve, 5200));
  console.log("Testing live Pages-to-staging Workers AI translation:", locale);
  const result = await postThroughVerifiedPagesBridge("/api/translate", {
    texts: ["A passport is required."],
    targetLanguage: locale,
    sourceLanguage: "en",
    cacheScope: "public-ui"
  });
  liveResults.push({ locale, ...result });
  const quota = result.data?.error_code === 1027 ||
    result.data?.error_name === "workers_daily_limit" ||
    (result.response.status === 503 && /daily usage allowance is exhausted/i.test(result.data?.error || ""));
  const limited = (result.response.status === 429 || result.response.status === 503) &&
    /rate.?limit/i.test(result.data?.error || "");
  if (quota || limited) {
    translationBlocked = true;
    quotaExhausted = quotaExhausted || quota;
    rateLimited = rateLimited || limited;
    console.warn("BLOCKED: live translation for " + locale + " is unavailable due to " +
      (quota ? "Cloudflare daily quota" : "shared API rate limit") +
      "; do not report 15-language translation as complete.");
    break;
  }
  assert.ok(result.response.ok, locale + " translation returned HTTP " + result.response.status + ": " + JSON.stringify(result.data));
  console.log("Live translation response received:", locale, "HTTP", result.response.status);
  assert.equal(result.data.ok, true, locale + " translation must return ok=true");
  assert.equal(result.data.targetLanguage, locale);
  assert.equal(result.data.provider, "Cloudflare Workers AI");
  assert.equal(result.data.machineTranslated, true);
  assert.equal(result.data.translations.length, 1);
  const translated = result.data.translations[0]?.text?.trim();
  assert.ok(translated && translated.length > 0, locale + " must return actual translated text.");
  assert.notEqual(translated.toLowerCase(), "a passport is required.",
    locale + " returned the original English source instead of a translation.");
  if (locale === "zh-cn") {
    assert.ok(translated.includes("护照") && !translated.includes("護照"),
      "zh-CN must return Simplified Chinese passport wording, not Traditional Chinese: " + translated);
  }
  if (locale === "zh-tw") {
    assert.ok(translated.includes("護照") && !translated.includes("护照"),
      "zh-TW must return Traditional Chinese passport wording, not Simplified Chinese: " + translated);
  }
  console.log("Live Workers AI translation passed:", locale);
}

console.log("[5.4 browser] launching Chromium with a 30s startup limit");
const browser = await chromium.launch({ headless: true, timeout: 30000 });
console.log("[5.4 browser] Chromium launched");
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  console.log("[5.4 browser] created primary page");
  const browserDiagnostics = { pageErrors: [], failedRequests: [], localizerLoaded: false };
  page.on("pageerror", error => browserDiagnostics.pageErrors.push(String(error)));
  page.on("requestfailed", request => browserDiagnostics.failedRequests.push({ url: request.url(), error: request.failure()?.errorText || "request failed" }));
  page.on("console", message => { if (message.type() === "error") browserDiagnostics.pageErrors.push("console: " + message.text()); });
  // One real API request above verifies the live service. Browser localization
  // is then deterministic and does not exhaust the shared per-IP rate limit.
  await page.route("**/api/translate", async route => {
    if (translationBlocked) {
      await route.fulfill({
        // Use 503 for the browser fallback check: the live 429 retry path waits for the Worker rate window and is tested separately.
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, error: quotaExhausted
          ? "Cloudflare Workers AI daily usage allowance is exhausted."
          : "Translation rate limit reached. Please wait before trying again." })
      });
      return;
    }
    const payload = JSON.parse(route.request().postData() || "{}");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        translations: (payload.texts || []).map(value => ({ text: "[de] " + value }))
      })
    });
  });
  console.log("[5.4 browser] opening /de/travel-tools/");
  await page.goto(base + "/de/travel-tools/", { waitUntil: "domcontentloaded", timeout: 30000 });
  console.log("[5.4 browser] German page DOM ready");
  try {
    console.log("[5.4 browser] waiting for FSGGlobalLocalizer");
    await page.waitForFunction(() => !!window.FSGGlobalLocalizer, null, { timeout: 15000 });
    console.log("[5.4 browser] localizer loaded; waiting for terminal localization state");
    browserDiagnostics.localizerLoaded = true;
    await page.waitForFunction(() => ["translated","partial","unavailable","native"].includes(
      document.documentElement.dataset.fsgLocalizationStatus
    ), null, { timeout: 45000 });
  } catch (error) {
    const state = await page.evaluate(() => ({ url: location.href, readyState: document.readyState,
      locale: document.documentElement.dataset.fsgLocale || null,
      status: document.documentElement.dataset.fsgLocalizationStatus || null,
      scripts: Array.from(document.scripts).map(script => ({ src: script.src, loaded: !!script.dataset.loaded })),
      localizer: typeof window.FSGGlobalLocalizer,
      bodyText: (document.body?.innerText || "").slice(0, 500) })).catch(() => null);
    throw new Error("German localization did not reach a terminal state: " + JSON.stringify({ state, browserDiagnostics }) + "; " + error.message);
  }
  const localization = await page.evaluate(() => ({
    locale: document.documentElement.dataset.fsgLocale,
    status: document.documentElement.dataset.fsgLocalizationStatus,
    translated: Number(document.documentElement.dataset.fsgLocalizationCount || 0),
    contentLanguage: window.FSG_CONTENT_LANGUAGE
  }));
  assert.equal(localization.locale, "de");
  assert.equal(localization.contentLanguage, "en");
  if (translationBlocked) {
    assert.equal(localization.status, "unavailable", "Quota/rate-limit errors must remain explicit, not be reported as successful translation.");
    assert.equal(localization.translated, 0, "No untranslated source text may be counted as translated.");
    assert.ok((await page.locator("body").innerText()).trim().length > 0, "Original page content must remain visible when translation is unavailable.");
  } else {
    assert.equal(localization.status, "translated",
      "German Pages Preview must finish translating visible UI instead of leaving English fallback text.");
    assert.ok(localization.translated > 0, "German page should translate visible text and controls.");
  }

  // Exercise the real native EN/ES/VI selector, not only route metadata.
  console.log("[5.4 browser] opening homepage for native EN/ES/VI switching");
  await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
  console.log("[5.4 browser] homepage DOM ready");
  await page.waitForSelector("#language");
  const headline = page.locator("#headline");
  const preservedSearch = page.locator("#fgGlobalSearchInput");
  if (await preservedSearch.count() && await preservedSearch.isVisible()) {
    await preservedSearch.fill("Tokyo, Japan");
  }
  console.log("[5.4 browser] switching homepage to Spanish");
  await page.selectOption("#language", "es");
  console.log("[5.4 browser] Spanish dictionary assertions starting");
  if (await preservedSearch.count() && await preservedSearch.isVisible()) {
    assert.equal(await preservedSearch.inputValue(), "Tokyo, Japan",
      "Switching language must preserve the travel search form value.");
  }
  assert.match(await headline.textContent(), /Tu mundo\. Tu viaje\./,
    "Selecting Spanish must update the native homepage dictionary without a route reload.");
  assert.equal(new URL(page.url()).pathname, "/",
    "Primary Spanish switching must remain on the existing homepage route.");
  assert.equal(await page.evaluate(() => window.FSG_ROUTE_LOCALE), "es",
    "Spanish selection must update the shared route locale, not leave FSG_ROUTE_LOCALE stuck on the middleware's English default.");
  assert.equal(await page.evaluate(() => window.FSGI18N.language()), "es",
    "Shared dictionary modules must observe Spanish immediately after the selector changes.");
  console.log("[5.4 browser] switching homepage to Vietnamese");
  await page.selectOption("#language", "vi");
  assert.match(await headline.textContent(), /Khám phá thế giới\./,
    "Selecting Vietnamese must update the native homepage dictionary.");
  assert.equal(new URL(page.url()).pathname, "/",
    "Primary Vietnamese switching must remain on the existing homepage route.");
  assert.equal(await page.evaluate(() => window.FSG_ROUTE_LOCALE), "vi",
    "Vietnamese selection must update the shared route locale.");
  assert.equal(await page.evaluate(() => window.FSGI18N.language()), "vi",
    "Shared dictionary modules must observe Vietnamese immediately.");
  console.log("[5.4 browser] switching homepage back to English");
  await page.selectOption("#language", "en");
  if (await preservedSearch.count() && await preservedSearch.isVisible()) {
    assert.equal(await preservedSearch.inputValue(), "Tokyo, Japan",
      "Switching back to English must preserve the travel search form value.");
  }
  assert.match(await headline.textContent(), /Your world\. Your journey\./,
    "Switching back to English must restore the native English dictionary.");
  assert.equal(await page.evaluate(() => window.FSG_ROUTE_LOCALE), "en",
    "Switching back to English must restore the shared route locale.");
  assert.equal(await page.evaluate(() => window.FSGI18N.language()), "en",
    "Shared dictionary modules must observe English after switching back.");
  
  // Secondary pages lack the homepage dictionary handler, so primary locales
  // must navigate to the existing localized assets instead of silently no-op.
  console.log("[5.4 browser] opening secondary page for locale navigation");
  await page.goto(base + "/travel-tools/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("#language");
  await page.selectOption("#language", "es");
  await page.waitForURL(url => url.pathname === "/es/travel-tools/", { timeout: 15000 });
  console.log("[5.4 browser] secondary page navigated to Spanish");
  await page.waitForSelector("#language");
  await page.selectOption("#language", "vi");
  await page.waitForURL(url => url.pathname === "/vi/travel-tools/", { timeout: 15000 });
  console.log("[5.4 browser] secondary page navigated to Vietnamese");

  // Visa intake contains traveler and document data. Keep ordinary planning
  // fields across locale navigation in this tab, then consume the one-use state.
  console.log("[5.4 browser] checking visa form state survives locale navigation");
  await page.goto(base + "/de/visa-immigration/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector('input[name="departureDate"]');
  await page.locator('input[name="departureDate"]').fill("2027-02-01");
  await page.locator('input[name="stayDays"]').fill("14");
  await page.locator('input[name="airlineSearch"]').fill("Aeromexico");
  await page.selectOption("#language", "es");
  await page.waitForURL(url => url.pathname === "/es/visa-immigration/", { timeout: 15000 });
  await page.waitForSelector('input[name="departureDate"]');
  assert.equal(await page.locator('input[name="departureDate"]').inputValue(), "2027-02-01",
    "Departure date must survive a language route change.");
  assert.equal(await page.locator('input[name="stayDays"]').inputValue(), "14",
    "Stay duration must survive a language route change.");
  assert.equal(await page.locator('input[name="airlineSearch"]').inputValue(), "Aeromexico",
    "Airline search text must survive a language route change.");
  assert.equal(await page.evaluate(() => sessionStorage.getItem("fsg_locale_form_state_v1")), null,
    "One-use locale form state must be removed immediately after restoration.");
  console.log("[5.4 browser] visa form state restored and one-use session state consumed");

  console.log("[5.4 browser] checking Arabic RTL layout");
  await page.goto(base + "/ar/travel-tools/", { waitUntil: "domcontentloaded", timeout: 30000 });
  const rtlState = await page.evaluate(() => ({
    routeLocale: window.FSG_ROUTE_LOCALE,
    contentLanguage: window.FSG_CONTENT_LANGUAGE,
    documentLanguage: document.documentElement.lang,
    dir: document.documentElement.dir,
    bodyDirection: getComputedStyle(document.body).direction,
    width: document.documentElement.scrollWidth,
    viewport: innerWidth
  }));
  assert.equal(rtlState.routeLocale, "ar", "Arabic locale route must remain selected.");
  assert.equal(rtlState.dir, "rtl");
  assert.equal(rtlState.bodyDirection, "rtl");
  assert.equal(rtlState.contentLanguage, "en", "English fallback content must retain its truthful content language.");
  assert.ok(rtlState.width <= rtlState.viewport + 1, "Arabic RTL route must not overflow horizontally.");
  console.log("[5.4 browser] Arabic RTL assertions passed:", JSON.stringify(rtlState));

  // Isolated browser test for dynamic text and form-attribute localization.
  // The preceding Preview API request remains live and is not mocked.
  console.log("[5.4 browser] creating isolated dynamic-content page");
  const dynamicPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  dynamicPage.setDefaultTimeout(15000);
  dynamicPage.setDefaultNavigationTimeout(30000);
  await dynamicPage.route("**/api/translate", async route => {
    const payload = JSON.parse(route.request().postData() || "{}");
    const target = String(payload.targetLanguage || "de");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        translations: (payload.texts || []).map(value => ({ text: "[" + target + "] " + value }))
      })
    });
  });
  console.log("[5.4 browser] opening dynamic-content test page");
  await dynamicPage.goto(base + "/de/travel-tools/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await dynamicPage.waitForFunction(() =>
    ["translated","partial","unavailable"].includes(document.documentElement.dataset.fsgLocalizationStatus),
    null, { timeout: 60000 });
  await dynamicPage.evaluate(() => {
    const dynamic = document.createElement("section");
    dynamic.id = "fsg-step54-dynamic-test";
    const message = document.createElement("p");
    message.textContent = "Dynamic traveler notification";
    const input = document.createElement("input");
    input.id = "fsg-step54-dynamic-input";
    input.placeholder = "Enter passport number";
    dynamic.append(message, input);
    document.body.prepend(dynamic);
  });
  await dynamicPage.waitForFunction(() =>
    document.querySelector("#fsg-step54-dynamic-test p")?.textContent.startsWith("[de] ") &&
    document.querySelector("#fsg-step54-dynamic-input")?.getAttribute("placeholder")?.startsWith("[de] "),
    null, { timeout: 30000 });
  await dynamicPage.close();
} finally {
  await browser.close();
}

for (const [path, code] of [["/es/travel-tools/", "es"], ["/vi/travel-tools/", "vi"]]) {
  const page = await get(path);
  assert.equal(page.response.headers.get("x-fsg-locale-fallback"), "false", path + " should use its existing localized asset.");
  assert.match(page.body, new RegExp('<html[^>]+lang="' + code + '"', "i"));
}

const homepage = await get("/");
for (const code of localeData.languages.map(item => item.code)) {
  assert.ok(homepage.body.includes('value="' + code + '"'), "Homepage language selector is missing " + code);
}
if (translationBlocked || liveResults.length !== liveLocales.length) {
  throw new Error("Step 5.4 cannot pass while live translation is blocked or any of the 12 additional locales has not been verified. Verified " +
    liveResults.length + "/" + liveLocales.length + "; quotaExhausted=" + quotaExhausted + "; rateLimited=" + rateLimited + ".");
}
console.log("Step 5.4 live translation smoke passed for all 12 additional locales; EN/ES/VI native switching and 15-locale routing verified.");
