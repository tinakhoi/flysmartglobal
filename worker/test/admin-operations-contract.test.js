import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("admin audit log route enforces role gate, bounded pagination and safe sorting", () => {
  const start = source.indexOf('if(path==="/api/admin/audit-logs"&&method==="GET")');
  const end = source.indexOf('if(path==="/api/admin/notifications"&&method==="GET")', start);
  assert.notEqual(start, -1);
  const handler = source.slice(start, end);
  assert.match(handler, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(handler, /adminOperationsRateLimitResponse\(env,user,"admin-audit-logs-read",30,headers\)/);
  assert.match(handler, /Math\.min\(100,Number\(url\.searchParams\.get\("pageSize"\)/);
  assert.match(handler, /url\.searchParams\.get\("sort"\)==="action"\?"a\.action":"a\.created_at"/);
  assert.ok(handler.includes('" ORDER BY "+sort+" "+direction+" LIMIT ? OFFSET ?"' ));
  assert.match(handler, /\.bind\(\.\.\.values,limit,\(page-1\)\*limit\)/);
});

test("admin notifications are role-gated, per-admin and bounded", () => {
  const start = source.indexOf('if(path==="/api/admin/notifications"&&method==="GET")');
  const end = source.indexOf('const adminNotificationRead=', start);
  assert.notEqual(start, -1);
  const handler = source.slice(start, end);
  assert.match(handler, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(handler, /adminOperationsRateLimitResponse\(env,user,"admin-notifications-read",30,headers\)/);
  assert.match(handler, /r\.user_id=\?/);
  assert.match(handler, /LIMIT 40/);
  assert.match(handler, /\.bind\(user\.id\)/);
});

test("admin settings reads are bounded and writes are Super Admin-only with strict allowlists", () => {
  const start = source.indexOf('if(path==="/api/admin/settings"&&method==="GET")');
  const end = source.indexOf('if(path==="/api/admin/users/status"&&method==="POST")', start);
  assert.notEqual(start, -1);
  const handler = source.slice(start, end);
  assert.match(handler, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(handler, /adminOperationsRateLimitResponse\(env,user,"admin-settings-read",30,headers\)/);
  assert.match(handler, /ORDER BY setting_key LIMIT 20/);
  assert.match(handler, /if\(user\.role!=="super_admin"\)/);
  assert.match(handler, /default_language:\["en","es","vi"\]/);
  assert.match(handler, /theme:\["system","light","dark"\]/);
  assert.match(handler, /notification_digest:\["off","daily","weekly"\]/);
  assert.match(handler, /report_timezone:/);
  assert.match(handler, /admin\.setting\.updated/);
});


test("admin official-source discovery is role-gated and atomically limited before provider/D1 capture", () => {
  const start = source.indexOf('if(path==="/api/admin/legal/discover"&&method==="POST")');
  const end = source.indexOf('if(path==="/api/admin/legal/changes"&&method==="GET")', start);
  assert.notEqual(start, -1);
  const handler = source.slice(start, end);
  assert.ok(handler.includes('["admin","super_admin"].includes(user.role)'));
  assert.ok(handler.includes('sign("legal-source-discovery|"+user.id,env.SESSION_SECRET)'));
  assert.ok(handler.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute'))<1"));
  assert.ok(handler.indexOf("discoveryRate") < handler.indexOf("runGlobalSourceDiscovery"));
  assert.ok(handler.includes("SOURCE_DISCOVERY_RATE_LIMIT_UNAVAILABLE"));
  assert.ok(handler.includes("Official-source discovery is limited to one run per administrator per minute."));
  assert.ok(handler.includes('legal.source_discovery.run'));
});
