import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { onRequest as apiBridge } from "../functions/api/[[path]].js";
import { onRequest as pagesMiddleware } from "../functions/_middleware.js";
import { handleLocaleRequest, handleDefaultPageRequest } from "../functions/_shared/locale-middleware.js";

const originalFetch = globalThis.fetch;

test("Pages Standard Mode uses root middleware for API dispatch and locale router for pages", async () => {
  const middleware = await readFile(new URL("../functions/_middleware.js", import.meta.url), "utf8");
  const router = await readFile(new URL("../functions/[[path]].js", import.meta.url), "utf8");
  const api = await readFile(new URL("../functions/api/[[path]].js", import.meta.url), "utf8");
  const locale = await readFile(new URL("../functions/_shared/locale-middleware.js", import.meta.url), "utf8");
  assert.ok(middleware.includes('pathname === "/api" || pathname.startsWith("/api/")'));
  assert.match(middleware, /handleApiRequest/);
  assert.match(middleware, /context\.next\(\)/);
  assert.doesNotMatch(router, /handleApiRequest|pathname\.startsWith\("\/api/);
  assert.match(router, /handleLocaleRequest/);
  assert.match(api, /PRODUCTION_API_ORIGIN/);
  assert.match(api, /STAGING_API_ORIGIN/);
  assert.match(api, /x-fsg-api-bridge/);
  assert.match(locale, /export async function handleLocaleRequest/);
  assert.match(locale, /export async function handleDefaultPageRequest/);
  await assert.rejects(readFile(new URL("../_worker.js", import.meta.url)), { code: "ENOENT" });
  const routes = JSON.parse(await readFile(new URL("../_routes.json", import.meta.url), "utf8"));
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(wrangler, /pages_build_output_dir\s*=\s*["']\.\/dist["']/,
    "Pages must publish dist while keeping /functions at the project root.");
  assert.equal(routes.version, 1);
  assert.ok(routes.include.includes("/*"), "HTML and API requests must explicitly invoke Pages Functions.");
  assert.ok(routes.exclude.includes("/*.js") && routes.exclude.includes("/*.css") && routes.exclude.includes("/*.png"),
    "Static assets should bypass Functions to limit invocation usage.");
});

test("Pages middleware dispatches API requests before page/static routing", async () => {
  let captured;
  globalThis.fetch = async request => { captured = request; return Response.json({ok:true}); };
  try {
    const response = await pagesMiddleware({
      request: new Request("https://preview.flysmartglobal.pages.dev/api/legal/coverage"),
      next: async () => { throw new Error("API request must not fall through to page/static routing"); }
    });
    assert.equal(captured.url, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/legal/coverage");
    assert.equal(response.headers.get("x-fsg-api-bridge"), "staging-pages-function");
  } finally { globalThis.fetch = originalFetch; }
});

test("Pages middleware passes non-API requests to locale/page routing", async () => {
  const expected = new Response("page");
  const response = await pagesMiddleware({
    request: new Request("https://preview.flysmartglobal.pages.dev/visa-immigration/"),
    next: async () => expected
  });
  assert.equal(response, expected);
});

test("Preview API bridge forwards to staging and marks the executed Pages Function", async () => {
  let captured;
  globalThis.fetch = async request => { captured = request; return Response.json({ok:true,environment:"staging"}); };
  try {
    const response = await apiBridge({request:new Request("https://preview.flysmartglobal.pages.dev/api/legal/coverage?probe=1")});
    assert.equal(captured.url,"https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/legal/coverage?probe=1");
    assert.equal(response.headers.get("x-fsg-api-bridge"),"staging-pages-function");
    assert.deepEqual(await response.json(),{ok:true,environment:"staging"});
  } finally { globalThis.fetch = originalFetch; }
});

test("Production API bridge forwards to production Worker", async () => {
  let captured;
  globalThis.fetch = async request => { captured = request; return Response.json({ok:true}); };
  try {
    const response = await apiBridge({request:new Request("https://flysmartglobal.pages.dev/api/health")});
    assert.equal(captured.url,"https://flysmartglobal-api.tinakhoi0303.workers.dev/api/health");
    assert.equal(response.headers.get("x-fsg-api-bridge"),"production-pages-function");
  } finally { globalThis.fetch = originalFetch; }
});

test("API bridge preserves POST body, method and query", async () => {
  let captured;
  globalThis.fetch = async request => { captured = request; return Response.json({ok:true}); };
  try {
    await apiBridge({request:new Request("https://preview.flysmartglobal.pages.dev/api/visa/assistant?x=1",{method:"POST",body:JSON.stringify({nationality:"VN"}),headers:{"content-type":"application/json"}})});
    assert.equal(captured.method,"POST");
    assert.equal(captured.url,"https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/visa/assistant?x=1");
    assert.deepEqual(await captured.json(),{nationality:"VN"});
  } finally { globalThis.fetch = originalFetch; }
});

test("API upstream failure returns tagged JSON 502", async () => {
  globalThis.fetch = async () => { throw new Error("network unavailable"); };
  try {
    const response = await apiBridge({request:new Request("https://preview.flysmartglobal.pages.dev/api/health")});
    assert.equal(response.status,502);
    assert.equal(response.headers.get("x-fsg-api-bridge"),"staging-pages-function");
    assert.equal(response.headers.get("content-type"),"application/json");
  } finally { globalThis.fetch = originalFetch; }
});

test("Vietnamese route transforms HTML and exposes fallback status", async () => {
  const context = {
    request:new Request("https://preview.flysmartglobal.pages.dev/vi/?q=1"),
    next:async () => new Response('<html lang="en"><head></head><body>Home</body></html>',{headers:{"content-type":"text/html"}})
  };
  const response = await handleLocaleRequest(context,"vi");
  assert.equal(response.headers.get("x-fsg-route-locale"),"vi");
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"true");
  const html = await response.text();
  assert.match(html,/FSG_ROUTE_LOCALE="vi"/);
  assert.match(html,/hreflang="vi"/);
});

test("localized missing asset falls back to root asset", async () => {
  const paths=[];
  const context = {
    request:new Request("https://preview.flysmartglobal.pages.dev/es/visa"),
    next:async request => {
      const path=request?new URL(request.url).pathname:"/es/visa";
      paths.push(path);
      return path==="/es/visa"?new Response("missing",{status:404}):new Response('<html lang="es"><head></head></html>',{headers:{"content-type":"text/html"}});
    }
  };
  const response=await handleLocaleRequest(context,"es");
  assert.deepEqual(paths,["/es/visa","/visa"]);
  assert.equal(response.status,200);
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"true");
});

test("unrelated routes pass through without rewrite", async () => {
  const expected=new Response("ok");
  const context={request:new Request("https://preview.flysmartglobal.pages.dev/api/legal/coverage"),next:async request=>{assert.equal(request,undefined);return expected;}};
  assert.equal(await handleLocaleRequest(context,"vi"),expected);
});


test("default English HTML routes retain shared language scripts and canonical metadata", async () => {
  const context = {
    request: new Request("https://preview.flysmartglobal.pages.dev/visa-immigration/"),
    next: async () => new Response('<html lang="en"><head></head><body>Visa</body></html>', {
      headers: { "content-type": "text/html; charset=utf-8" }
    })
  };
  const response = await handleDefaultPageRequest(context);
  assert.equal(response.headers.get("x-fsg-route-locale"), "en");
  assert.equal(response.headers.get("content-language"), "en");
  const html = await response.text();
  assert.ok(html.includes("fsg-language-switcher.js"));
  assert.ok(html.includes("fsg-global-dom-localizer.js"));
  assert.ok(html.includes('rel="canonical" href="https://flysmartglobal.pages.dev/visa-immigration/'));
});
