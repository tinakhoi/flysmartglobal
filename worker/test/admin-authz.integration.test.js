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

function fixture({ failRateLimit = false } = {}) {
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
            if (sql.includes("SELECT id,role FROM users WHERE id=?")) {
              const target = users.get(call.params[0]);
              return target ? { id: target.id, role: target.role } : null;
            }
            if (sql.includes("SELECT COUNT(*) AS total FROM users")) return { total: users.size };
            if (sql.includes("SELECT COUNT(*) n FROM users")) return { n: 3 };
            if (sql.includes("SELECT COUNT(*) n FROM trips")) return { n: 4 };
            if (sql.includes("SELECT COUNT(*) n FROM affiliate_events")) return { n: 2 };
            if (sql.includes("SELECT COUNT(*) n FROM affiliate_clicks")) return { n: 5 };
            return null;
          },
          async all() {
            if (sql.includes("SELECT id,email,role,status,created_at FROM users")) {
              return { results: [...users.values()].map(user => ({ ...user, created_at: "2026-12-01T00:00:00Z" })) };
            }
            if (sql.includes("FROM audit_logs a LEFT JOIN admin_notification_reads")) {
              return { results: [{ id: NOTIFICATION_ID, action: "admin.login", target_type: "user", target_id: "admin-1", created_at: "2027-01-01T00:00:00Z", is_read: 0 }] };
            }
            if (sql.includes("GROUP BY currency")) return { results: [{ currency: "USD", amount_minor: 1200, events: 2 }] };
            if (sql.includes("GROUP BY provider,category")) return { results: [{ provider: "partner-a", category: "flights", clicks: 5 }] };
            if (sql.includes("FROM affiliate_payouts")) return { results: [] };
            if (sql.includes("FROM affiliate_finance_snapshots")) return { results: [{ currency: "USD", balance_minor: 1200, next_payout_minor: 500, synced_at: "2027-01-01T00:00:00Z" }] };
            return { results: [] };
          },
          async run() {
            if (sql.startsWith("INSERT INTO auth_attempts")) {
              if (failRateLimit) throw new Error("D1 unavailable");
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("UPDATE users SET role=")) {
              const [role, id] = call.params, target = users.get(id);
              if (!target || target.role === "super_admin") return { meta: { changes: 0 } };
              target.role = role;
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("UPDATE users SET status=")) {
              const [status, id] = call.params, target = users.get(id);
              if (!target || target.role === "super_admin") return { meta: { changes: 0 } };
              target.status = status;
              return { meta: { changes: 1 } };
            }
            if (sql.startsWith("DELETE FROM sessions WHERE user_id=?")) {
              const userId = call.params[0];
              for (const [sid, session] of sessions) if (session.user_id === userId) sessions.delete(sid);
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 1 } };
          }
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


test("admin overview returns bounded D1-backed metrics and parameterizes date filters", async () => {
  const regular = fixture(), userCookie = await cookieFor(regular.sessions, "user-1", "session-user");
  const denied = await worker.fetch(request("/api/admin/overview?from=2026-12-01&to=2026-12-31", "GET", undefined, userCookie), regular.env);
  assert.equal(denied.status, 403);
  assert.equal(regular.calls.some(x => x.sql.includes("COUNT(*) n FROM users")), false);

  const admin = fixture(), adminCookie = await cookieFor(admin.sessions, "admin-1", "session-admin");
  const response = await worker.fetch(request("/api/admin/overview?from=2026-12-01&to=2026-12-31", "GET", undefined, adminCookie), admin.env);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.users, 3);
  assert.equal(payload.trips, 4);
  assert.equal(payload.affiliateEvents, 2);
  assert.equal(payload.affiliateClicks, 5);
  assert.equal(payload.confirmedCommissions[0].currency, "USD");
  assert.equal(payload.clicksByProvider[0].provider, "partner-a");
  assert.equal(payload.affiliateFinanceSnapshots[0].balance_minor, 1200);
  const usersCount = admin.calls.find(x => x.sql.includes("COUNT(*) n FROM users"));
  assert.deepEqual(usersCount.params, ["2026-12-01", "2026-12-31"]);
  assert.match(usersCount.sql, /date\(created_at\)>=date\(\?\)/);
  assert.match(usersCount.sql, /date\(created_at\)<=date\(\?\)/);
});

test("admin overview rejects malformed date filters before issuing aggregate queries", async () => {
  const admin = fixture(), cookie = await cookieFor(admin.sessions, "admin-1", "session-admin");
  const response = await worker.fetch(request("/api/admin/overview?from=2026-02-31", "GET", undefined, cookie), admin.env);
  assert.equal(response.status, 400);
  assert.equal(admin.calls.some(x => x.sql.includes("COUNT(*) n FROM users")), false);
});


test("admin user directory denies anonymous and regular accounts before reading user records", async () => {
  const anonymous = fixture();
  const noSession = await worker.fetch(request("/api/admin/users"), anonymous.env);
  assert.equal(noSession.status, 401);
  assert.equal(anonymous.calls.some(call => call.sql.includes("SELECT id,email,role,status,created_at FROM users")), false);

  const regular = fixture(), userCookie = await cookieFor(regular.sessions, "user-1", "directory-user");
  const denied = await worker.fetch(request("/api/admin/users", "GET", undefined, userCookie), regular.env);
  assert.equal(denied.status, 403);
  assert.equal(regular.calls.some(call => call.sql.includes("SELECT COUNT(*) AS total FROM users")), false);
});

test("admin user directory applies allowlisted filters, sort and bounded pagination", async () => {
  const state = fixture(), cookie = await cookieFor(state.sessions, "admin-1", "directory-admin");
  const response = await worker.fetch(request("/api/admin/users?q=admin&role=admin&status=active&page=2&pageSize=50&sort=email&direction=asc", "GET", undefined, cookie), state.env);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.total, 3);
  assert.equal(payload.page, 2);
  assert.equal(payload.pageSize, 50);
  assert.equal(payload.sort, "email");
  assert.equal(payload.direction, "asc");
  const count = state.calls.find(call => call.sql.includes("SELECT COUNT(*) AS total FROM users"));
  const rows = state.calls.find(call => call.sql.includes("SELECT id,email,role,status,created_at FROM users"));
  assert.ok(count && rows);
  assert.deepEqual(count.params, ["%admin%", "%admin%", "admin", "active"]);
  assert.deepEqual(rows.params, ["%admin%", "%admin%", "admin", "active", 50, 50]);
  assert.match(rows.sql, /ORDER BY email ASC LIMIT \? OFFSET \?/);
});

test("only Super Admin can change another user's role and all sensitive changes are audited", async () => {
  const admin = fixture(), adminCookie = await cookieFor(admin.sessions, "admin-1", "role-admin");
  const denied = await worker.fetch(request("/api/admin/users/role", "POST", { userId: "user-1", role: "admin" }, adminCookie), admin.env);
  assert.equal(denied.status, 403);
  assert.equal(admin.calls.some(call => call.sql.includes("SELECT id,role FROM users WHERE id=?")), false);

  const superAdmin = fixture(), superCookie = await cookieFor(superAdmin.sessions, "super-1", "role-super");
  const selfChange = await worker.fetch(request("/api/admin/users/role", "POST", { userId: "super-1", role: "user" }, superCookie), superAdmin.env);
  assert.equal(selfChange.status, 400);
  const privilegeEscalation = await worker.fetch(request("/api/admin/users/role", "POST", { userId: "user-1", role: "super_admin" }, superCookie), superAdmin.env);
  assert.equal(privilegeEscalation.status, 400);
  const protectedTarget = fixture();
  protectedTarget.users.set("super-2", { id: "super-2", email: "protected@example.test", role: "super_admin", status: "active" });
  const protectedCookie = await cookieFor(protectedTarget.sessions, "super-1", "role-super-protected");
  const protectedRole = await worker.fetch(request("/api/admin/users/role", "POST", { userId: "super-2", role: "admin" }, protectedCookie), protectedTarget.env);
  assert.equal(protectedRole.status, 400);
  assert.equal(protectedTarget.calls.some(call => call.sql.startsWith("UPDATE users SET role=")), false);
  assert.equal(superAdmin.calls.some(call => call.sql.startsWith("UPDATE users SET role=")), false);

  const accepted = await worker.fetch(request("/api/admin/users/role", "POST", { userId: "user-1", role: "admin" }, superCookie), superAdmin.env);
  assert.equal(accepted.status, 200);
  assert.equal(superAdmin.users.get("user-1").role, "admin");
  const audit = superAdmin.calls.find(call => call.sql.includes("INSERT INTO audit_logs") && call.params.includes("user.role.change"));
  assert.ok(audit);
  assert.equal(audit.params[1], "super-1");
});

test("only Super Admin can suspend accounts and suspension revokes the target's sessions", async () => {
  const admin = fixture(), adminCookie = await cookieFor(admin.sessions, "admin-1", "status-admin");
  const denied = await worker.fetch(request("/api/admin/users/status", "POST", { userId: "user-1", status: "suspended" }, adminCookie), admin.env);
  assert.equal(denied.status, 403);
  assert.equal(admin.calls.some(call => call.sql.includes("UPDATE users SET status=")), false);

  const superAdmin = fixture(), superCookie = await cookieFor(superAdmin.sessions, "super-1", "status-super");
  await cookieFor(superAdmin.sessions, "user-1", "target-session");
  const selfChange = await worker.fetch(request("/api/admin/users/status", "POST", { userId: "super-1", status: "suspended" }, superCookie), superAdmin.env);
  assert.equal(selfChange.status, 400);
  const protectedTarget = fixture();
  protectedTarget.users.set("super-2", { id: "super-2", email: "protected@example.test", role: "super_admin", status: "active" });
  const protectedCookie = await cookieFor(protectedTarget.sessions, "super-1", "status-super-protected");
  const protectedStatus = await worker.fetch(request("/api/admin/users/status", "POST", { userId: "super-2", status: "suspended" }, protectedCookie), protectedTarget.env);
  assert.equal(protectedStatus.status, 400);
  assert.equal(protectedTarget.calls.some(call => call.sql.startsWith("UPDATE users SET status=")), false);

  const accepted = await worker.fetch(request("/api/admin/users/status", "POST", { userId: "user-1", status: "suspended" }, superCookie), superAdmin.env);
  assert.equal(accepted.status, 200);
  assert.equal(superAdmin.users.get("user-1").status, "suspended");
  assert.equal(superAdmin.sessions.has("target-session"), false);
  assert.ok(superAdmin.calls.some(call => call.sql === "DELETE FROM sessions WHERE user_id=?"));
  const audit = superAdmin.calls.find(call => call.sql.includes("INSERT INTO audit_logs") && call.params.includes("user.status.change"));
  assert.ok(audit);
  assert.equal(audit.params[1], "super-1");
});


test("Super Admin role and status mutations use separate 10-per-minute fail-closed rate limits", async () => {
  for (const [path, body, scope] of [
    ["/api/admin/users/role", { userId: "user-1", role: "admin" }, "user-role"],
    ["/api/admin/users/status", { userId: "user-1", status: "suspended" }, "user-status"]
  ]) {
    const state = fixture(), cookie = await cookieFor(state.sessions, "super-1", "limited-" + scope);
    const response = await worker.fetch(request(path, "POST", body, cookie), state.env);
    assert.equal(response.status, 200);
    const claim = state.calls.find(call => call.sql.startsWith("INSERT INTO auth_attempts"));
    const lookup = state.calls.find(call => call.sql.includes("SELECT id,role FROM users WHERE id=?"));
    const mutation = state.calls.find(call => call.sql.startsWith(path.endsWith("/role") ? "UPDATE users SET role=" : "UPDATE users SET status="));
    assert.ok(claim, scope + " must atomically claim a rate-limit slot");
    assert.equal(claim.params[3], 10, scope + " must cap at 10 operations per minute");
    assert.ok(lookup && mutation);
    assert.ok(state.calls.indexOf(claim) < state.calls.indexOf(lookup));
    assert.ok(state.calls.indexOf(claim) < state.calls.indexOf(mutation));
  }
});

test("admin user mutations fail closed before reading or changing accounts when rate-limit storage is unavailable", async () => {
  for (const [path, body] of [
    ["/api/admin/users/role", { userId: "user-1", role: "admin" }],
    ["/api/admin/users/status", { userId: "user-1", status: "suspended" }]
  ]) {
    const state = fixture({ failRateLimit: true }), cookie = await cookieFor(state.sessions, "super-1", "rate-limit-down-" + path.split("/").pop());
    const response = await worker.fetch(request(path, "POST", body, cookie), state.env);
    const payload = await response.json();
    assert.equal(response.status, 503);
    assert.match(payload.error, /rate limiting is temporarily unavailable/i);
    assert.equal(state.calls.some(call => call.sql.includes("SELECT id,role FROM users WHERE id=?")), false);
    assert.equal(state.calls.some(call => call.sql.startsWith("UPDATE users SET role=") || call.sql.startsWith("UPDATE users SET status=")), false);
  }
});


test("admin analytics, audit, directory and notification reads/mutations are per-admin rate limited before protected D1 work", async () => {
  const cases = [
    ["/api/admin/audit-logs", "GET", undefined, "admin-audit-logs-read", 30],
    ["/api/admin/notifications", "GET", undefined, "admin-notifications-read", 30],
    ["/api/admin/notifications/" + NOTIFICATION_ID + "/read", "POST", {}, "admin-notification-read", 30],
    ["/api/admin/settings", "GET", undefined, "admin-settings-read", 30],
    ["/api/admin/metric-details?metric=users", "GET", undefined, "admin-metric-details-read", 30],
    ["/api/admin/reports?groupBy=daily", "GET", undefined, "admin-reports-read", 20],
    ["/api/admin/overview", "GET", undefined, "admin-overview-read", 20],
    ["/api/admin/users", "GET", undefined, "admin-users-read", 30]
  ];
  for (const [path, method, body, scope, limit] of cases) {
    const state = fixture();
    const cookie = await cookieFor(state.sessions, "admin-1", "session-" + scope);
    const response = await worker.fetch(request(path, method, body, cookie), state.env);
    assert.equal(response.status, 200, scope + " should permit an in-limit administrator request");
    const claim = state.calls.find(call => call.sql.startsWith("INSERT INTO auth_attempts"));
    assert.ok(claim, scope + " must claim its own rate-limit bucket");
    assert.equal(claim.params[3], limit, scope + " must use its documented per-minute limit");
  }
});

test("admin analytics, audit, directory and notification operations fail closed before protected D1 work when rate-limit storage is unavailable", async () => {
  const cases = [
    ["/api/admin/audit-logs", "GET", undefined],
    ["/api/admin/notifications", "GET", undefined],
    ["/api/admin/notifications/" + NOTIFICATION_ID + "/read", "POST", {}],
    ["/api/admin/settings", "GET", undefined],
    ["/api/admin/metric-details?metric=users", "GET", undefined],
    ["/api/admin/reports?groupBy=daily", "GET", undefined],
    ["/api/admin/overview", "GET", undefined],
    ["/api/admin/users", "GET", undefined]
  ];
  const protectedQuery = /SELECT COUNT\(\*\)(?:\s+AS\s+total|\s+n)?\s+FROM (?:users|trips|affiliate_events|affiliate_clicks|audit_logs)|FROM audit_logs a|FROM admin_system_settings|FROM trips|FROM affiliate_events|FROM affiliate_clicks|FROM affiliate_payouts|SELECT id,email,role,status,created_at FROM users/i;
  for (const [path, method, body] of cases) {
    const state = fixture({ failRateLimit: true });
    const cookie = await cookieFor(state.sessions, "admin-1", "session-fail-" + path.replace(/[^a-z0-9]/gi, ""));
    const response = await worker.fetch(request(path, method, body, cookie), state.env);
    assert.equal(response.status, 503, path + " must fail closed when the rate-limit claim cannot be stored");
    assert.equal(state.calls.some(call => protectedQuery.test(call.sql)), false, path + " must not read protected records after rate-limit storage failure");
  }
});


test("traveler profile read, write, AI-sharing and delete operations use per-user atomic rate limits", async () => {
  const profile = { passportNationality: "MX", passportType: "ordinary", residenceCountry: "MX", additionalNationalities: [], residenceDocuments: [] };
  const cases = [
    ["/api/traveler/profile", "GET", undefined, "traveler-profile-read", 30],
    ["/api/traveler/profile", "PUT", { profile, consent: true }, "traveler-profile-write", 10],
    ["/api/traveler/profile/ai-sharing", "PATCH", { enabled: false }, "traveler-profile-ai-sharing", 10],
    ["/api/traveler/profile", "DELETE", undefined, "traveler-profile-delete", 10]
  ];
  for (const [path, method, body, scope, limit] of cases) {
    const state = fixture();
    const cookie = await cookieFor(state.sessions, "user-1", "session-" + scope);
    const response = await worker.fetch(request(path, method, body, cookie), state.env);
    assert.equal(response.status, 200, scope + " should allow an in-limit owner request");
    const claim = state.calls.find(call => call.sql.startsWith("INSERT INTO auth_attempts"));
    assert.ok(claim, scope + " must claim a per-user rate-limit bucket");
    assert.equal(claim.params[3], limit, scope + " must use the documented per-minute limit");
  }
});

test("traveler profile operations fail closed before profile data access when user rate-limit storage is unavailable", async () => {
  const profile = { passportNationality: "MX", passportType: "ordinary", residenceCountry: "MX", additionalNationalities: [], residenceDocuments: [] };
  const cases = [
    ["/api/traveler/profile", "GET", undefined],
    ["/api/traveler/profile", "PUT", { profile, consent: true }],
    ["/api/traveler/profile/ai-sharing", "PATCH", { enabled: false }],
    ["/api/traveler/profile", "DELETE", undefined]
  ];
  const protectedQuery = /FROM traveler_profiles|INSERT INTO traveler_profiles|UPDATE traveler_profiles|DELETE FROM traveler_profiles/i;
  for (const [path, method, body] of cases) {
    const state = fixture({ failRateLimit: true });
    const cookie = await cookieFor(state.sessions, "user-1", "session-profile-fail-" + method + path);
    const response = await worker.fetch(request(path, method, body, cookie), state.env);
    assert.equal(response.status, 503, path + " must fail closed when limiter storage is unavailable");
    assert.equal(state.calls.some(call => protectedQuery.test(call.sql)), false, path + " must not access profile records after limiter failure");
  }
});
