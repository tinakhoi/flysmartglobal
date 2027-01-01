import test from "node:test";
import assert from "node:assert/strict";
import { isRegistrationThrottleResponse } from "./preview-auth-rate-limit.js";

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
