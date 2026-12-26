import test from "node:test";
import assert from "node:assert/strict";
import { verifyFlightByteSignature, retryPendingFlightByteEvents } from "../src/flightbyte-webhook.js";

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
  const timestamp = Math.floor(Date.now() / 1000);
  assert.equal(await verifyFlightByteSignature(secret, await sign(secret, body, timestamp), body, timestamp), true);
});

test("rejects a modified body", async () => {
  const secret = "whsec_test_only";
  const body = new TextEncoder().encode('{"id":"evt_1"}');
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await sign(secret, body, timestamp);
  assert.equal(await verifyFlightByteSignature(secret, signature, new TextEncoder().encode('{"id":"evt_2"}'), timestamp), false);
});

test("rejects stale signatures and malformed headers", async () => {
  const body = new TextEncoder().encode("{}");
  assert.equal(await verifyFlightByteSignature("secret", "t=1,v1=" + "0".repeat(64), body, 1000), false);
  assert.equal(await verifyFlightByteSignature("secret", "invalid", body, 1000), false);
});


test("receives and deduplicates a correctly signed webhook with matching timestamp header", async () => {
  const { receiveFlightByteWebhook } = await import("../src/flightbyte-webhook.js");
  const secret = "whsec_test_only";
  const timestamp = Math.floor(Date.now() / 1000);
  const raw = new TextEncoder().encode(JSON.stringify({
    id: "evt_delivery_1",
    type: "flight.updated",
    subscriptionId: "sub_test_1",
    flightKey: "AB123"
  }));
  const signature = await sign(secret, raw, timestamp);
  const stored = new Set();
  const env = {
    FLIGHTBYTE_WEBHOOK_SECRET: secret,
    DB: {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              async first() { return null; },
              async run() {
                if (sql.includes("INSERT INTO flightbyte_webhook_events")) stored.add(values[0]);
                return { success: true, meta: { changes: 1 } };
              }
            };
          }
        };
      }
    }
  };
  const headers = {
    "content-type": "application/json",
    "x-flightbyte-signature": signature,
    "x-flightbyte-timestamp": String(timestamp),
    "x-flightbyte-event-id": "evt_delivery_1",
    "x-flightbyte-event-type": "flight.updated",
    "x-flightbyte-subscription-id": "sub_test_1"
  };
  const makeRequest = () => new Request("https://worker.example/hooks/flights", { method: "POST", headers, body: raw });
  const first = await receiveFlightByteWebhook(makeRequest(), env);
  const retry = await receiveFlightByteWebhook(makeRequest(), env);
  assert.equal(first.status, 204);
  assert.equal(retry.status, 204);
  assert.equal(stored.size, 1, "the unique event_id constraint stores only one copy across provider retries");
});

test("rejects a timestamp header that does not match the signed timestamp", async () => {
  const { receiveFlightByteWebhook } = await import("../src/flightbyte-webhook.js");
  const secret = "whsec_test_only";
  const timestamp = Math.floor(Date.now() / 1000);
  const raw = new TextEncoder().encode(JSON.stringify({ id: "evt_2", type: "flight.updated", subscriptionId: "sub_2" }));
  const headers = {
    "x-flightbyte-signature": await sign(secret, raw, timestamp),
    "x-flightbyte-timestamp": String(timestamp + 1),
    "x-flightbyte-event-id": "evt_2",
    "x-flightbyte-event-type": "flight.updated",
    "x-flightbyte-subscription-id": "sub_2"
  };
  const response = await receiveFlightByteWebhook(new Request("https://worker.example/hooks/flights", { method: "POST", headers, body: raw }), {
    FLIGHTBYTE_WEBHOOK_SECRET: secret,
    DB: { prepare() { throw new Error("DB must not be reached for invalid timestamps"); } }
  });
  assert.equal(response.status, 401);
});


test("retries a durably stored FlightByte event and marks it processed", async () => {
  const event = { id: "evt_retry_1", type: "subscription.test", subscriptionId: "sub_retry_1", createdAt: new Date().toISOString(), metadata: { watchId: "watch_retry_1" } };
  let processedAt = false;
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async all() {
              return { results: [{ event_id: event.id, subscription_id: event.subscriptionId, payload_json: JSON.stringify(event) }] };
            },
            async first() {
              return { id: "watch_retry_1", user_id: "user_1", trip_id: "trip_1", carrier: "AM", flight_number: "123", flight_date: "2026-12-27", status: "active" };
            },
            async run() {
              if (sql.includes("UPDATE flightbyte_webhook_events")) processedAt = true;
              return { success: true, meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  const result = await retryPendingFlightByteEvents({ DB: db });
  assert.deepEqual(result, { scanned: 1, processed: 1 });
  assert.equal(processedAt, true);
});
