import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

function block(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.notEqual(from, -1, `missing route marker: ${start}`);
  assert.notEqual(to, -1, `missing route boundary: ${end}`);
  return source.slice(from, to);
}

test("admin metric details route is role-gated, allowlisted and safely paginated", () => {
  const route = block('if(path==="/api/admin/metric-details"&&method==="GET")', 'if(path==="/api/admin/reports"&&method==="GET")');
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /adminOperationsRateLimitResponse\(env,user,"admin-metric-details-read",30,headers\)/);
  assert.match(route, /configs\[metric\]/);
  assert.match(route, /Choose users, trips, affiliateClicks or affiliateEvents/);
  assert.match(route, /pageSize=Math\.max\(10,Math\.min\(100,/);
  assert.match(route, /validDate\(fromDate\)/);
  assert.match(route, /fromDate>toDate/);
  assert.match(route, /config\.sorts\[sort\]\|\|config\.sorts\[config\.defaultSort\]/);
  assert.match(route, /LIMIT \? OFFSET \?/);
  assert.match(route, /bind\(\.\.\.values,pageSize,\(page-1\)\*pageSize\)/);
});

test("admin reports validate grouping, timezone, date range and bounded bucket counts", () => {
  const route = block('if(path==="/api/admin/reports"&&method==="GET")', 'if(path==="/api/admin/overview"&&method==="GET")');
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /adminOperationsRateLimitResponse\(env,user,"admin-reports-read",20,headers\)/);
  assert.match(route, /\["daily","weekly","monthly","yearly"\]\.includes\(groupBy\)/);
  assert.match(route, /allowedTimezones=\["UTC","America\/Mexico_City","America\/New_York","Europe\/London","Asia\/Tokyo"\]/);
  assert.match(route, /validDate\(to\)/);
  assert.match(route, /from>to/);
  assert.match(route, /groupBy==="daily"\?366:groupBy==="weekly"\?260:groupBy==="monthly"\?120:50/);
  assert.match(route, /GROUP BY period ORDER BY period ASC/);
});

test("admin overview is role-gated and parameterizes date filters and finance queries", () => {
  const route = block('if(path==="/api/admin/overview"&&method==="GET")', 'if(path==="/api/admin/users"&&method==="GET")');
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /adminOperationsRateLimitResponse\(env,user,"admin-overview-read",20,headers\)/);
  assert.match(route, /valid calendar dates in YYYY-MM-DD format/);
  assert.match(route, /\.bind\(\.\.\.u\.values\)/);
  assert.match(route, /\.bind\(\.\.\.e\.values\)/);
  assert.match(route, /LIMIT 30/);
  assert.match(route, /financeSnapshots/);
  assert.doesNotMatch(route, /SELECT \* FROM users/);
});

test("admin notification read markers are role-gated and scoped to the signed-in administrator", () => {
  const route = block('const adminNotificationRead=', 'if(path==="/api/admin/settings"&&method==="GET")');
  assert.match(route, /method==="POST"/);
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /INSERT OR IGNORE INTO admin_notification_reads\(user_id,audit_log_id\) SELECT \?,id FROM audit_logs WHERE id=\?/);
  assert.match(route, /\.bind\(user\.id,adminNotificationRead\)/);
});
