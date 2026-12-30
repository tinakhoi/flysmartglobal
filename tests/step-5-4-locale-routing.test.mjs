import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext, Script } from "node:vm";
import worker, { localeRoute, pageLanguage, injectLocaleRuntime } from "./fixtures/pages-functions-adapter.js";
import { LANGUAGE_CODES } from "../worker/src/translation-languages.js";
import apiWorker from "../worker/src/index.js";
import { onRequest as pagesRoute } from "../functions/[[path]].js";
import { onRequest as pagesMiddleware } from "../functions/_middleware.js";

const manifest = JSON.parse(readFileSync(new URL("../locales/manifest.json", import.meta.url), "utf8"));
const common = JSON.parse(readFileSync(new URL("../locales/common.json", import.meta.url), "utf8"));

function assetEnv(files) {
  const requested = [];
  return {
    requested,
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        requested.push(url.pathname);
        const value = files[url.pathname];
        if (value === undefined) return new Response("Not found", { status: 404 });
        if (typeof value === "string") return new Response(value, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
        return new Response(value.body, { status: value.status || 200, headers: value.headers || {} });
      }
    }
  };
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
  for (const code of ["en","es","vi"]) assert.equal(manifest.languages.find(item => item.code === code).status, "active", code + " is an established primary locale");
});

test("website translation reader localizes its controls in all 15 languages and sets Arabic RTL", () => {
  const reader = readFileSync(new URL("../website-translation/index.html", import.meta.url), "utf8");
  for (const locale of ["en","es","vi","de","fr","it","pt","ja","ko","zh-cn","zh-tw","th","id","ar","ru"]) {
    assert.ok(reader.includes(locale + ":{reader:") || reader.includes("\"" + locale + "\":{reader:"), "Reader chrome dictionary missing " + locale);
  }
  const inlineScripts = [...reader.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.equal(inlineScripts.length, 1, "Reader must expose one self-contained application script.");
  assert.doesNotThrow(() => new Script(inlineScripts[0]), "Reader application script must parse without syntax errors.");
  assert.ok(reader.includes('document.documentElement.lang=lang'));
  assert.ok(reader.includes('document.documentElement.dir=lang==="ar"?"rtl":"ltr"'));
  assert.ok(reader.includes('text.notice'));
  assert.ok(reader.includes('text.open'));
  assert.ok(reader.includes('text.translated'));
});

test("all 15 locale routes return correct document language, direction and SEO without Workers AI", async () => {
  const codes = ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
  const english = '<!doctype html><html lang="en"><head><title>Visa and Immigration</title></head><body><main>English source content</main></body></html>';
  const spanish = '<!doctype html><html lang="es"><head><title>Visas e inmigración</title></head><body><main>Contenido en español</main></body></html>';
  const vietnamese = '<!doctype html><html lang="vi"><head><title>Visa và nhập cảnh</title></head><body><main>Nội dung tiếng Việt</main></body></html>';
  const env = assetEnv({
    "/visa-immigration/": english,
    "/es/visa-immigration/": spanish,
    "/vi/visa-immigration/": vietnamese
  });
  for (const locale of codes) {
    const pathname = locale === "en" ? "/visa-immigration/" : "/" + locale + "/visa-immigration/";
    const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev" + pathname), env);
    const body = await response.text();
    assert.equal(response.status, 200, locale + " route must resolve");
    assert.equal(response.headers.get("x-fsg-route-locale"), locale);
    assert.match(body, new RegExp('<html[^>]+lang="' + locale + '"', "i"), locale + " document language");
    assert.match(body, new RegExp('<html[^>]+dir="' + (locale === "ar" ? "rtl" : "ltr") + '"', "i"), locale + " text direction");
    assert.equal((body.match(/hreflang=/g) || []).length, 16, locale + " must expose 15 locales and x-default");
    assert.ok(body.includes('rel="canonical"'), locale + " must expose a canonical URL");
    assert.ok(body.includes("fsg-global-dom-localizer.js"), locale + " must load the global localization runtime");
    if (["en","es","vi"].includes(locale)) {
      assert.equal(response.headers.get("x-fsg-locale-fallback"), "false", locale + " native page must not be marked as fallback");
    } else {
      assert.equal(response.headers.get("x-fsg-locale-fallback"), "true", locale + " English source must be explicitly marked pending AI localization");
      assert.ok(body.includes('FSG_LOCALE_FALLBACK=true'), locale + " must not silently claim native translated content");
    }
  }
});

test("translation API accepts all 15 platform locales through its Worker route", async () => {
  const modelCalls = [];
  const env = {
    SITE_ORIGIN: "https://site.example.test",
    SESSION_SECRET: "step54-test-secret",
    DB: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return { n: 0 }; },
          async run() { return { meta: { changes: 1 } }; }
        };
      }
    },
    AI: {
      async run(model, payload) {
        modelCalls.push({ model, payload });
        return { translated_text: "translated text" };
      }
    }
  };
  for (const locale of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]) {
    const response = await apiWorker.fetch(new Request("https://api.example.test/api/translate", {
      method: "POST",
      headers: { "Origin": "https://site.example.test", "Content-Type": "application/json" },
      body: JSON.stringify({ texts: ["Hello traveler"], targetLanguage: locale, sourceLanguage: "en" })
    }), env);
    const result = await response.json();
    assert.equal(response.status, 200, locale + " translation request should succeed");
    assert.equal(result.ok, true, locale + " translation response should be successful");
    assert.equal(result.targetLanguage, locale);
    assert.equal(result.translations[0].text, "translated text");
  }
  assert.equal(modelCalls.length, 15);
});

test("translation fails closed on transient M2M100 errors without invoking another priced model", async () => {
  const models = [];
  const env = {
    SITE_ORIGIN: "https://site.example.test",
    SESSION_SECRET: "step54-test-secret",
    DB: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return { n: 0 }; },
          async run() { return { meta: { changes: 1 } }; }
        };
      }
    },
    AI: {
      async run(model) {
        models.push(model);
        throw new Error("429 rate limit");
      }
    }
  };
  const response = await apiWorker.fetch(new Request("https://api.example.test/api/translate", {
    method: "POST",
    headers: { "Origin": "https://site.example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ texts: ["Hello traveler"], targetLanguage: "de", sourceLanguage: "en" })
  }), env);
  const result = await response.json();
  assert.equal(response.status, 503);
  assert.match(result.error, /rate limit reached/);
  assert.deepEqual(models, ["@cf/meta/m2m100-1.2b"]);
});

test("translation rate limit reserves slots atomically and returns Retry-After when full", async () => {
  const statements = [];
  const env = {
    SITE_ORIGIN: "https://site.example.test",
    SESSION_SECRET: "step54-test-secret",
    DB: {
      prepare(sql) {
        statements.push(sql);
        return {
          bind() { return this; },
          async run() {
            return { meta: { changes: sql.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,?") ? 0 : 1 } };
          }
        };
      }
    },
    AI: { async run() { throw new Error("AI must not run after the rate limit is full"); } }
  };
  const response = await apiWorker.fetch(new Request("https://api.example.test/api/translate", {
    method: "POST",
    headers: { "Origin": "https://site.example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ texts: ["Hello traveler"], targetLanguage: "de", sourceLanguage: "en" })
  }), env);
  const result = await response.json();
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(result.limit, 12);
  assert.equal(result.windowSeconds, 60);
  assert.ok(statements.some(sql => sql.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,?")));
});

test("translation reports exhausted daily Workers AI allowance without retrying another model", async () => {
  const models = [];
  const env = {
    SITE_ORIGIN: "https://site.example.test",
    SESSION_SECRET: "step54-test-secret",
    DB: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return { n: 0 }; },
          async run() { return { meta: { changes: 1 } }; }
        };
      }
    },
    AI: {
      async run(model) {
        models.push(model);
        throw new Error("daily neuron allowance exceeded");
      }
    }
  };
  const response = await apiWorker.fetch(new Request("https://api.example.test/api/translate", {
    method: "POST",
    headers: { "Origin": "https://site.example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ texts: ["Hello traveler"], targetLanguage: "de", sourceLanguage: "en" })
  }), env);
  const result = await response.json();
  assert.equal(response.status, 503);
  assert.match(result.error, /daily usage allowance is exhausted/);
  assert.deepEqual(models, ["@cf/meta/m2m100-1.2b"]);
});

test("route-selected locale notifies legacy EN/ES/VI modules after deferred switcher initialization", () => {
  const switcher = readFileSync(new URL("../fsg-language-switcher.js", import.meta.url), "utf8");
  assert.match(switcher, /const PRIMARY = new Set\(\["en", "es", "vi"\]\)/, "switcher must declare the established primary locales before use");
  assert.ok(switcher.includes('select.dataset.fsgSkipNavigation = "true";'));
  assert.ok(switcher.includes("syncEvent.fsgLocaleSync = true;"));
  assert.ok(switcher.includes("select.dispatchEvent(syncEvent);"));
  assert.ok(switcher.includes('if (PRIMARY.has(locale) && typeof window.setLanguage === "function") {'), "primary locales must retain the established native dictionary handler on the homepage");
  assert.ok(switcher.includes("window.FSG_ROUTE_LOCALE = locale;"), "native homepage switching must update the shared route locale so FSGI18N and dynamic localization do not remain stuck on English");
  assert.ok(switcher.includes("function explicitRouteLocale()"), "only an explicit locale URL prefix may override the saved homepage language");
  assert.ok(switcher.includes("const explicit = explicitRouteLocale();"), "homepage language selection must not be overridden by the default English middleware bootstrap");
  assert.ok(switcher.indexOf('if (PRIMARY.has(locale) && typeof window.setLanguage === "function") {') < switcher.indexOf("event.stopImmediatePropagation();"), "native primary locale check must run before route navigation suppresses the handler");
  assert.ok(switcher.includes('const legacyNotified = PRIMARY.has(selected) && typeof window.setLanguage === "function";'), "deferred initialization must detect the native primary dictionary handler");
  assert.ok(switcher.includes("if (lastNativeLocaleApplied !== selected)"), "native primary initialization must not emit duplicate change events");
  assert.ok(switcher.includes("let lastNativeLocaleApplied = null;"), "native locale initialization must track the last applied locale");
  assert.ok(switcher.includes("if (lastNativeLocaleApplied !== selected)"), "FSGI18N immediate subscription must not recursively reapply the native locale");
  assert.ok(switcher.includes("lastNativeLocaleApplied = locale;"), "user-selected primary locale must update the recursion guard before legacy handlers run");
  const homepage = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(homepage.includes("if (event && event.fsgLocaleSync === true) return;"));
  assert.ok(homepage.includes('if (["en", "es", "vi"].includes(selectedLanguage)) {'));
  for (const code of ["en", "es", "vi", "de", "fr", "zh-cn", "zh-tw", "ja", "ko", "it", "pt", "ru", "ar", "th", "id"]) {
    assert.ok(homepage.includes('"' + code + '"'), "legacy homepage handler missing " + code);
  }
  assert.ok(switcher.includes('window.dispatchEvent(new CustomEvent("fsg:language-changed"'));
  assert.ok(switcher.indexOf("select.dispatchEvent(syncEvent)") < switcher.indexOf("const fallback = window.FSG_LOCALE_FALLBACK"));
});

test("dynamic widget and DOM localization clients share one throttled request transport", () => {
  const dynamicTranslations = readFileSync(new URL("../fsg-text-translation.js", import.meta.url), "utf8");
  const localizer = readFileSync(new URL("../fsg-global-dom-localizer.js", import.meta.url), "utf8");
  assert.ok(dynamicTranslations.includes("window.FSGTranslationTransport"));
  assert.ok(dynamicTranslations.includes("5100-(Date.now()-lastRequestAt)"),
    "All browser translation calls must be spaced to stay below the 12/minute Worker limit.");
  assert.ok(dynamicTranslations.includes("const inFlight=new Map()"),
    "Identical simultaneous translation batches must share one request.");
  assert.ok(dynamicTranslations.includes("cooldownUntil-Date.now()"),
    "The shared queue must honor Retry-After cooldowns.");
  assert.ok(localizer.includes("window.FSGTranslationTransport?.request"),
    "DOM localization must use the shared transport rather than a private fetch queue.");
  assert.ok(localizer.includes('const hasNativePrimaryDictionary = PRIMARY.has(locale) &&') &&
    localizer.includes('typeof window.setLanguage === "function";'),
    "EN/ES/VI must use native dictionaries only where the legacy handler exists; English-fallback secondary pages must use the shared Worker translator.");
  assert.ok(localizer.includes('if (locale === "en" || hasNativePrimaryDictionary)'),
    "Only English originals and pages with native primary dictionaries may bypass AI localization.");
  assert.ok(localizer.includes("Even if a later DOM mutation superseded this pass, keep the completed"),
    "A completed request must populate cache even when a newer DOM pass supersedes it.");
});

test("shared browser translation transport deduplicates concurrent calls and enforces the 12/minute ceiling", async () => {
  const source = readFileSync(new URL("../fsg-text-translation.js", import.meta.url), "utf8");
  let now = 100000;
  const requests = [];
  class FakeDate extends Date { static now() { return now; } }
  const window = { addEventListener() {} };
  const document = { getElementById() { return null; }, addEventListener() {}, readyState: "complete" };
  const context = {
    window, document, Date: FakeDate, Response, Promise, Map, Set, JSON, Math, Number, String, Array, Object,
    setTimeout(callback, milliseconds) { now += milliseconds; callback(); return 1; },
    fetch: async (_url, options) => {
      requests.push({ at: now, body: options.body });
      return new Response(JSON.stringify({ ok: true, translations: [] }), { status: 200 });
    }
  };
  runInNewContext(source, context);
  const transport = window.FSGTranslationTransport;
  const payload = { texts: ["Hello"], targetLanguage: "de", sourceLanguage: "en" };
  const [first, duplicate] = await Promise.all([transport.request(payload), transport.request(payload)]);
  assert.equal(first.status, 200);
  assert.equal(duplicate.status, 200);
  assert.equal(requests.length, 1, "identical simultaneous payloads must share one network request");
  await transport.request({ texts: ["Goodbye"], targetLanguage: "de", sourceLanguage: "en" });
  assert.equal(requests.length, 2);
  assert.ok(requests[1].at - requests[0].at >= 5100,
    "different payloads must be spaced by at least 5.1 seconds");
});

test("shared browser translation transport honors server Retry-After cooldown", async () => {
  const source = readFileSync(new URL("../fsg-text-translation.js", import.meta.url), "utf8");
  let now = 200000;
  const requests = [];
  class FakeDate extends Date { static now() { return now; } }
  const window = { addEventListener() {} };
  const document = { getElementById() { return null; }, addEventListener() {}, readyState: "complete" };
  const context = {
    window, document, Date: FakeDate, Response, Promise, Map, Set, JSON, Math, Number, String, Array, Object,
    setTimeout(callback, milliseconds) { now += milliseconds; callback(); return 1; },
    fetch: async (_url, options) => {
      requests.push({ at: now, body: options.body });
      if (requests.length === 1) return new Response(JSON.stringify({ ok: false }), {
        status: 429, headers: { "Retry-After": "10" }
      });
      return new Response(JSON.stringify({ ok: true, translations: [] }), { status: 200 });
    }
  };
  runInNewContext(source, context);
  const transport = window.FSGTranslationTransport;
  const first = await transport.request({ texts: ["one"], targetLanguage: "fr", sourceLanguage: "en" });
  assert.equal(first.status, 429);
  const second = await transport.request({ texts: ["two"], targetLanguage: "fr", sourceLanguage: "en" });
  assert.equal(second.status, 200);
  assert.ok(requests[1].at - requests[0].at >= 10000,
    "the next request must wait at least the server-provided cooldown");
});

test("shared DOM localization runtime is injected for all locale routes", () => {
  const workerSource = readFileSync(new URL("../functions/_shared/locale-middleware.js", import.meta.url), "utf8");
  const localizer = readFileSync(new URL("../fsg-global-dom-localizer.js", import.meta.url), "utf8");
  const switcher = readFileSync(new URL("../fsg-language-switcher.js", import.meta.url), "utf8");
  const dynamicTranslations = readFileSync(new URL("../fsg-text-translation.js", import.meta.url), "utf8");
  assert.ok(workerSource.includes("fsg-global-dom-localizer.js"));
  for (const code of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]) {
    assert.ok(localizer.includes(JSON.stringify(code)), "DOM localizer missing " + code);
    assert.ok(dynamicTranslations.includes(JSON.stringify(code)), "dynamic translation helper missing " + code);
    assert.ok(LANGUAGE_CODES.has(code), "Cloudflare Workers AI translation API missing " + code);
  }
  assert.ok(localizer.includes("MutationObserver"));
  assert.ok(localizer.includes("characterData: true"), "DOM localizer must detect frameworks that reuse an existing text node");
  assert.ok(localizer.includes("lastAppliedText.get(node) !== node.nodeValue"), "DOM localizer must distinguish framework updates from its own translation writes");
  assert.ok(localizer.includes('"aria-description","aria-placeholder"'), "DOM localizer must cover accessible descriptions and placeholders");
  assert.ok(localizer.includes("input[type='button'],input[type='submit'],input[type='reset']"), "DOM localizer must translate fixed input action labels without touching user-entered values");
  assert.ok(localizer.includes("lastAppliedAttributes"), "DOM localizer must track its own attribute writes to avoid observer loops");
  assert.ok(localizer.includes('"placeholder","title","aria-label","aria-description","aria-placeholder","alt","value"'), "DOM localizer must observe runtime updates to existing form and accessibility attributes");
  assert.ok(localizer.includes("values[name] = currentValue"), "DOM localizer must relearn source attributes when a framework updates an existing control");
  assert.ok(localizer.includes("node.nodeType === 3"), "DOM localizer must detect dynamically inserted text nodes inside existing widgets");
  assert.ok(localizer.includes("targetLanguage: locale"));
  assert.ok(localizer.includes('const key = locale + "\\u0000" + SOURCE_LANGUAGE + "\\u0000" + item.source;'), "translation cache lookup must use a stable locale/source/text key");
  assert.ok(localizer.includes('cache.set(locale + "\\u0000" + SOURCE_LANGUAGE + "\\u0000" + item.source, value);'), "translation cache writes must use the exact same key as lookup");
  assert.ok(localizer.includes('group.length >= 20'));
  assert.ok(localizer.includes('["placeholder","title","aria-label","aria-description","aria-placeholder","alt"]'));
  assert.ok(localizer.includes('document.documentElement.dir = locale === "ar" ? "rtl" : "ltr"'));
  assert.ok(switcher.includes('document.documentElement.dir = selected === "ar" ? "rtl" : "ltr"'), "Arabic must remain RTL even when page text is served from the explicit English fallback");
  const wallet = readFileSync(new URL("../wallet-budget.js", import.meta.url), "utf8");
  const destinationTime = readFileSync(new URL("../destination-local-time.js", import.meta.url), "utf8");
  const destinationCurrency = readFileSync(new URL("../destination-currency.js", import.meta.url), "utf8");
  for (const locale of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]) {
    const localeKey = locale + ":";
    const quotedLocaleKey = '"' + locale + '":';
    assert.ok(wallet.includes(localeKey) || wallet.includes(quotedLocaleKey), "Budget currency formatter is missing " + locale);
    assert.ok(destinationTime.includes(localeKey) || destinationTime.includes(quotedLocaleKey), "Destination date/time formatter is missing " + locale);
    assert.ok(destinationCurrency.includes(localeKey) || destinationCurrency.includes(quotedLocaleKey), "Destination currency formatter is missing " + locale);
  }
  assert.ok(wallet.includes("new Intl.NumberFormat(FORMAT_LOCALES[lang()]"), "Budget amounts must use the selected locale for currency formatting");
  assert.ok(destinationTime.includes("new Intl.DateTimeFormat(locale"), "Destination date and time must use the selected locale");
  assert.ok(destinationCurrency.includes("FORMAT_LOCALES[language()]"), "Destination currency estimates must use the selected locale");
});
test("Pages locale router handles pages while root middleware dispatches API paths", async () => {
  const html = '<!doctype html><html lang="en"><head><title>Visa</title></head><body>English source</body></html>';
  const requested = [];
  const context = {
    request: new Request("https://flysmartglobal.pages.dev/de/visa-immigration/"),
    async next(request) {
      const url = new URL(request?.url || this.request.url);
      requested.push(url.pathname);
      if (url.pathname === "/de/visa-immigration/") return new Response("Not found", { status: 404 });
      return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    }
  };
  const response = await pagesRoute(context);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(requested, ["/de/visa-immigration/", "/visa-immigration/"]);
  assert.equal(response.headers.get("x-fsg-route-locale"), "de");
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "true");
  assert.match(body, /FSG_ROUTE_LOCALE="de"/);

  const apiContext = {
    request: new Request("https://flysmartglobal.pages.dev/api/legal/coverage"),
    async next() {
      throw new Error("API paths must not fall through to static assets.");
    }
  };
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async request => {
      assert.match(request.url, /^https:\/\/flysmartglobal-api\.tinakhoi0303\.workers\.dev\/api\/legal\/coverage$/);
      return Response.json({ ok: true, source: "api-worker" });
    };
    const apiResponse = await pagesMiddleware(apiContext);
    assert.deepEqual(await apiResponse.json(), { ok: true, source: "api-worker" });
    assert.equal(apiResponse.headers.get("x-fsg-route-locale"), null);
    assert.equal(apiResponse.headers.get("x-fsg-api-bridge"), "production-pages-function");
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
  const env = assetEnv({ "/visa-immigration/": html });
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/de/visa-immigration/"), env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(env.requested, ["/de/visa-immigration/", "/visa-immigration/"]);
  assert.equal(response.headers.get("x-fsg-route-locale"), "de");
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "true");
  assert.match(body, /FSG_ROUTE_LOCALE="de"/);
  assert.match(body, /FSG_CONTENT_LANGUAGE="en"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=true/);
  assert.match(body, /fsg-language-switcher\.js/);
  assert.match(body, /fsg-global-dom-localizer\.js/);
});

test("existing Spanish pages remain native Spanish assets without fallback", async () => {
  const html = '<!doctype html><html lang="es"><head><title>Herramientas</title></head><body>Contenido español</body></html>';
  const env = assetEnv({ "/es/travel-tools/": html });
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/es/travel-tools/"), env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(env.requested, ["/es/travel-tools/"]);
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "false");
  assert.match(body, /FSG_CONTENT_LANGUAGE="es"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=false/);
});

test("Arabic fallback keeps the requested locale distinct from English content", async () => {
  const env = assetEnv({ "/travel-tools/": '<html lang="en"><head></head><body>English</body></html>' });
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/ar/travel-tools/"), env);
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
  assert.match(result, /fsg-global-dom-localizer\.js/);
});

test("non-HTML static assets are returned without HTML runtime injection", async () => {
  const env = assetEnv({ "/fsg-language-switcher.js": { body: "window.FSG=true;", headers: { "content-type": "application/javascript" } } });
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/fsg-language-switcher.js"), env);
  assert.equal(await response.text(), "window.FSG=true;");
  assert.equal(response.headers.get("x-fsg-route-locale"), null);
});

test("localized routes emit canonical, hreflang, language and RTL metadata", async () => {
  const html = '<!doctype html><html lang="en" dir="ltr"><head><title>Travel Tools</title><link rel="canonical" href="https://flysmartglobal.pages.dev/"></head><body>English content</body></html>';
  const env = assetEnv({ "/travel-tools/": html });
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/ar/travel-tools/"), env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.match(body, /<html[^>]+lang="ar"[^>]+dir="rtl"/i);
  assert.match(body, /<link rel="canonical" href="https:\/\/flysmartglobal\.pages\.dev\/ar\/travel-tools\/">/);
  for (const [code, tag] of [["en","en"],["es","es"],["vi","vi"],["de","de"],["fr","fr"],["zh-cn","zh-CN"],["zh-tw","zh-TW"],["ja","ja"],["ko","ko"],["it","it"],["pt","pt"],["ru","ru"],["ar","ar"],["th","th"],["id","id"]]) {
    assert.ok(body.includes('hreflang="' + tag + '"'), "Missing hreflang " + code);
  }
  assert.match(body, /hreflang="x-default"/);
  assert.equal((body.match(/rel="canonical"/g) || []).length, 1, "Only one canonical link may be emitted");
});

test("Pages Preview locale URLs canonicalize to the production host", async () => {
  const env = assetEnv({ "/travel-tools/": '<html lang="en"><head></head><body>English</body></html>' });
  const response = await worker.fetch(new Request("https://branch-preview.flysmartglobal.pages.dev/de/travel-tools/"), env);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.match(body, /<link rel="canonical" href="https:\/\/flysmartglobal\.pages\.dev\/de\/travel-tools\/">/);
  assert.match(body, /hreflang="x-default" href="https:\/\/flysmartglobal\.pages\.dev\/travel-tools\/">/);
  assert.ok(!body.includes("branch-preview.flysmartglobal.pages.dev"), "Preview hostname must not be indexed as canonical production content.");
});
