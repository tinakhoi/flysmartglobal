import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "admin-authz-integration-test-secret-over-32";
const ORIGIN = "https://flysmartglobal.pages.dev";
const NOTIFICATION_ID = "123e4567-e89b-42d3-a456-426614174000";

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function signature(value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fixture() {
  const users = new Map([
    ["user-1", { id: "user-1", email: "user@example.test", role: "user", status: "active" }],
    ["admin-1", { id: "admin-1", email: "admin@example.test", role: "admin", status: "active" }],
    ["super-1", { id: "super-1", email: "super@example.test", role: "super_admin", status: "active" }]
  ]);
  const sessions = new Map(), calls = [];
  const env = {
    SITE_ORIGIN: ORIGIN,
    SESSION_SECRET: SECRET,
    DB: {
      prepare(sql) {
        const call = { sql, params: [] }; calls.push(call);
        return {
          bind(...params) { call.params = params; return this; },
          async first() {
            if (sql.includes("FROM sessions s JOIN users u")) {
              const [sid, tokenHash, expires] = call.params;
              const session = sessions.get(sid);
              if (!session || session.token_hash !== tokenHash || !(session.expires_at > expires)) return null;
              const user = users.get(session.user_id);
              return user ? { ...user, session_id: sid } : null;
            }
            return null;
          },
          async all() {
            if (sql.includes("FROM audit_logs a LEFT JOIN admin_notification_reads")) {
              return { results: [{ id: NOTIFICATION_ID, action: "admin.login", target_type: "user", target_id: "admin-1", created_at: "2027-01-01T00:00:00Z", is_read: 0 }] };
            }
            return { results: [] };
          },
          async run() { return { meta: { changes: 1 } }; }
        };
      }
    }
  };
  return { env, users, sessions, calls };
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

test("admin notifications deny anonymous and regular accounts before reading D1", async () => {
  const anonymous = fixture();
  const noSession = await worker.fetch(request("/api/admin/notifications"), anonymous.env);
  assert.equal(noSession.status, 401);
  assert.equal(anonymous.calls.length, 0);

  const regular = fixture(), cookie = await cookieFor(regular.sessions, "user-1", "session-user");
  const denied = await worker.fetch(request("/api/admin/notifications", "GET", undefined, cookie), regular.env);
  assert.equal(denied.status, 403);
  assert.equal(regular.calls.filter(x => x.sql.includes("FROM audit_logs a LEFT JOIN")).length, 0);
});

test("admin and super admin read only their own notification read-state projection", async () => {
  for (const [userId, sid] of [["admin-1", "session-admin"], ["super-1", "session-super"]]) {
    const state = fixture(), cookie = await cookieFor(state.sessions, userId, sid);
    const response = await worker.fetch(request("/api/admin/notifications", "GET", undefined, cookie), state.env);
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.notifications.length, 1);
    const query = state.calls.find(x => x.sql.includes("FROM audit_logs a LEFT JOIN admin_notification_reads"));
    assert.ok(query);
    assert.deepEqual(query.params, [userId]);
    assert.match(query.sql, /r\.user_id=\?/);
    assert.match(query.sql, /LIMIT 40/);
  }
});

test("notification read mutation rejects regular users and records per-admin ownership", async () => {
  const regular = fixture(), userCookie = await cookieFor(regular.sessions, "user-1", "session-user");
  const denied = await worker.fetch(request("/api/admin/notifications/" + NOTIFICATION_ID + "/read", "POST", {}, userCookie), regular.env);
  assert.equal(denied.status, 403);
  assert.equal(regular.calls.some(x => x.sql.includes("INSERT OR IGNORE INTO admin_notification_reads")), false);

  const admin = fixture(), adminCookie = await cookieFor(admin.sessions, "admin-1", "session-admin");
  const accepted = await worker.fetch(request("/api/admin/notifications/" + NOTIFICATION_ID + "/read", "POST", {}, adminCookie), admin.env);
  assert.equal(accepted.status, 200);
  const mutation = admin.calls.find(x => x.sql.includes("INSERT OR IGNORE INTO admin_notification_reads"));
  assert.ok(mutation);
  assert.deepEqual(mutation.params, ["admin-1", NOTIFICATION_ID]);
});

test("only Super Admin may persist global dashboard settings", async () => {
  const admin = fixture(), adminCookie = await cookieFor(admin.sessions, "admin-1", "session-admin");
  const denied = await worker.fetch(request("/api/admin/settings", "PUT", { key: "theme", value: "dark" }, adminCookie), admin.env);
  assert.equal(denied.status, 403);
  assert.equal(admin.calls.some(x => x.sql.includes("INSERT INTO admin_system_settings")), false);

  const superAdmin = fixture(), superCookie = await cookieFor(superAdmin.sessions, "super-1", "session-super");
  const accepted = await worker.fetch(request("/api/admin/settings", "PUT", { key: "theme", value: "dark" }, superCookie), superAdmin.env);
  assert.equal(accepted.status, 200);
  const write = superAdmin.calls.find(x => x.sql.includes("INSERT INTO admin_system_settings"));
  assert.ok(write);
  assert.deepEqual(write.params.slice(0, 3), ["theme", "dark", "super-1"]);
  assert.ok(superAdmin.calls.some(x => x.sql.includes("INSERT INTO audit_logs")));
});
