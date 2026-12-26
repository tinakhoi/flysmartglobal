import test from "node:test";
import assert from "node:assert/strict";
import { verifyFlightByteSignature } from "../src/flightbyte-webhook.js";

async function sign(secret, body, timestamp) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const prefix = new TextEncoder().encode(String(timestamp) + ".");
  const message = new Uint8Array(prefix.length + body.length);
  message.set(prefix);
  message.set(body, prefix.length);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return "t=" + timestamp + ",v1=" + Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

test("accepts a valid FlightByte signature over raw bytes", async () => {
  const secret = "whsec_test_only";
  const body = new TextEncoder().encode('{"id":"evt_1","type":"flight.updated"}');
  const timestamp = 1787712000;
  assert.equal(await verifyFlightByteSignature(secret, await sign(secret, body, timestamp), body, timestamp), true);
});

test("rejects a modified body", async () => {
  const secret = "whsec_test_only";
  const body = new TextEncoder().encode('{"id":"evt_1"}');
  const timestamp = 1787712000;
  const signature = await sign(secret, body, timestamp);
  assert.equal(await verifyFlightByteSignature(secret, signature, new TextEncoder().encode('{"id":"evt_2"}'), timestamp), false);
});

test("rejects stale signatures and malformed headers", async () => {
  const body = new TextEncoder().encode("{}");
  assert.equal(await verifyFlightByteSignature("secret", "t=1,v1=" + "0".repeat(64), body, 1000), false);
  assert.equal(await verifyFlightByteSignature("secret", "invalid", body, 1000), false);
});
