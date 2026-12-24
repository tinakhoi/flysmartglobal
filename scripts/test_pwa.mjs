import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");

function harness({ fetchImpl = async () => new Response("fresh", { status: 200 }), offline = new Response("offline", { status: 200 }) } = {}) {
  const listeners = new Map();
  const stored = new Map();
  const cache = {
    async addAll(urls) { stored.set("__precache__", [...urls]); },
    async put(request, response) { stored.set(typeof request === "string" ? request : request.url, response); },
    async match(request) { return stored.get(typeof request === "string" ? request : request.url) || null; }
  };
  const caches = {
    async open() { return cache; },
    async match() { return offline; },
    async keys() { return ["fsg-offline-shell-v1", "unrelated-cache"]; },
    async delete(key) { stored.set("__deleted__" + key, true); return true; }
  };
  const self = {
    location: { origin: "https://flysmartglobal.pages.dev" },
    clients: { async claim() {} },
    addEventListener(type, callback) { listeners.set(type, callback); },
    skipWaiting: async () => {}
  };
  const context = { self, caches, URL, Response, Request, fetch: fetchImpl, Promise, console };
  vm.runInNewContext(source, context, { filename: "sw.js" });
  return { listeners, stored, caches };
}

test("service worker install precaches the offline page and app icon", async () => {
  const h = harness();
  let wait;
  h.listeners.get("install")({ waitUntil(promise) { wait = promise; } });
  await wait;
  assert.deepEqual(h.stored.get("__precache__"), ["/offline.html", "/icons/fsg-app-icon.svg"]);
});

test("service worker never intercepts private API, admin or account routes", () => {
  const h = harness();
  for (const path of ["/api/auth/me", "/api/admin/overview", "/account/sessions"]) {
    let intercepted = false;
    h.listeners.get("fetch")({
      request: new Request("https://flysmartglobal.pages.dev" + path),
      respondWith() { intercepted = true; }
    });
    assert.equal(intercepted, false, path + " must bypass service worker");
  }
});

test("service worker does not intercept non-GET requests", () => {
  const h = harness();
  let intercepted = false;
  h.listeners.get("fetch")({
    request: new Request("https://flysmartglobal.pages.dev/api/auth/logout", { method: "POST" }),
    respondWith() { intercepted = true; }
  });
  assert.equal(intercepted, false);
});

test("offline navigation returns the cached offline page when network fetch fails", async () => {
  const h = harness({ fetchImpl: async () => { throw new Error("offline"); } });
  let responsePromise;
  h.listeners.get("fetch")({
    request: { url: "https://flysmartglobal.pages.dev/travel-guide/", method: "GET", mode: "navigate" },
    respondWith(promise) { responsePromise = promise; }
  });
  const response = await responsePromise;
  assert.equal(await response.text(), "offline");
});

test("CSS and JavaScript assets use fresh-first fetch and cache successful same-origin responses", async () => {
  let fetches = 0;
  const h = harness({ fetchImpl: async () => {
    fetches++;
    return { ok: true, type: "basic", clone() { return this; }, async text() { return "fresh asset"; } };
  }});
  let responsePromise;
  h.listeners.get("fetch")({
    request: { url: "https://flysmartglobal.pages.dev/app.js", method: "GET", mode: "same-origin" },
    respondWith(promise) { responsePromise = promise; }
  });
  const response = await responsePromise;
  assert.equal(await response.text(), "fresh asset");
  assert.equal(fetches, 1);
  assert.ok(h.stored.has("https://flysmartglobal.pages.dev/app.js"));
});
