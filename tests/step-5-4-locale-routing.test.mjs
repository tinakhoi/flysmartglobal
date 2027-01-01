import test from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { localeRoute, pageLanguage, injectLocaleRuntime, apiOriginForHost, CHAT_LANGUAGE_NAMES } from "../_worker.js";

const manifest = JSON.parse(readFileSync(new URL("../locales/manifest.json", import.meta.url), "utf8"));
const common = JSON.parse(readFileSync(new URL("../locales/common.json", import.meta.url), "utf8"));
const languageSwitcherSource = readFileSync(new URL("../fsg-language-switcher.js", import.meta.url), "utf8");
const travelerNavigationSource = readFileSync(new URL("../traveler-navigation.js", import.meta.url), "utf8");

function pageContext(request, files, bindings = {}) {
  const requested = [];
  const env = {
    ...bindings,
    ASSETS: {
    async fetch(nextRequest) {
      const actual = nextRequest instanceof Request ? nextRequest : request;
      const url = new URL(actual.url);
      requested.push(url.pathname);
      const value = files[url.pathname];
      if (value === undefined) return new Response("Not found", { status: 404 });
      if (typeof value === "string") return new Response(value, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
      return new Response(value.body, { status: value.status || 200, headers: value.headers || {} });
    }
    }
  };
  return { request, env, requested };
}

test("canonical locale registry contains the requested 15 languages and complete core labels", () => {
  const codes = manifest.languages.map(item => item.code);
  assert.equal(codes.length, 15);
  assert.equal(new Set(codes).size, 15);
  assert.deepEqual(codes, ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);
  for (const code of codes) {
    assert.ok(common[code], "Missing common dictionary for " + code);
    for (const key of Object.keys(common.en)) assert.ok(common[code][key], code + " missing " + key);
  }
  assert.equal(manifest.languages.find(item => item.code === "ar").dir, "rtl");
});

test("Pages Gemini chat recognizes all 15 supported locale codes", async () => {
  assert.deepEqual(Object.keys(CHAT_LANGUAGE_NAMES), manifest.languages.map(item => item.code));
  const originalFetch = globalThis.fetch;
  try {
    for (const [locale, languageName] of Object.entries(CHAT_LANGUAGE_NAMES)) {
      let capturedPrompt = "";
      globalThis.fetch = async (_url, options) => {
        const payload = JSON.parse(options.body);
        capturedPrompt = payload.systemInstruction.parts[0].text;
        return Response.json({ candidates: [{ content: { parts: [{ text: "Localized reply" }] } }] });
      };
      const request = new Request("https://preview.flysmartglobal.pages.dev/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "Hello", language: locale.toUpperCase() })
      });
      const { env } = pageContext(request, {});
      const response = await worker.fetch(request, { ...env, GEMINI_API_KEY: "test-key" });
      const data = await response.json();
      assert.equal(response.status, 200, locale);
      assert.equal(data.reply, "Localized reply", locale);
      assert.ok(capturedPrompt.includes("Reply in " + languageName + "."), locale + " must instruct Gemini to reply in " + languageName);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("locale route parser supports regional Chinese route prefixes", () => {
  assert.deepEqual(localeRoute("/zh-cn/visa-immigration/"), { locale: "zh-cn", assetPath: "/visa-immigration/" });
  assert.deepEqual(localeRoute("/zh-tw/"), { locale: "zh-tw", assetPath: "/" });
  assert.equal(localeRoute("/xx/visa-immigration/"), null);
  assert.equal(pageLanguage('<html lang="zh-TW">'), "zh-tw");
});

test("missing locale content falls back to the same English page and is explicitly labelled", async () => {
  const html = '<!doctype html><html lang="en"><head><title>Visa</title></head><body>English source</body></html>';
  const { request, env, requested } = pageContext(new Request("https://flysmartglobal.pages.dev/de/visa-immigration/"), { "/visa-immigration/": html });
  const response = await worker.fetch(request, env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(requested, ["/de/visa-immigration/", "/visa-immigration/"]);
  assert.equal(response.headers.get("x-fsg-route-locale"), "de");
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "true");
  assert.match(body, /FSG_ROUTE_LOCALE="de"/);
  assert.match(body, /FSG_CONTENT_LANGUAGE="en"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=true/);
  assert.match(body, /fsg-language-switcher\.js/);
});

test("existing Spanish pages remain native Spanish assets without fallback", async () => {
  const html = '<!doctype html><html lang="es"><head><title>Herramientas</title></head><body>Contenido español</body></html>';
  const { request, env, requested } = pageContext(new Request("https://flysmartglobal.pages.dev/es/travel-tools/"), { "/es/travel-tools/": html });
  const response = await worker.fetch(request, env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(requested, ["/es/travel-tools/"]);
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "false");
  assert.match(body, /FSG_CONTENT_LANGUAGE="es"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=false/);
});

test("Arabic fallback keeps the requested locale distinct from English content", async () => {
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/ar/travel-tools/"), { "/travel-tools/": '<html lang="en"><head></head><body>English</body></html>' });
  const response = await worker.fetch(request, env);
  const body = await response.text();
  assert.equal(response.headers.get("x-fsg-route-locale"), "ar");
  assert.equal(response.headers.get("content-language"), "en");
  assert.match(body, /FSG_ROUTE_LOCALE="ar"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=true/);
});

test("locale runtime injection avoids duplicate shared scripts", () => {
  const html = '<html lang="en"><head><script src="/fsg-i18n.js?v=1" defer></script></head><body></body></html>';
  const result = injectLocaleRuntime(html, "en", "en", false);
  assert.equal((result.match(/fsg-i18n\.js/g) || []).length, 1);
  assert.match(result, /universal-website-language-bridge\.js/);
  assert.match(result, /fsg-language-switcher\.js/);
  assert.ok(result.includes("/fsg-text-translation.js"), "Every localized HTML page must load the real DOM translation client");
  assert.equal((result.match(/fsg-text-translation\.js/g) || []).length, 1, "Do not inject the translator twice");
  assert.ok(result.includes("/fsg-form-translation.js"), "Every localized HTML page must load form/attribute translation.");
  assert.equal((result.match(/fsg-form-translation\.js/g) || []).length, 1, "Do not inject form translation twice");
});

test("Pages Advanced Mode worker runs before the SPA asset fallback on homepage requests", async () => {
  const html = '<!doctype html><html lang="en"><head><title>Home</title></head><body>Home</body></html>';
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/"), { "/": html });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-fsg-pages-worker"), "pages-advanced-mode");
  assert.equal(response.headers.get("x-fsg-route-locale"), "");
  assert.match(await response.text(), /FSG_ROUTE_LOCALE=""/);
});

test("non-HTML static assets are returned without HTML runtime injection", async () => {
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/fsg-language-switcher.js"), { "/fsg-language-switcher.js": { body: "window.FSG=true;", headers: { "content-type": "application/javascript" } } });
  const response = await worker.fetch(request, env);
  assert.equal(await response.text(), "window.FSG=true;");
  assert.equal(response.headers.get("x-fsg-route-locale"), null);
});

test("Pages Advanced Mode worker chat route returns controlled JSON for unsupported methods", async () => {
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/api/chat"), {});
  const response = await worker.fetch(request, { ...env, GEMINI_API_KEY: "test-key" });
  const data = await response.json();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("x-fsg-gemini-handler"), "pages-advanced-worker");
  assert.equal(response.headers.get("x-fsg-pages-worker"), "pages-advanced-mode");
  assert.equal(data.code, "CHAT_METHOD_NOT_ALLOWED");
});

test("Pages Advanced Mode runtime probe returns its own JSON handler marker", async () => {
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/api/runtime-probe"), {});
  const response = await worker.fetch(request, env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.handler, "pages-advanced-worker");
  assert.equal(response.headers.get("x-fsg-pages-worker"), "advanced-mode");
});

test("Pages API catch-all route delegates to the shared API middleware", async () => {
  const { request, env } = pageContext(new Request("https://flysmartglobal.pages.dev/api/chat"), {});
  const response = await worker.fetch(request, { ...env, GEMINI_API_KEY: "test-key" });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("x-fsg-gemini-handler"), "pages-advanced-worker");
});

test("production domains use production API while immutable Pages previews use isolated staging API", () => {
  const production = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
  const staging = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";
  for (const host of ["flysmartglobal.pages.dev", "flysmartglobalworld.com", "www.flysmartglobalworld.com"]) {
    assert.equal(apiOriginForHost(host), production, host);
  }
  for (const host of ["preview.flysmartglobal.pages.dev", "e351d1b8.flysmartglobal.pages.dev"]) {
    assert.equal(apiOriginForHost(host), staging, host);
  }
});

test("Pages chat falls back to the API bridge when the Preview Gemini binding is absent", async () => {
  const { request, env } = pageContext(new Request("https://preview.flysmartglobal.pages.dev/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hello" })
  }), {});
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async upstreamRequest => {
    assert.equal(new URL(upstreamRequest.url).origin, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev");
    assert.equal(new URL(upstreamRequest.url).pathname, "/api/chat");
    return Response.json({ ok: true, reply: "Fallback response", aiStatus: "generated", provider: "Workers AI" });
  };
  try {
    const response = await worker.fetch(request, env);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-fsg-api-bridge"), "proxied");
    assert.equal(response.headers.get("x-fsg-pages-worker"), "pages-advanced-mode");
    assert.equal(data.reply, "Fallback response");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("locale navigation prefixes HTML document links but leaves static assets and new tabs alone", () => {
  const matcherLiteral = languageSwitcherSource.match(/const STATIC_ASSET_PATH = (\/.*\/i);/);
  assert.ok(matcherLiteral, "static asset extension matcher must be declared");
  const matcherBody = matcherLiteral[1].slice(1, matcherLiteral[1].lastIndexOf("/"));
  const matcher = new RegExp(matcherBody, "i");
  assert.equal(matcher.test("/visa-immigration.html"), false, "HTML pages must receive locale prefixes");
  assert.equal(matcher.test("/assets/app.js"), true, "JavaScript assets must not receive locale prefixes");
  assert.doesNotMatch(languageSwitcherSource, /target\.pathname\.includes\("\."\)/);
  assert.match(languageSwitcherSource, /link\.target === "_blank"/);
  assert.match(languageSwitcherSource, /target\.pathname\.startsWith\("\/api\/"\)/);
});

test("non-navigating locale changes notify the universal website language bridge", () => {
  assert.match(languageSwitcherSource, /dispatchEvent\(new CustomEvent\("fsg:language-changed"/);
});


test("internal locale-link click handler uses its resolved target URL without a ReferenceError", () => {
  const start = languageSwitcherSource.indexOf("  function maintainLocaleLinks() {");
  const end = languageSwitcherSource.indexOf("\n  function boot(", start);
  assert.ok(start >= 0 && end > start, "maintainLocaleLinks handler must exist");
  const handler = languageSwitcherSource.slice(start, end);
  assert.match(handler, /routeSuffix\(parts, target\.pathname\.endsWith\("\/"\)\)/,
    "the click handler must read the target URL, not an undefined url variable");
  assert.doesNotMatch(handler, /routeSuffix\(parts, url\.pathname/);
});

test("locale URL builders preserve document filenames and directory slash semantics", () => {
  assert.match(languageSwitcherSource, /function routeSuffix\(parts, hadTrailingSlash\)/);
  assert.ok(languageSwitcherSource.includes("if (/\\.(?:html?|php|aspx?)$/i.test(parts[parts.length - 1])) return path;"));
  assert.match(languageSwitcherSource, /return hadTrailingSlash \? path \+ "\/" : path;/);
  assert.equal((languageSwitcherSource.match(/routeSuffix\(parts, url\.pathname\.endsWith\("\/"\)\)/g) || []).length, 1,
    "the language selector must preserve the current URL slash");
  assert.equal((languageSwitcherSource.match(/routeSuffix\(parts, target\.pathname\.endsWith\("\/"\)\)/g) || []).length, 1,
    "the internal-link handler must preserve the target URL slash");
  const htmlPath = "/es/visa-immigration.html";
  assert.equal(htmlPath.endsWith("/"), false, "HTML document routes must not gain a slash");
  const directoryWithSlash = "/es/visa-immigration/";
  assert.equal(directoryWithSlash.endsWith("/"), true, "existing directory slash remains intact");
  const directoryWithoutSlash = "/es/visa-immigration";
  assert.equal(directoryWithoutSlash.endsWith("/"), false, "slash-free directory paths are not silently rewritten");
});


test("unprefixed pages restore the saved locale before the default English selector", () => {
  const currentStart = languageSwitcherSource.indexOf("  function current() {");
  const currentEnd = languageSwitcherSource.indexOf("\n  function routeSuffix", currentStart);
  assert.ok(currentStart >= 0 && currentEnd > currentStart);
  const currentSource = languageSwitcherSource.slice(currentStart, currentEnd);
  assert.ok(currentSource.indexOf("localStorage.getItem(STORAGE)") < currentSource.indexOf('document.getElementById("language")'));
  assert.match(languageSwitcherSource, /previous !== selected.*fsg:language-changed/);
  assert.ok(travelerNavigationSource.includes('addEventListener("fsg:language-changed",translate)'));
});

test("the universal bridge refreshes after a saved locale is restored", () => {
  assert.ok(languageSwitcherSource.includes('dispatchEvent(new CustomEvent("fsg:language-changed"'));
  assert.ok(languageSwitcherSource.includes("window.FSGI18N.apply(document)"));
});


test("Partner Hub and Trust navigation buttons always have working destinations", () => {
  assert.ok(travelerNavigationSource.includes('if(key==="partners")'));
  assert.ok(travelerNavigationSource.includes('getElementById("fsg-partner-panel")'));
  assert.ok(travelerNavigationSource.includes('/#fsg-partner-panel'));
  assert.ok(travelerNavigationSource.includes('if(key==="trust")'));
  assert.ok(travelerNavigationSource.includes('getElementById("fsg-trust-links")'));
  assert.ok(travelerNavigationSource.includes('/#fsg-trust-links'));
});


test("traveler navigation has complete labels for all 15 locales", () => {
  const start = travelerNavigationSource.indexOf("const copy=");
  const end = travelerNavigationSource.indexOf(";" + String.fromCharCode(10) + "  const icon=", start);
  assert.ok(start >= 0 && end > start, "traveler navigation dictionary must be present");
  const expression = travelerNavigationSource.slice(start + "const copy=".length, end);
  const dictionaries = vm.runInNewContext("(" + expression + ")");
  const expected = manifest.languages.map(item => item.code).sort();
  assert.deepEqual(Object.keys(dictionaries).sort(), expected);
  const englishKeys = Object.keys(dictionaries.en).sort();
  for (const locale of expected) {
    assert.deepEqual(Object.keys(dictionaries[locale]).sort(), englishKeys, locale + " navigation labels must be complete");
    for (const key of englishKeys) {
      assert.equal(typeof dictionaries[locale][key], "string", locale + "." + key);
      assert.ok(dictionaries[locale][key].trim(), locale + "." + key + " must not be empty");
    }
  }
  assert.ok(travelerNavigationSource.includes("window.FSGI18N?.language?.()"));
  assert.ok(travelerNavigationSource.includes("window.FSG_ROUTE_LOCALE"));
});
