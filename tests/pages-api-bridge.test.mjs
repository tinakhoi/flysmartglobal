import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker, { apiOriginForHost, localeRoute } from "../_worker.js";

const originalFetch = globalThis.fetch;

function envWithAssets(handler) {
  return { ASSETS: { fetch: handler } };
}

test("Pages uses one Advanced Mode worker and the build packages that worker without Pages Functions", async () => {
  const source = await readFile(new URL("../_worker.js", import.meta.url), "utf8");
  const build = await readFile(new URL("../scripts/build-pages.mjs", import.meta.url), "utf8");
  assert.match(source, /async fetch\(request, env\)/);
  assert.match(source, /env\.ASSETS\.fetch/);
  assert.match(build, /single Advanced Mode worker/i);
  assert.match(build, /_worker\.js/);
  assert.match(build, /"functions"/);
  assert.doesNotMatch(build, /copy\(resolve\(root, "functions"/);
});

test("production and custom domains use the production API while immutable previews use staging", () => {
  assert.equal(apiOriginForHost("flysmartglobal.pages.dev"), "https://flysmartglobal-api.tinakhoi0303.workers.dev");
  assert.equal(apiOriginForHost("flysmartglobalworld.com"), "https://flysmartglobal-api.tinakhoi0303.workers.dev");
  assert.equal(apiOriginForHost("www.flysmartglobalworld.com"), "https://flysmartglobal-api.tinakhoi0303.workers.dev");
  assert.equal(apiOriginForHost("pr-123.flysmartglobal.pages.dev"), "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev");
  assert.deepEqual(localeRoute("/de/visa"), { locale: "de", assetPath: "/visa" });
});

test("preview API requests use the staging Worker and normalize the trusted origin", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true, environment: "staging" });
  };
  try {
    const response = await worker.fetch(
      new Request("https://pr-123.flysmartglobal.pages.dev/api/legal/coverage?probe=1"),
      envWithAssets(async () => new Response("unused"))
    );
    assert.equal(captured.url, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/legal/coverage?probe=1");
    assert.equal(captured.headers.get("Origin"), "https://flysmartglobal.pages.dev");
    assert.equal(captured.headers.get("Host"), null);
    assert.equal(response.headers.get("x-fsg-api-bridge"), "proxied");
    assert.deepEqual(await response.json(), { ok: true, environment: "staging" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("production API requests use the production Worker on the custom domain", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true });
  };
  try {
    const response = await worker.fetch(
      new Request("https://flysmartglobalworld.com/api/health"),
      envWithAssets(async () => new Response("unused"))
    );
    assert.equal(captured.url, "https://flysmartglobal-api.tinakhoi0303.workers.dev/api/health");
    assert.equal(response.headers.get("x-fsg-api-bridge"), "proxied");
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Connect registration from a non-production Preview uses its isolated Worker", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: false, error: "Invalid registration input." }, { status: 400 });
  };
  try {
    const response = await worker.fetch(
      new Request("https://pr-123.flysmartglobal.pages.dev/api/connect/registration/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({})
      }),
      envWithAssets(async () => new Response("unused"))
    );
    assert.equal(captured.url, "https://flysmartglobal-connect-preview.tinakhoi0303.workers.dev/api/connect/registration/start");
    assert.equal(captured.headers.get("Origin"), "https://flysmartglobal.pages.dev");
    assert.equal(response.status, 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("locale routing preserves SEO, explicit fallback, localized scripts and RTL", async () => {
  const requested = [];
  const env = envWithAssets(async request => {
    const path = new URL(request.url).pathname;
    requested.push(path);
    if (path === "/vi/" || path === "/ar/") return new Response("missing", { status: 404 });
    return new Response('<html lang="en"><head><link rel="canonical" href="https://old.example/"></head><body>Home</body></html>', {
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  });

  const vietnamese = await worker.fetch(new Request("https://pr-123.flysmartglobal.pages.dev/vi/"), env);
  assert.deepEqual(requested.slice(0, 2), ["/vi/", "/"]);
  assert.equal(vietnamese.headers.get("content-language"), "en");
  assert.equal(vietnamese.headers.get("x-fsg-route-locale"), "vi");
  assert.equal(vietnamese.headers.get("x-fsg-locale-fallback"), "true");
  const viHtml = await vietnamese.text();
  assert.match(viHtml, /<html lang="vi" dir="ltr">/);
  assert.match(viHtml, /rel="canonical" href="https:\/\/flysmartglobal\.pages\.dev\/vi\//);
  assert.match(viHtml, /hreflang="zh-CN"/);
  assert.match(viHtml, /fsg-global-dom-localizer\.js/);
  assert.doesNotMatch(viHtml, /old\.example/);

  const arabic = await worker.fetch(new Request("https://pr-123.flysmartglobal.pages.dev/ar/"), env);
  assert.equal(arabic.headers.get("x-fsg-locale-fallback"), "true");
  const arHtml = await arabic.text();
  assert.match(arHtml, /<html lang="ar" dir="rtl">/);
  assert.match(arHtml, /hreflang="ar"/);
});
