"use strict";

import test from "node:test";
import assert from "node:assert/strict";
import maps from "../travel-safe/offline-map-packs.js";
import { readFileSync } from "node:fs";

function manifest(overrides = {}) {
  return {
    schema_version: 1,
    id: "jp-tokyo-core",
    version: "2027.01.01",
    format: "pmtiles",
    region: {
      name: "Tokyo",
      country_code: "JP",
      bounds: [139.5, 35.4, 140.0, 35.9]
    },
    archive_url: "https://flysmartglobal.pages.dev/travel-safe/maps/jp-tokyo-core.pmtiles",
    archive_bytes: 1024,
    archive_sha256: "a".repeat(64),
    updated_at: "2027-01-01T00:00:00Z",
    source_registry_version: "1",
    license_registry_version: "1",
    attributions: ["© OpenStreetMap contributors"],
    style: {
      version: 8,
      sources: {
        basemap: {
          type: "vector",
          url: "pmtiles://__FSG_LOCAL_ARCHIVE__"
        }
      },
      layers: []
    },
    ...overrides
  };
}

test("accepts a bounded, signed-format PMTiles region manifest", () => {
  assert.equal(maps.validManifest(manifest()), true);
});

test("rejects archives with invalid region bounds", () => {
  assert.equal(maps.validManifest(manifest({
    region: { name: "Tokyo", country_code: "JP", bounds: [140, 36, 139, 35] }
  })), false);
});

test("rejects non-HTTPS or credential-bearing archive URLs", () => {
  assert.equal(maps.validManifest(manifest({ archive_url: "http://example.com/map.pmtiles" })), false);
  assert.equal(maps.validManifest(manifest({ archive_url: "https://user:pass@example.com/map.pmtiles" })), false);
});

test("rejects an archive above the client storage safety limit", () => {
  assert.equal(maps.validManifest(manifest({ archive_bytes: maps.maxArchiveBytes + 1 })), false);
});

test("requires a PMTiles vector source placeholder in the signed style", () => {
  assert.equal(maps.validManifest(manifest({
    style: { version: 8, sources: { basemap: { type: "vector", url: "https://tiles.example/{z}/{x}/{y}.mvt" } }, layers: [] }
  })), false);
});

test("rejects a map archive without source attribution", () => {
  assert.equal(maps.validManifest(manifest({ attributions: [] })), false);
});

test("converts IndexedDB quota failures into actionable errors without suggesting the old map was removed", () => {
  const error = maps.storageError(Object.assign(new Error("Storage full"), { name: "QuotaExceededError" }));
  assert.match(error.message, /storage quota is full/i);
  assert.match(error.message, /previously installed map has been preserved/i);
});

test("preserves ordinary download errors instead of masking their root cause", () => {
  const original = new Error("SHA-256 checksum verification failed.");
  assert.equal(maps.storageError(original), original);
});


test("requires exact Content-Length before allocating a non-streaming map response", () => {
  const source = readFileSync(new URL("../travel-safe/offline-map-packs.js", import.meta.url), "utf8");
  assert.match(source, /!Number\.isFinite\(declared\) \|\| declared !== manifest\.archive_bytes/);
  assert.match(source, /exact Content-Length when streaming is unavailable/);
});
