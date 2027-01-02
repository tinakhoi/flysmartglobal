"use strict";

const CACHE_NAME = "fsg-offline-shell-v4";
const OFFLINE_URL = "/offline.html";
const SHELL_ASSETS = [OFFLINE_URL, "/icons/fsg-app-icon.svg", "/"];
const MAP_VENDOR_ASSETS = [
  "https://unpkg.com/maplibre-gl@5.13.0/dist/maplibre-gl.js",
  "https://unpkg.com/maplibre-gl@5.13.0/dist/maplibre-gl.css",
  "https://unpkg.com/pmtiles@4.5.0/dist/pmtiles.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        await cache.addAll(SHELL_ASSETS);
        // Optional CDN pre-cache: a temporary CDN outage must not block PWA installation.
        await Promise.allSettled(MAP_VENDOR_ASSETS.map(async assetUrl => {
          const request = new Request(assetUrl, { mode: "cors", credentials: "omit" });
          const response = await fetch(request);
          if (response && response.ok) await cache.put(request, response);
        }));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("fsg-offline-shell-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const mapVendorAssets = new Set(MAP_VENDOR_ASSETS);
  if (url.origin !== self.location.origin) {
    if (!mapVendorAssets.has(url.href)) return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === "opaque")) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return new Response("Offline map renderer is not cached on this device yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Never cache account, admin, API, booking, or user-specific responses.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin/") || url.pathname.startsWith("/account/")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === "basic" &&
            (url.pathname === "/" || url.pathname === "/index.html")) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("/", response.clone());
          await cache.put("/index.html", response.clone());
        }
        return response;
      } catch (_) {
        // Keep the actual application shell available for offline search.
        // Other routes fall back to the explicit offline information page.
        if (url.pathname === "/" || url.pathname === "/index.html") {
          const appShell = await caches.match("/") || await caches.match("/index.html");
          if (appShell) return appShell;
        }
        const offline = await caches.match(OFFLINE_URL);
        return offline || new Response("You are offline. Please reconnect and try again.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  if (!/\.(?:css|js|svg|png|webp|ico|woff2?)$/i.test(url.pathname)) return;

  // Always check for fresh code/styles first. Keep the last good copy for offline use.
  // Versioned cache names retire stale assets from previous service-worker releases.
  if (/\.(?:css|js)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === "basic") {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        const cached = await cache.match(request);
        return cached || new Response("This asset is unavailable offline.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Images, icons and fonts use cache-first to reduce repeat data usage.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
