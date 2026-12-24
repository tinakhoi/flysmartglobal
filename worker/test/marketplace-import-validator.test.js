import test from "node:test";
import assert from "node:assert/strict";
import { validateRecords } from "../../scripts/validate_marketplace_import.mjs";

const base = {
  legalName: "Example Travel Company",
  countryCode: "MX",
  city: "Mexico City",
  sourceType: "data_provider",
  sourceName: "Licensed directory",
  sourceUrl: "https://provider.example/listing/1",
  sourceLicense: "Commercial directory licence v2",
  attribution: "Provider attribution required",
  sourceCheckedAt: "2026-12-20T10:00:00Z",
  translations: { en: { displayName: "Example Travel Company" }, es: { displayName: "Empresa Ejemplo" }, vi: { displayName: "Doanh nghiệp Ví dụ" } },
  verificationStatus: "pending_review",
  listingStatus: "pending",
  latitude: 19.4326,
  longitude: -99.1332
};

test("accepts a source-backed record but keeps it pending", () => {
  const result = validateRecords([base], Date.parse("2026-12-23T10:00:00Z"));
  assert.equal(result.valid, true);
  assert.equal(result.count, 1);
});
test("rejects records without a reviewed licence or HTTPS evidence", () => {
  const result = validateRecords([{ ...base, sourceLicense: "unknown", sourceUrl: "http://provider.example" }], Date.parse("2026-12-23T10:00:00Z"));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => x.includes("sourceLicense")));
  assert.ok(result.errors.some(x => x.includes("HTTPS")));
});
test("rejects direct publication or fabricated verified status", () => {
  const result = validateRecords([{ ...base, verificationStatus: "verified", listingStatus: "published" }], Date.parse("2026-12-23T10:00:00Z"));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => x.includes("cannot set a verified")));
  assert.ok(result.errors.some(x => x.includes("cannot publish")));
});
test("rejects duplicate business/country/city identities", () => {
  const result = validateRecords([base, { ...base, legalName: "EXAMPLE Travel Company" }], Date.parse("2026-12-23T10:00:00Z"));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => x.includes("possible duplicate")));
});
test("rejects stale source checks and invalid coordinates", () => {
  const result = validateRecords([{ ...base, sourceCheckedAt: "2025-01-01", latitude: 190 }], Date.parse("2026-12-23T10:00:00Z"));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => x.includes("older than")));
  assert.ok(result.errors.some(x => x.includes("valid coordinates")));
});
