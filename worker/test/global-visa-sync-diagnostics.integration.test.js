import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "visa-sync-diagnostics-integration-secret-over-32";
const ORIGIN = "https://flysmartglobal.pages.dev";

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function signature(value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)))))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

async function makeState(role = "admin") {
  const sessions = new Map();
  const queries = [];
  const sid = "diagnostics-session";
  const token = sid + "." + await signature(sid);
  sessions.set(sid, {
    id: sid,
    token_hash: await digest(token),
    expires_at: "2999-01-01T00:00:00.000Z",
    user: { id: "diagnostics-user", email: "admin@example.com", role, status: "active" }
  });
  const DB = {
    prepare(sql) {
      const statement = {
        sql, values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM sessions s JOIN users u")) {
            const session = sessions.get(this.values[0]);
            if (!session || session.token_hash !== this.values[1] || !(session.expires_at > this.values[2])) return null;
            return { ...session.user, session_id: session.id };
          }
          if (this.sql.includes("SUM(CASE WHEN resolved_at IS NULL")) return { total: 4, open: 2 };
          if (this.sql.includes("FROM visa_reference_sync_failures WHERE")) return { total: 1 };
          return null;
        },
        async run() {
          queries.push({ sql: this.sql, values: this.values });
          return { meta: { changes: 1 } };
        },
        async all() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM visa_reference_sync_failures WHERE")) {
            return { results: [{
              id: "failure-1", country_code: "MX", source_url: "https://travelrequirements.info/mx",
              http_status: 503, error_code: "HTTP_503", attempts: 3,
              first_seen_at: "2026-12-30T00:00:00.000Z", last_seen_at: "2026-12-30T00:05:00.000Z",
              resolved_at: null
            }] };
          }
          return { results: [] };
        }
      };
      return statement;
    }
  };
  return {
    env: { SITE_ORIGIN: ORIGIN, SESSION_SECRET: SECRET, DB },
    cookie: "__Host-fsg_session=" + encodeURIComponent(token),
    queries
  };
}

function request(cookie, query = "") {
  const headers = { Origin: ORIGIN, Accept: "application/json" };
  if (cookie) headers.Cookie = cookie;
  return new Request(ORIGIN + "/api/admin/legal/source-sync-failures" + query, { headers });
}

function runSyncRequest(cookie) {
  const headers = { Origin: ORIGIN, Accept: "application/json", "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return new Request(ORIGIN + "/api/admin/legal/source-sync/run", { method: "POST", headers, body: "{}" });
}

test("visa source-sync diagnostics require an authenticated administrator and return filtered failure history", async () => {
  const anonymous = await makeState();
  const anonymousResponse = await worker.fetch(request(null), anonymous.env);
  assert.equal(anonymousResponse.status, 401);
  assert.equal((await anonymousResponse.json()).error, "Authentication required.");
  assert.equal(anonymous.queries.some(query => query.sql.includes("visa_reference_sync_failures")), false,
    "anonymous requests must not query diagnostic failure records");

  const ordinaryUser = await makeState("user");
  const userResponse = await worker.fetch(request(ordinaryUser.cookie), ordinaryUser.env);
  assert.equal(userResponse.status, 403);
  assert.equal((await userResponse.json()).error, "Administrator access required.");
  assert.equal(ordinaryUser.queries.some(query => query.sql.includes("visa_reference_sync_failures")), false,
    "non-admin users must not query diagnostic failure records");

  const administrator = await makeState("super_admin");
  const adminResponse = await worker.fetch(request(administrator.cookie, "?status=open&countryCode=mx&page=2&pageSize=10"), administrator.env);
  assert.equal(adminResponse.status, 200);
  const payload = await adminResponse.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.summary.recorded, 4);
  assert.equal(payload.summary.open, 2);
  assert.equal(payload.total, 1);
  assert.equal(payload.page, 2);
  assert.equal(payload.pageSize, 10);
  assert.equal(payload.failures[0].country_code, "MX");
  assert.equal(payload.failures[0].http_status, 503);
  const rowsQuery = administrator.queries.find(query => query.sql.includes("ORDER BY CASE WHEN resolved_at"));
  assert.ok(rowsQuery, "administrator request must read paginated failure rows");
  assert.match(rowsQuery.sql, /resolved_at IS NULL/);
  assert.match(rowsQuery.sql, /country_code=\?/);
  assert.deepEqual(rowsQuery.values, ["travelrequirements-primary-sources", "MX", 10, 10]);
});

test("visa source-sync diagnostics reject invalid filters before reading failure history", async () => {
  const administrator = await makeState("admin");
  const response = await worker.fetch(request(administrator.cookie, "?status=everything"), administrator.env);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "Choose open, resolved or all sync failures.");
  assert.equal(administrator.queries.some(query => query.sql.includes("visa_reference_sync_failures")), false);
});


test("manual global visa sync trigger is restricted to an authenticated Super Admin", async () => {
  const anonymous = await makeState();
  const anonymousResponse = await worker.fetch(runSyncRequest(null), anonymous.env);
  assert.equal(anonymousResponse.status, 401);
  assert.equal((await anonymousResponse.json()).error, "Authentication required.");
  assert.equal(anonymous.queries.length, 0, "anonymous requests must not query visa sync data");

  const administrator = await makeState("admin");
  const adminResponse = await worker.fetch(runSyncRequest(administrator.cookie), administrator.env);
  assert.equal(adminResponse.status, 403);
  assert.equal((await adminResponse.json()).error, "Super Admin access required.");
  assert.equal(administrator.queries.length, 1, "ordinary admins must be denied immediately after session validation");
});


test("manual global visa sync returns an explicit skipped 503 when D1 daily row-read quota is exhausted", async () => {
  const state = await makeState("super_admin");
  const originalPrepare = state.env.DB.prepare.bind(state.env.DB);
  state.env.DB.prepare = sql => {
    if (sql.includes("FROM visa_reference_sync_state")) {
      return { bind() { return this; }, async first() {
        throw new Error("Your account has exceeded D1's free tier daily row read limit. [code: 7500]");
      } };
    }
    return originalPrepare(sql);
  };
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async url => {
    fetches++;
    assert.equal(String(url), "https://travelrequirements.info/data/index.json");
    return new Response(JSON.stringify({ destinations: Array.from({ length: 120 }, (_, index) => ({
      iso2: "C" + String(index % 10),
      name: "Country " + index,
      url: "https://travelrequirements.info/data/destinations/" + index + ".json"
    })) }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await worker.fetch(runSyncRequest(state.cookie), state.env);
    const payload = await response.json();
    assert.equal(response.status, 503);
    assert.equal(payload.ok, false);
    assert.equal(payload.skipped, true);
    assert.equal(payload.code, "D1_DAILY_ROW_READ_LIMIT");
    assert.match(payload.error, /quota resets/i);
    assert.equal(fetches, 1, "quota failure must stop before country-record or portal fetches");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("manual global visa sync atomically enforces a ten-minute per-Super-Admin cooldown", async () => {
  const state = await makeState("super_admin");
  const originalPrepare = state.env.DB.prepare.bind(state.env.DB);
  state.env.DB.prepare = sql => {
    if (sql.includes("INSERT INTO auth_attempts") && sql.includes("-10 minutes")) {
      return { bind() { return this; }, async run() { return { meta: { changes: 0 } }; } };
    }
    return originalPrepare(sql);
  };
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async () => { fetches++; return new Response("{}", { status: 200 }); };
  try {
    const response = await worker.fetch(runSyncRequest(state.cookie), state.env);
    const payload = await response.json();
    assert.equal(response.status, 429);
    assert.equal(payload.code, "SOURCE_SYNC_COOLDOWN");
    assert.match(payload.error, /ten minutes/i);
    assert.equal(fetches, 0, "cooldown must prevent provider work");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("manual global visa sync fails closed when the cooldown D1 gate is unavailable", async () => {
  const state = await makeState("super_admin");
  const originalPrepare = state.env.DB.prepare.bind(state.env.DB);
  state.env.DB.prepare = sql => {
    if (sql.includes("INSERT INTO auth_attempts")) {
      return { bind() { return this; }, async run() {
        throw new Error("D1 daily row read limit exceeded [code: 7500]");
      } };
    }
    return originalPrepare(sql);
  };
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async () => { fetches++; return new Response("{}", { status: 200 }); };
  try {
    const response = await worker.fetch(runSyncRequest(state.cookie), state.env);
    const payload = await response.json();
    assert.equal(response.status, 503);
    assert.equal(payload.code, "D1_DAILY_ROW_READ_LIMIT");
    assert.equal(payload.skipped, true);
    assert.equal(fetches, 0, "no source fetch may start when the atomic cooldown cannot be claimed");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
