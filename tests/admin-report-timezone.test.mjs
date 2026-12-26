import test from "node:test";
import assert from "node:assert/strict";
import { dateKeyInZone, zonedDateStartUtc, reportPeriodBuckets } from "../worker/src/report-timezone.js";

test("Mexico City calendar day boundaries use local midnight", () => {
  assert.equal(zonedDateStartUtc("2026-12-26", "America/Mexico_City"), "2026-12-26T06:00:00.000Z");
  assert.equal(dateKeyInZone(new Date("2026-12-26T05:59:59.000Z"), "America/Mexico_City"), "2026-12-25");
  assert.equal(dateKeyInZone(new Date("2026-12-26T06:00:00.000Z"), "America/Mexico_City"), "2026-12-26");
});

test("New York daily report buckets respect daylight-saving transitions", () => {
  const buckets = reportPeriodBuckets("2026-03-08", "2026-03-09", "daily", "America/New_York");
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].start, "2026-03-08T05:00:00.000Z");
  assert.equal(buckets[0].end, "2026-03-09T04:00:00.000Z");
  assert.equal(buckets[1].start, "2026-03-09T04:00:00.000Z");
  assert.equal(buckets[1].end, "2026-03-10T04:00:00.000Z");
});

test("London report boundaries respect daylight-saving transitions", () => {
  assert.equal(zonedDateStartUtc("2026-03-29", "Europe/London"), "2026-03-29T00:00:00.000Z");
  assert.equal(zonedDateStartUtc("2026-03-30", "Europe/London"), "2026-03-29T23:00:00.000Z");
});

test("weekly periods start on Monday and preserve the selected local date range", () => {
  const buckets = reportPeriodBuckets("2026-03-04", "2026-03-08", "weekly", "America/Mexico_City");
  assert.equal(buckets.length, 1);
  assert.equal(buckets[0].period, "2026-03-02");
  assert.equal(buckets[0].start, "2026-03-04T06:00:00.000Z");
  assert.equal(buckets[0].end, "2026-03-09T06:00:00.000Z");
});

test("monthly and yearly buckets use stable calendar labels", () => {
  const monthly = reportPeriodBuckets("2026-02-15", "2026-04-02", "monthly", "UTC");
  assert.deepEqual(monthly.map(bucket => bucket.period), ["2026-02", "2026-03", "2026-04"]);
  const yearly = reportPeriodBuckets("2024-06-01", "2026-02-01", "yearly", "UTC");
  assert.deepEqual(yearly.map(bucket => bucket.period), ["2024", "2025", "2026"]);
});

test("invalid IANA timezone identifiers fail closed", () => {
  assert.throws(() => zonedDateStartUtc("2026-01-01", "Not/A_Real_Zone"));
});
