import test from "node:test";
import assert from "node:assert/strict";
import { createFlightWatch, processFlightByteEvent, markFlightNotificationRead } from "../src/flightbyte-trip-watches.js";

test("rejects invalid flight watch input before calling the provider", async () => {
  const result = await createFlightWatch({ FLIGHTBYTE_API_KEY: "key", FLIGHTBYTE_WEBHOOK_SECRET: "secret" }, { id: "user_1" }, "trip_1", {
    carrier: "bad airline", flightNumber: "123", date: "not-a-date"
  });
  assert.equal(result.status, 400);
  assert.match(await result.text(), /valid airline code/);
});

test("creates a FlightByte watch with shared webhook secret and opaque trip metadata", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const rows = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes("SELECT id FROM trips")) return { id: "trip_1" };
              if (sql.includes("SELECT id,subscription_id,status")) return null;
              if (sql.includes("SELECT id,trip_id,carrier")) return { id: "watch_1", trip_id: "trip_1", carrier: "AM", flight_number: "123", flight_date: values[0] };
              return null;
            },
            async run() { rows.push({ sql, values }); return { success: true, meta: { changes: 1 } }; }
          };
        }
      };
    }
  };
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ id: "sub_1", status: "active", flightKey: "AM123:2026-12-27" }), { status: 201, headers: { "content-type": "application/json" } });
  };
  try {
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const response = await createFlightWatch({
      DB: db, FLIGHTBYTE_API_KEY: "test_api_key", FLIGHTBYTE_WEBHOOK_SECRET: "test_shared_secret"
    }, { id: "user_1" }, "trip_1", { carrier: "AM", flightNumber: "123", date, origin: "MEX" });
    assert.equal(response.status, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.flightbyte.dev/v1/subscriptions");
    assert.equal(calls[0].init.headers["x-api-key"], "test_api_key");
    assert.equal(calls[0].body.secret, "test_shared_secret");
    assert.deepEqual(calls[0].body.metadata, { watchId: rows[0].values[0] });
    assert.equal(rows.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps a flight update to an in-app notification exactly once", async () => {
  const notifications = new Set();
  let notificationAttempts = 0;
  const updates = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() { return { id: "watch_1", user_id: "user_1", trip_id: "trip_1", carrier: "AM", flight_number: "123", flight_date: "2026-12-27", status: "active" }; },
            async run() { if (sql.includes("INSERT INTO flightbyte_notifications")) { notificationAttempts++; notifications.add(values[4]); } else updates.push({ sql, values }); return { success: true, meta: { changes: 1 } }; }
          };
        }
      };
    }
  };
  const event = {
    id: "evt_1", type: "flight.updated", subscriptionId: "sub_1", createdAt: new Date().toISOString(),
    metadata: { watchId: "watch_1" }, flightKey: "AM123:2026-12-27",
    changes: [{ type: "delay.increased", message: "Departure delayed by 30 minutes" }]
  };
  assert.deepEqual(await processFlightByteEvent({ DB: db }, event, "sub_1"), { matched: true, notified: true });
  assert.deepEqual(await processFlightByteEvent({ DB: db }, event, "sub_1"), { matched: true, notified: true });
  assert.equal(notificationAttempts, 2);
  assert.equal(notifications.size, 1, "UNIQUE(event_id) stores one notification despite provider retries");
  assert.equal(updates.length, 2);
});

test("marks only the authenticated user's notification as read", async () => {
  let bound;
  const db = { prepare() { return { bind(...values) { bound = values; return { async run() { return { meta: { changes: 1 } }; } }; } }; } };
  const response = await markFlightNotificationRead({ DB: db }, { id: "user_1" }, "notice_1");
  assert.equal(response.status, 200);
  assert.deepEqual(bound, ["notice_1", "user_1"]);
});


test("ignores out-of-order FlightByte events so an old snapshot cannot roll back a trip", async () => {
  let writes = 0;
  const latest = new Date().toISOString();
  const db = {
    prepare() {
      return { bind() {
        return {
          async first() { return { id: "watch_1", user_id: "user_1", trip_id: "trip_1", carrier: "AM", flight_number: "123", flight_date: "2026-12-27", status: "completed", last_event_at: latest }; },
          async run() { writes++; return { success: true, meta: { changes: 1 } }; }
        };
      } };
    }
  };
  const older = new Date(Date.parse(latest) - 60000).toISOString();
  const result = await processFlightByteEvent({ DB: db }, {
    id: "evt_old", type: "subscription.activated", subscriptionId: "sub_1",
    createdAt: older, metadata: { watchId: "watch_1" }
  }, "sub_1");
  assert.deepEqual(result, { matched: true, notified: false, stale: true });
  assert.equal(writes, 0);
});


test("lists only the authenticated user's bounded flight notifications", async () => {
  let sqlText = "", bound = [];
  const db = {
    prepare(sql) {
      sqlText = sql;
      return { bind(...values) { bound = values; return { async all() { return { results: [{ id: "notice_1", user_id: "user_1", payload_json: JSON.stringify({ status: "delayed" }) }] }; } }; } };
    }
  };
  const { listFlightNotifications } = await import("../src/flightbyte-trip-watches.js");
  const response = await listFlightNotifications({ DB: db }, { id: "user_1" });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(bound, ["user_1"]);
  assert.match(sqlText, /WHERE user_id=\?/);
  assert.match(sqlText, /ORDER BY created_at DESC LIMIT 100/);
  assert.deepEqual(data.notifications[0].payload, { status: "delayed" });
});


test("enforces the FlightByte free-plan three-watch monthly cap atomically before provider subscription", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0, insertSql = "";
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes("SELECT id FROM trips")) return { id: "trip_1" };
              if (sql.includes("SELECT id,subscription_id,status")) return null;
              return null;
            },
            async run() {
              if (sql.includes("INSERT INTO flightbyte_trip_watches")) { insertSql = sql; return { meta: { changes: 0 } }; }
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  globalThis.fetch = async () => { providerCalls++; return new Response(JSON.stringify({ id: "sub_should_not_exist" }), { status: 201 }); };
  try {
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const response = await createFlightWatch({
      DB: db, FLIGHTBYTE_API_KEY: "test_api_key", FLIGHTBYTE_WEBHOOK_SECRET: "test_shared_secret"
    }, { id: "user_1" }, "trip_1", { carrier: "AM", flightNumber: "123", date });
    assert.equal(response.status, 429);
    assert.match(await response.text(), /3 watched flights per calendar month/);
    assert.match(insertSql, /SELECT[\s\S]*COUNT\(\*\)[\s\S]*created_at>=date\('now','start of month'\)[\s\S]*<3/);
    assert.equal(providerCalls, 0, "the provider must not receive a fourth monthly watch request");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
