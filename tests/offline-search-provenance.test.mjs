import test from "node:test";
import assert from "node:assert/strict";
import offline from "../travel-safe/offline-search.js";

const place = {
  id: "fixture-1", name: "Example Hospital", category: "hospital",
  latitude: 19.4, longitude: -99.1, source_id: "fixture-source",
  source_url: "https://data.example.test/place/1", license_id: "fixture-license",
  verification_status: "source_reported"
};

test("offline POIs require an absolute HTTPS provenance URL", () => {
  assert.equal(offline.validPlace(place), true);
  assert.equal(offline.validPlace({ ...place, source_url: "http://data.example.test/place/1" }), false);
  assert.equal(offline.validPlace({ ...place, source_url: "javascript:alert(1)" }), false);
  assert.equal(offline.validPlace({ ...place, source_url: "https://user:pass@data.example.test/place/1" }), false);
  assert.equal(offline.validPlace({ ...place, source_url: "https://" }), false);
});

test("verified POIs still require reviewer, timestamp and method provenance", () => {
  assert.equal(offline.validPlace({ ...place, verification_status: "verified" }), false);
  assert.equal(offline.validPlace({ ...place, verification_status: "verified", verified_by: "reviewer", verified_at: "2027-01-01T00:00:00Z", verification_method: "official source check" }), true);
});
