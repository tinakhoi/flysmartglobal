import test from "node:test";
import assert from "node:assert/strict";
import { isD1DailyReadQuotaResponse, isRegistrationThrottleResponse } from "./preview-auth-rate-limit.js";

test("known preview registration throttle is classified as skipped, not an auth regression", () => {
  assert.equal(isRegistrationThrottleResponse(429, { error: "Too many registration attempts. Try again later." }), true);
});

test("unrelated 429 responses are not silently skipped", () => {
  assert.equal(isRegistrationThrottleResponse(429, { error: "Rate limit exceeded" }), false);
});

test("successful and server-error responses are not classified as registration throttles", () => {
  assert.equal(isRegistrationThrottleResponse(200, { ok: true }), false);
  assert.equal(isRegistrationThrottleResponse(503, { error: "Service unavailable" }), false);
});

test("only an explicit D1 daily row-read quota response is classified as a quota skip", () => {
  assert.equal(isD1DailyReadQuotaResponse(503, { code: "D1_DAILY_ROW_READ_LIMIT" }), true);
  assert.equal(isD1DailyReadQuotaResponse(500, { code: "D1_DAILY_ROW_READ_LIMIT" }), false);
  assert.equal(isD1DailyReadQuotaResponse(503, { error: "Internal server error." }), false);
});
