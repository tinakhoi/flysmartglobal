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
