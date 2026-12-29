import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { localeRoute, pageLanguage, injectLocaleRuntime } from "../_worker.js";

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
  assert.match(body, /<html[^>]*lang="ar" dir="rtl"/);
});

test("all 15 locale routes expose correct language, direction, canonical and hreflang metadata", async () => {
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
    assert.ok(body.includes('rel="canonical"'), locale + " canonical URL missing");
    assert.ok(body.includes("fsg-global-dom-localizer.js"), locale + " global localizer missing");
    assert.equal(response.headers.get("x-fsg-locale-fallback"), ["en","es","vi"].includes(locale) ? "false" : "true");
  }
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


test("EN/ES/VI language changes stay in-page on unprefixed pages instead of routing to English fallback assets", () => {
  const switcher = readFileSync(new URL("../fsg-language-switcher.js", import.meta.url), "utf8");
  assert.match(switcher, /function explicitRouteLocale\(\)/);
  assert.match(switcher, /if \(!explicitRouteLocale\(\) && \["en", "es", "vi"\]\.includes\(locale\)\)/);
  assert.match(switcher, /if \(nativeSetter\) nativeSetter\(code, false\)/);
  assert.match(switcher, /applyInPageLocale\(locale, select\)/);
  assert.match(switcher, /window\.FSG_ROUTE_LOCALE = code/);
  assert.match(switcher, /window\.FSG_CONTENT_LANGUAGE = code/);
  assert.match(switcher, /window\.dispatchEvent\(new CustomEvent\("fsg:language-changed"/);
  assert.match(switcher, /const explicit = explicitRouteLocale\(\);\s*if \(explicit\) return explicit/);
  assert.match(switcher, /if \(select && select\.value\) return normalize\(select\.value\)/);
});
