"use strict";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const validator = readFileSync(new URL("../scripts/validate_site.py", import.meta.url), "utf8");

test("registers the root-scoped service worker on secure origins", () => {
  assert.match(html, /navigator\.serviceWorker\.register\(["']\/sw\.js["']/);
  assert.match(html, /scope:\s*["']\/["']/);
});

test("pre-caches the pinned MapLibre and PMTiles runtime assets without making them install-critical", () => {
  for (const asset of [
    "https://unpkg.com/maplibre-gl@5.13.0/dist/maplibre-gl.js",
    "https://unpkg.com/maplibre-gl@5.13.0/dist/maplibre-gl.css",
    "https://unpkg.com/pmtiles@4.5.0/dist/pmtiles.js"
  ]) assert.ok(worker.includes(asset), "missing offline renderer asset: " + asset);
  assert.match(worker, /Promise\.allSettled\(MAP_VENDOR_ASSETS\.map/);
  assert.match(worker, /cache\.put\(request,\s*response\)/);
});

test("serves cached map vendor assets when the device is offline", () => {
  assert.match(worker, /const cached\s*=\s*await cache\.match\(request\);\s*if\s*\(cached\)\s*return cached;/);
  assert.match(worker, /Offline map renderer is not cached on this device yet/);
});

test("static validator accepts the current versioned PWA cache and async offline fallback", () => {
  assert.match(validator, /fsg-offline-shell-v\[3-9\]/);
  assert.match(validator, /'fetch\(request\)'/);
  assert.match(validator, /'catch \(_\)'/);
  assert.doesNotMatch(validator, /fetch\(request\)\.catch/);
});
