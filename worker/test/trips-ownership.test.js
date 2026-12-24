import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const secret = "test-only-session-secret-with-at-least-32-bytes";
const sessionId = "trip-owner-session";
const owner = { id: "trip-owner", email: "owner@example.test", role: "user", status: "active", session_id: sessionId };

async function sessionCookie() {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(sessionId));
  return "__Host-fsg_session=" + encodeURIComponent(sessionId + "." + Buffer.from(signature).toString("base64url"));
}

function database() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const statement = { params: [], bind(...params) { this.params = params; return this; },
        async first() { return sql.includes("JOIN users u ON u.id=s.user_id") ? owner : null; },
        async all() { return { results: [] }; },
        async run() { calls.push({ sql, params: this.params }); return { success: true, meta: { changes: 0 } }; }
      };
      return statement;
    }
  };
}

const env = DB => ({ DB, SITE_ORIGIN: "https://flysmartglobal.pages.dev", SESSION_SECRET: secret });

test("trip list requires an authenticated account before querying trip data", async () => {
  const DB = database();
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/trips", {
    headers: { Origin: "https://flysmartglobal.pages.dev" }
  }), env(DB));
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});

test("trip deletion is scoped to the authenticated owner and reports an absent foreign trip", async () => {
  const DB = database();
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/trips/another-users-trip", {
    method: "DELETE",
    headers: { Cookie: await sessionCookie(), Origin: "https://flysmartglobal.pages.dev" }
  }), env(DB));
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.changed, false);
  const deletion = DB.calls.find(call => call.sql.startsWith("DELETE FROM trips"));
  assert.ok(deletion);
  assert.match(deletion.sql, /WHERE id=\? AND user_id=\?/);
  assert.deepEqual(deletion.params, ["another-users-trip", owner.id]);
});


test("repeating a trip sync with the same client identifier updates the existing account row", async () => {
  const calls = [];
  const existing = { id: "existing-trip-row" };
  const DB = {
    calls,
    prepare(sql) {
      const statement = { params: [], bind(...params) { this.params = params; return this; },
        async first() {
          if (sql.includes("JOIN users u ON u.id=s.user_id")) return owner;
          if (sql.includes("SELECT id FROM trips WHERE user_id=? AND client_id=?")) return existing;
          return null;
        },
        async all() { return { results: [] }; },
        async run() { calls.push({ sql, params: this.params }); return { success: true, meta: { changes: 1 } }; }
      };
      return statement;
    }
  };
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/trips", {
    method: "POST",
    headers: { Cookie: await sessionCookie(), Origin: "https://flysmartglobal.pages.dev", "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: "device-trip-123", origin: "Mexico City", destination: "Paris", start: "2027-01-10", end: "2027-01-18", notes: "Updated locally" })
  }), env(DB));
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.equal(result.id, existing.id);
  assert.equal(result.updated, true);
  assert.equal(calls.some(call => call.sql.startsWith("INSERT INTO trips")), false);
  const update = calls.find(call => call.sql.startsWith("UPDATE trips SET"));
  assert.ok(update);
  assert.match(update.sql, /WHERE id=\? AND user_id=\?/);
  assert.equal(update.params.at(-1), owner.id);
});


test("concurrent trip sync insert conflict recovers by updating the winning account row", async () => {
  const calls = [];
  let clientLookupCount = 0;
  const existing = { id: "concurrent-winning-row" };
  const DB = {
    calls,
    prepare(sql) {
      const statement = { params: [], bind(...params) { this.params = params; return this; },
        async first() {
          if (sql.includes("JOIN users u ON u.id=s.user_id")) return owner;
          if (sql.includes("SELECT id FROM trips WHERE user_id=? AND client_id=?")) {
            clientLookupCount++;
            return clientLookupCount === 1 ? null : existing;
          }
          return null;
        },
        async all() { return { results: [] }; },
        async run() {
          calls.push({ sql, params: this.params });
          if (sql.startsWith("INSERT INTO trips")) throw new Error("unique client sync key conflict");
          return { success: true, meta: { changes: 1 } };
        }
      };
      return statement;
    }
  };
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/trips", {
    method: "POST",
    headers: { Cookie: await sessionCookie(), Origin: "https://flysmartglobal.pages.dev", "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: "device-trip-race", origin: "Mexico City", destination: "Tokyo", start: "2027-02-01", end: "2027-02-09", notes: "Retry after concurrent sync" })
  }), env(DB));
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.equal(result.id, existing.id);
  assert.equal(result.updated, true);
  assert.equal(clientLookupCount, 2);
  assert.equal(calls.filter(call => call.sql.startsWith("INSERT INTO trips")).length, 1);
  const update = calls.find(call => call.sql.startsWith("UPDATE trips SET"));
  assert.ok(update);
  assert.match(update.sql, /WHERE id=\\? AND user_id=\\?/);
  assert.equal(update.params.at(-1), owner.id);
});
