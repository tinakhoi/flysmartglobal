import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = process.env.STAGING_API_URL || "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";
const origin = "https://flysmartglobal.pages.dev";

async function request(path, options = {}) {
  const response = await fetch(new URL(path, base), {
    ...options,
    headers: {
      Origin: origin,
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    },
    redirect: "manual"
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

async function createAccount(label) {
  const email = `a6-trips-${label}-${randomUUID()}@example.com`;
  const password = `A6-${randomUUID()}-StrongPass!`;
  const result = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  assert.equal(result.response.status, 200, `Registration failed: ${JSON.stringify(result.data)}`);
  assert.equal(result.data.user.email, email);
  const cookie = (result.response.headers.get("set-cookie") || "").split(";")[0];
  assert.match(cookie, /^__Host-fsg_session=/);
  return { email, cookie };
}

const health = await request("/api/health");
assert.equal(health.response.status, 200);
assert.equal(health.data.ok, true);
assert.equal(health.data.environment, "staging");

const accountA = await createAccount("owner");
const accountB = await createAccount("other");

const unauthenticated = await request("/api/trips");
assert.equal(unauthenticated.response.status, 401, "Trip data must require authentication");

const payload = {
  clientId: randomUUID(),
  origin: "Mexico City",
  destination: "Kyoto",
  start: "2027-04-01",
  end: "2027-04-10",
  notes: "A6 staging integration trip"
};
const created = await request("/api/trips", {
  method: "POST", headers: { Cookie: accountA.cookie }, body: JSON.stringify(payload)
});
assert.equal(created.response.status, 201, JSON.stringify(created.data));
assert.ok(created.data.id);

const repeated = await request("/api/trips", {
  method: "POST", headers: { Cookie: accountA.cookie }, body: JSON.stringify({ ...payload, destination: "Osaka" })
});
assert.equal(repeated.response.status, 200, JSON.stringify(repeated.data));
assert.equal(repeated.data.id, created.data.id, "Repeated sync must reuse the same account trip");
assert.equal(repeated.data.updated, true);

const ownerList = await request("/api/trips", { headers: { Cookie: accountA.cookie } });
assert.equal(ownerList.response.status, 200);
assert.equal(ownerList.data.trips.length, 1);
assert.equal(ownerList.data.trips[0].destination, "Osaka");

const otherList = await request("/api/trips", { headers: { Cookie: accountB.cookie } });
assert.equal(otherList.response.status, 200);
assert.deepEqual(otherList.data.trips, [], "Another account must not see this trip");

const forbiddenUpdate = await request("/api/trips/" + encodeURIComponent(created.data.id), {
  method: "PUT", headers: { Cookie: accountB.cookie },
  body: JSON.stringify({ ...payload, destination: "Unauthorized edit" })
});
assert.equal(forbiddenUpdate.response.status, 200);
assert.equal(forbiddenUpdate.data.changed, false);

const forbiddenDelete = await request("/api/trips/" + encodeURIComponent(created.data.id), {
  method: "DELETE", headers: { Cookie: accountB.cookie }
});
assert.equal(forbiddenDelete.response.status, 200);
assert.equal(forbiddenDelete.data.changed, false);

const stillOwned = await request("/api/trips", { headers: { Cookie: accountA.cookie } });
assert.equal(stillOwned.data.trips.length, 1);
assert.equal(stillOwned.data.trips[0].destination, "Osaka");

const deleted = await request("/api/trips/" + encodeURIComponent(created.data.id), {
  method: "DELETE", headers: { Cookie: accountA.cookie }
});
assert.equal(deleted.response.status, 200);
assert.equal(deleted.data.changed, true);

const empty = await request("/api/trips", { headers: { Cookie: accountA.cookie } });
assert.deepEqual(empty.data.trips, []);

console.log("A6 staging API integration passed: authenticated trip CRUD, per-account isolation, client-ID idempotency and unauthorized update/delete protection.");
