import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/[[path]].js", import.meta.url), "utf8");
const { onRequest } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("Pages global middleware proxies API paths once to the canonical API Worker", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = request;
    return Response.json({ ok: true, coverage: { monitoredSources: 12 } });
  };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/legal/coverage?fresh=1", {
      headers: { origin: "https://preview-123.flysmartglobal.pages.dev", "x-fsg-test": "preserved" }
    });
    const response = await onRequest({ request, env: {}, next: () => { throw new Error("API must not reach static assets"); } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, coverage: { monitoredSources: 12 } });
    assert.equal(new URL(forwarded.url).origin, "https://flysmartglobal-api.tinakhoi0303.workers.dev");
    assert.equal(new URL(forwarded.url).pathname, "/api/legal/coverage");
    assert.equal(new URL(forwarded.url).search, "?fresh=1");
    assert.equal(forwarded.headers.get("origin"), "https://flysmartglobal.pages.dev");
    assert.equal(forwarded.headers.get("x-fsg-test"), "preserved");
    assert.equal(forwarded.headers.get("host"), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Pages /api/chat uses Gemini with the original model order and generation settings", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body) });
    if (calls.length === 1) return Response.json({ error: { message: "temporary provider error" } }, { status: 503 });
    return Response.json({ candidates: [{ content: { parts: [{ text: "Hola, puedo ayudarte con tu viaje." }] } }] });
  };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "Ayúdame a planear un viaje.", language: "es" })
    });
    const response = await onRequest({ request, env: { GEMINI_API_KEY: "test-only" }, next: () => { throw new Error("Chat must not reach static assets"); } });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.aiStatus, "generated");
    assert.equal(body.provider, "Gemini");
    assert.match(body.reply, /Hola/);
    assert.match(calls[0].url, /gemini-3\.8-flash:generateContent$/);
    assert.match(calls[1].url, /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(calls[1].body.generationConfig.temperature, 0.5);
    assert.equal(calls[1].body.generationConfig.maxOutputTokens, 1800);
    assert.match(calls[1].body.systemInstruction.parts[0].text, /Spanish/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Pages /api/chat fails explicitly when the Gemini secret is missing", async () => {
  const request = new Request("https://flysmartglobal.pages.dev/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Hello", language: "en" })
  });
  const response = await onRequest({ request, env: {}, next: () => { throw new Error("Chat must not fall through to another AI provider"); } });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.ok, false);
  assert.match(body.error, /Gemini is not configured/);
});

test("Pages AI chat language mapping preserves EN, ES and VI without a second provider", async () => {
  const originalFetch = globalThis.fetch;
  const prompts = [];
  globalThis.fetch = async (_url, options) => {
    prompts.push(JSON.parse(options.body).systemInstruction.parts[0].text);
    return Response.json({ candidates: [{ content: { parts: [{ text: "Generated test reply." }] } }] });
  };
  try {
    for (const [language, expected] of [["en", "English"], ["es", "Spanish"], ["vi", "Vietnamese"]]) {
      const request = new Request("https://flysmartglobal.pages.dev/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "Help me plan a trip.", language })
      });
      const response = await onRequest({ request, env: { GEMINI_API_KEY: "test-only" }, next: () => { throw new Error("Chat must not reach assets"); } });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.provider, "Gemini");
      assert.match(prompts.at(-1), new RegExp("Reply in " + expected));
    }
    assert.equal(prompts.length, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Homepage chat client does not retry through the duplicate API Worker chat route", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /fetch\('\/api\/chat', chatRequest\)/);
  assert.doesNotMatch(html, /flysmartglobal-api\.tinakhoi0303\.workers\.dev\/api\/chat/);
  assert.doesNotMatch(html, /retrying through the existing API Worker/i);
});

test("Global middleware intercepts API GET requests before static assets", async () => {
  const request = new Request("https://preview.pages.dev/api/chat", {
    method: "GET",
    headers: { accept: "application/json" }
  });
  const response = await onRequest({ request, env: {}, next: () => { throw new Error("API route must be intercepted before static assets"); } });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.deepEqual(await response.json(), { ok: false, error: "Method not allowed." });
});

test("Locale routing tries translated assets then English assets before SPA fallback", async () => {
  const requestedPaths = [];
  const request = new Request("https://preview.pages.dev/es/flight", { headers: { accept: "text/html" } });
  const context = {
    request,
    env: {},
    async next(nextRequest) {
      const path = nextRequest ? new URL(nextRequest.url).pathname : new URL(request.url).pathname;
      requestedPaths.push(path);
      if (path === "/es/flight") return new Response("not found", { status: 404 });
      if (path === "/flight") return new Response('<html lang="en"><head><title>FLYSMARTGLOBAL</title></head><body>English page</body></html>', { headers: { "content-type": "text/html" } });
      throw new Error("Unexpected static path: " + path);
    }
  };
  const response = await onRequest(context);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.ok(requestedPaths.includes("/es/flight"));
  assert.ok(requestedPaths.includes("/flight"));
  assert.match(html, /FSG_ROUTE_LOCALE="es"/);
  assert.equal(response.headers.get("x-fsg-route-locale"), "es");
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "true");
});

test("SPA page navigation falls back to index.html while API routes remain middleware-owned", async () => {
  const requestedPaths = [];
  const request = new Request("https://preview.pages.dev/visa/entry-requirements", { headers: { accept: "text/html" } });
  const context = {
    request,
    env: {},
    async next(nextRequest) {
      const path = nextRequest ? new URL(nextRequest.url).pathname : new URL(request.url).pathname;
      requestedPaths.push(path);
      if (path === "/index.html") return new Response('<!doctype html><html lang="en"><head><title>FLYSMARTGLOBAL</title></head><body>SPA shell</body></html>', { headers: { "content-type": "text/html" } });
      return new Response("not found", { status: 404 });
    }
  };
  const response = await onRequest(context);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /SPA shell/);
  assert.ok(requestedPaths.includes("/visa/entry-requirements"));
  assert.ok(requestedPaths.includes("/index.html"));
  assert.equal(response.headers.get("x-fsg-locale-fallback"), "false");
});
