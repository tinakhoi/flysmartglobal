import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequest, localeRoute, pageLanguage, injectLocaleRuntime } from "../functions/_middleware.js";
import { onRequest as chatRoute } from "../functions/api/chat.js";
import { onRequest as apiCatchallRoute } from "../functions/api/[[path]].js";
import { onRequest as runtimeProbeRoute } from "../functions/api/runtime-probe.js";

const manifest = JSON.parse(readFileSync(new URL("../locales/manifest.json", import.meta.url), "utf8"));
const common = JSON.parse(readFileSync(new URL("../locales/common.json", import.meta.url), "utf8"));

function pageContext(request, files, env = {}) {
  const requested = [];
  const context = {
    request,
    env,
    async next(nextRequest) {
      const actual = nextRequest instanceof Request ? nextRequest : request;
      const url = new URL(actual.url);
      requested.push(url.pathname);
      const value = files[url.pathname];
      if (value === undefined) return new Response("Not found", { status: 404 });
      if (typeof value === "string") return new Response(value, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
      return new Response(value.body, { status: value.status || 200, headers: value.headers || {} });
    }
  };
  return { context, requested };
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
  const { context, requested } = pageContext(new Request("https://flysmartglobal.pages.dev/de/visa-immigration/"), { "/visa-immigration/": html });
  const response = await onRequest(context);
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
  const { context, requested } = pageContext(new Request("https://flysmartglobal.pages.dev/es/travel-tools/"), { "/es/travel-tools/": html });
  const response = await onRequest(context);
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(requested, ["/es/travel-tools/"]);
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "false");
  assert.match(body, /FSG_CONTENT_LANGUAGE="es"/);
  assert.match(body, /FSG_LOCALE_FALLBACK=false/);
});

test("Arabic fallback keeps the requested locale distinct from English content", async () => {
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/ar/travel-tools/"), { "/travel-tools/": '<html lang="en"><head></head><body>English</body></html>' });
  const response = await onRequest(context);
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
});

test("Pages Functions middleware runs before the SPA asset fallback on homepage requests", async () => {
  const html = '<!doctype html><html lang="en"><head><title>Home</title></head><body>Home</body></html>';
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/"), { "/": html });
  const response = await onRequest(context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-fsg-pages-functions"), "pages-middleware");
  assert.equal(response.headers.get("x-fsg-route-locale"), "en");
});

test("non-HTML static assets are returned without HTML runtime injection", async () => {
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/fsg-language-switcher.js"), { "/fsg-language-switcher.js": { body: "window.FSG=true;", headers: { "content-type": "application/javascript" } } });
  const response = await onRequest(context);
  assert.equal(await response.text(), "window.FSG=true;");
  assert.equal(response.headers.get("x-fsg-route-locale"), null);
});

test("Pages Functions middleware chat route returns controlled JSON for unsupported methods", async () => {
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/api/chat"), {});
  const response = await chatRoute(context);
  const data = await response.json();
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("x-fsg-gemini-handler"), "pages-functions-middleware");
  assert.equal(response.headers.get("x-fsg-pages-functions"), "pages-middleware");
  assert.equal(data.code, "CHAT_METHOD_NOT_ALLOWED");
});

test("Direct Pages Functions runtime probe returns its own JSON handler marker", async () => {
  const response = await runtimeProbeRoute({});
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.handler, "pages-functions");
  assert.equal(response.headers.get("x-fsg-pages-functions"), "pages-runtime-probe");
});

test("Pages API catch-all route delegates to the shared API middleware", async () => {
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/api/chat"), {});
  const response = await apiCatchallRoute(context);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("x-fsg-gemini-handler"), "pages-functions-middleware");
});

test("Pages Functions middleware reports a missing Gemini binding as JSON", async () => {
  const { context } = pageContext(new Request("https://flysmartglobal.pages.dev/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hello" })
  }), {});
  const response = await chatRoute(context);
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("x-fsg-gemini-handler"), "pages-functions-middleware");
  assert.equal(response.headers.get("x-fsg-pages-functions"), "pages-middleware");
  assert.equal(data.code, "GEMINI_KEY_NOT_BOUND");
});
