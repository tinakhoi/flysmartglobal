import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "a6-my-trips-test-session-secret-more-than-32-characters";
const ORIGIN = "https://flysmartglobal.pages.dev";

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function signature(value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function makeEnv({ failTripRateLimit = false } = {}) {
  const users = new Map([
    ["user-a", { id: "user-a", email: "a@example.com", role: "user", status: "active" }],
    ["user-b", { id: "user-b", email: "b@example.com", role: "user", status: "active" }]
  ]);
  const sessions = new Map();
  const trips = new Map();
  const rateClaims = new Map();
  const env = {
    SITE_ORIGIN: ORIGIN,
    SESSION_SECRET: SECRET,
    DB: {
      prepare(sql) {
        const statement = {
          sql, params: [],
          bind(...params) { this.params = params; return this; },
          async first() {
            if (sql.includes("FROM sessions s JOIN users u")) {
              const [sid, tokenHash, expires] = this.params;
              const session = sessions.get(sid);
              if (!session || session.token_hash !== tokenHash || !(session.expires_at > expires)) return null;
              const user = users.get(session.user_id);
              return user ? { ...user, session_id: sid } : null;
            }
            if (sql.includes("SELECT id FROM trips WHERE user_id=? AND client_id=?")) {
              const [userId, clientId] = this.params;
              const trip = [...trips.values()].find(item => item.user_id === userId && item.client_id === clientId);
              return trip ? { id: trip.id } : null;
            }
            return null;
          },
          async all() {
            if (sql.includes("FROM trips WHERE user_id=? ORDER BY")) {
              assert.match(sql, /ORDER BY start_date,created_at DESC LIMIT 100/, "My Trips account list must be hard bounded");
              const [userId] = this.params;
              const results = [...trips.values()].filter(item => item.user_id === userId)
                .sort((a, b) => (a.start || "").localeCompare(b.start || ""))
                .map(({ id, client_id, origin, destination, start, end, notes, created_at, updated_at }) =>
                  ({ id, client_id, origin, destination, start, end, notes, created_at, updated_at }));
              return { results };
            }
            return { results: [] };
          },
          async run() {
            if (sql.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE (SELECT COUNT(*) FROM auth_attempts")) {
              if (failTripRateLimit) throw new Error("D1 daily row read limit exceeded");
              const [, rateKey, lookupKey] = this.params;
              const count = rateClaims.get(lookupKey) || 0;
              if (count >= 60) return { meta: { changes: 0 } };
              rateClaims.set(lookupKey, count + 1);
              return { meta: { changes: 1 } };
            }
            if (sql.includes("INSERT INTO trips(")) {
              const [id, user_id, client_id, origin, destination, start, end, notes] = this.params;
              if (client_id && [...trips.values()].some(item => item.user_id === user_id && item.client_id === client_id)) {
                throw new Error("unique user/client id");
              }
              trips.set(id, { id, user_id, client_id, origin, destination, start, end, notes, created_at: "2026-12-24T00:00:00Z", updated_at: "2026-12-24T00:00:00Z" });
              return { meta: { changes: 1 } };
            }
            if (sql.includes("UPDATE trips SET") && sql.includes("WHERE id=? AND user_id=?")) {
              const [origin, destination, start, end, notes, id, user_id] = this.params;
              const trip = trips.get(id);
              if (!trip || trip.user_id !== user_id) return { meta: { changes: 0 } };
              Object.assign(trip, { origin, destination, start, end, notes, updated_at: "2026-12-25T00:00:00Z" });
              return { meta: { changes: 1 } };
            }
            if (sql.includes("DELETE FROM trips WHERE id=? AND user_id=?")) {
              const [id, user_id] = this.params;
              const trip = trips.get(id);
              if (!trip || trip.user_id !== user_id) return { meta: { changes: 0 } };
              trips.delete(id);
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          }
        };
        return statement;
      }
    }
  };
  return { env, users, sessions, trips, rateClaims };
}

async function cookieFor(sessions, userId, sid) {
  const token = sid + "." + await signature(sid);
  sessions.set(sid, { user_id: userId, token_hash: await digest(token), expires_at: "2999-01-01T00:00:00.000Z" });
  return "__Host-fsg_session=" + encodeURIComponent(token);
}
function request(path, method = "GET", body, cookie) {
  const headers = { Origin: ORIGIN, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  return new Request(ORIGIN + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const readJson = response => response.json();

test("My Trips API requires a signed-in account for all trip data", async () => {
  const { env } = makeEnv();
  const response = await worker.fetch(request("/api/trips"), env);
  assert.equal(response.status, 401);
  const create = await worker.fetch(request("/api/trips", "POST", { destination: "Kyoto" }), env);
  assert.equal(create.status, 401);
});

test("My Trips CRUD is isolated by account ownership", async () => {
  const { env, sessions, trips } = makeEnv();
  const cookieA = await cookieFor(sessions, "user-a", "session-a");
  const cookieB = await cookieFor(sessions, "user-b", "session-b");

  const created = await worker.fetch(request("/api/trips", "POST", {
    clientId: "local-trip-001", origin: "Mexico City", destination: "Kyoto",
    start: "2027-02-01", end: "2027-02-08", notes: "Spring trip"
  }, cookieA), env);
  assert.equal(created.status, 201);
  const createdBody = await readJson(created);
  assert.ok(createdBody.id);
  assert.equal(trips.size, 1);

  const ownList = await worker.fetch(request("/api/trips", "GET", undefined, cookieA), env);
  assert.equal((await readJson(ownList)).trips.length, 1);
  const otherList = await worker.fetch(request("/api/trips", "GET", undefined, cookieB), env);
  assert.deepEqual((await readJson(otherList)).trips, []);

  const forbiddenUpdate = await worker.fetch(request("/api/trips/" + createdBody.id, "PUT", {
    origin: "Changed", destination: "Hijacked", start: "", end: "", notes: ""
  }, cookieB), env);
  assert.equal((await readJson(forbiddenUpdate)).changed, false);
  const forbiddenDelete = await worker.fetch(request("/api/trips/" + createdBody.id, "DELETE", undefined, cookieB), env);
  assert.equal((await readJson(forbiddenDelete)).changed, false);
  assert.equal(trips.size, 1);
  assert.equal(trips.get(createdBody.id).destination, "Kyoto");

  const updated = await worker.fetch(request("/api/trips/" + createdBody.id, "PUT", {
    origin: "Mexico City", destination: "Osaka", start: "2027-02-02", end: "2027-02-09", notes: "Updated plan"
  }, cookieA), env);
  assert.equal((await readJson(updated)).changed, true);
  const afterUpdate = await worker.fetch(request("/api/trips", "GET", undefined, cookieA), env);
  assert.equal((await readJson(afterUpdate)).trips[0].destination, "Osaka");

  const removed = await worker.fetch(request("/api/trips/" + createdBody.id, "DELETE", undefined, cookieA), env);
  assert.equal((await readJson(removed)).changed, true);
  const afterDelete = await worker.fetch(request("/api/trips", "GET", undefined, cookieA), env);
  assert.deepEqual((await readJson(afterDelete)).trips, []);
});

test("My Trips sync client ID makes repeated uploads idempotent for one account", async () => {
  const { env, sessions, trips } = makeEnv();
  const cookieA = await cookieFor(sessions, "user-a", "session-a");
  const payload = { clientId: "device-trip-abc", origin: "CDMX", destination: "Tokyo", start: "2027-04-01", end: "2027-04-10", notes: "Saved locally" };

  const first = await worker.fetch(request("/api/trips", "POST", payload, cookieA), env);
  assert.equal(first.status, 201);
  const firstBody = await readJson(first);
  const second = await worker.fetch(request("/api/trips", "POST", { ...payload, destination: "Kyoto" }, cookieA), env);
  assert.equal(second.status, 200);
  const secondBody = await readJson(second);
  assert.equal(secondBody.id, firstBody.id);
  assert.equal(secondBody.updated, true);
  assert.equal(trips.size, 1);
  assert.equal(trips.get(firstBody.id).destination, "Kyoto");

  const cookieB = await cookieFor(sessions, "user-b", "session-b");
  const otherAccount = await worker.fetch(request("/api/trips", "POST", payload, cookieB), env);
  assert.equal(otherAccount.status, 201);
  assert.notEqual((await readJson(otherAccount)).id, firstBody.id);
  assert.equal(trips.size, 2, "The same client ID in another account must remain isolated");
});

test("My Trips rejects invalid dates, reversed dates, invalid client IDs and oversized notes", async () => {
  const { env, sessions } = makeEnv();
  const cookie = await cookieFor(sessions, "user-a", "session-a");
  const invalidPayloads = [
    { destination: "Kyoto", start: "2027-02-30", end: "" },
    { destination: "Kyoto", start: "2027-02-10", end: "2027-02-09" },
    { destination: "Kyoto", start: "", end: "", clientId: "x".repeat(81) },
    { destination: "Kyoto", start: "", end: "", notes: "x".repeat(1501) },
    { destination: "   ", start: "", end: "" }
  ];
  for (const payload of invalidPayloads) {
    const response = await worker.fetch(request("/api/trips", "POST", payload, cookie), env);
    assert.equal(response.status, 400);
    assert.equal((await readJson(response)).ok, false);
  }
});


test("My Trips write rate limit is account-scoped and capped at 60 writes per minute", async () => {
  const { env, sessions, trips, rateClaims } = makeEnv();
  const cookieA = await cookieFor(sessions, "user-a", "session-a");
  const payload = { clientId: "rate-limit-trip", origin: "CDMX", destination: "Tokyo", start: "", end: "", notes: "" };

  for (let index = 0; index < 60; index++) {
    const response = await worker.fetch(request("/api/trips", "POST", payload, cookieA), env);
    assert.ok([200, 201].includes(response.status), `write ${index + 1} should be admitted`);
  }
  const limited = await worker.fetch(request("/api/trips", "POST", payload, cookieA), env);
  assert.equal(limited.status, 429);
  assert.equal(trips.size, 1, "idempotent sync must not create duplicate rows");
  assert.equal([...rateClaims.values()][0], 60);

  const cookieB = await cookieFor(sessions, "user-b", "session-b");
  const otherAccount = await worker.fetch(request("/api/trips", "POST", payload, cookieB), env);
  assert.equal(otherAccount.status, 201, "one account's limit must not block another account");
});

test("My Trips write rate limit fails closed when D1 quota prevents the claim", async () => {
  const { env, sessions, trips } = makeEnv({ failTripRateLimit: true });
  const cookie = await cookieFor(sessions, "user-a", "session-a");
  const response = await worker.fetch(request("/api/trips", "POST", {
    clientId: "quota-blocked-trip", destination: "Kyoto", start: "", end: "", notes: ""
  }, cookie), env);
  assert.equal(response.status, 503);
  const payload = await readJson(response);
  assert.equal(payload.status, "TRIP_WRITE_RATE_LIMIT_UNAVAILABLE");
  assert.equal(trips.size, 0, "quota failure must not mutate trips");
});
