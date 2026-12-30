import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../_worker.js", import.meta.url), "utf8");
const { default: pagesWorker } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("Pages Advanced Mode proxies API paths once to the canonical API Worker", async () => {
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
    const response = await pagesWorker.fetch(request, { ASSETS: { fetch: () => { throw new Error("Assets must not handle API paths"); } } });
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
    const response = await pagesWorker.fetch(request, { GEMINI_API_KEY: "test-only" });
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
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Chat must not fall through to another AI provider"); };
  try {
    const request = new Request("https://flysmartglobal.pages.dev/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "Hello", language: "en" })
    });
    const response = await pagesWorker.fetch(request, {});
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(body.ok, false);
    assert.match(body.error, /Gemini is not configured/);
  } finally {
    globalThis.fetch = originalFetch;
  }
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
      const response = await pagesWorker.fetch(request, { GEMINI_API_KEY: "test-only" });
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

test("Pages API method checks are not swallowed by the SPA asset fallback", async () => {
  const request = new Request("https://preview.pages.dev/api/chat", {
    method: "GET",
    headers: { accept: "application/json" }
  });
  const response = await pagesWorker.fetch(request, {
    ASSETS: { fetch: () => { throw new Error("API routes must not fall through to static assets"); } }
  });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.deepEqual(await response.json(), { ok: false, error: "Method not allowed." });
});

test("SPA page navigation still falls back to index.html after adding a top-level 404 page", async () => {
  const originalFetch = globalThis.fetch;
  const requestedPaths = [];
  const assets = {
    async fetch(request) {
      const pathname = new URL(request.url).pathname;
      requestedPaths.push(pathname);
      if (pathname === "/index.html") {
        return new Response('<!doctype html><html lang="en"><head><title>FLYSMARTGLOBAL</title></head><body>SPA shell</body></html>', {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" }
        });
      }
      return new Response('<!doctype html><html lang="en"><body>Not found</body></html>', {
        status: 404,
        headers: { "content-type": "text/html; charset=utf-8" }
      });
    }
  };
  try {
    const request = new Request("https://preview.pages.dev/visa/entry-requirements", {
      headers: { accept: "text/html" }
    });
    const response = await pagesWorker.fetch(request, { ASSETS: assets });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /SPA shell/);
    assert.equal(response.headers.get("x-fsg-locale-fallback"), "false");
    assert.ok(requestedPaths.includes("/visa/entry-requirements"));
    assert.ok(requestedPaths.includes("/index.html"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
