import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

function routeBlock(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.notEqual(from, -1, `route marker missing: ${start}`);
  assert.notEqual(to, -1, `route boundary missing: ${end}`);
  return source.slice(from, to);
}

test("admin user directory is admin-gated, bounded, filtered and safely sorted", () => {
  const block = routeBlock('if(path==="/api/admin/users"&&method==="GET")', '  if(path==="/api/admin/users/role"');
  assert.match(block, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(block, /pageSize=Math\.max\(10,Math\.min\(100,/);
  assert.match(block, /\.slice\(0,100\)/);
  assert.match(block, /\["user","admin","super_admin"\]\.includes\(role\)/);
  assert.match(block, /\["active","suspended"\]\.includes\(status\)/);
  assert.match(block, /\["created_at","email","role","status"\]\.includes/);
  assert.match(block, /LIMIT \? OFFSET \?/);
  assert.match(block, /bind\(\.\.\.values,pageSize,\(page-1\)\*pageSize\)/);
});

test("only Super Admin can change another user's role and cannot grant Super Admin", () => {
  const block = routeBlock('if(path==="/api/admin/users/role"&&method==="POST")', '  if(path==="/api/partner/postback"');
  assert.match(block, /user\.role!=="super_admin"/);
  assert.match(block, /b\.userId===user\.id/);
  assert.match(block, /!\["user","admin"\]\.includes\(b\.role\)/);
  assert.match(block, /target\.role==="super_admin"/);
  assert.match(block, /WHERE id=\? AND role!='super_admin'/);
  assert.match(block, /await audit\(env,user\.id,"user\.role\.change"/);
});

test("only Super Admin can suspend or reactivate another non-super-admin account", () => {
  const block = routeBlock('if(path==="/api/admin/users/status"&&method==="POST")', '    if(path==="/api/admin/metric-details"');
  assert.match(block, /user\.role!=="super_admin"/);
  assert.match(block, /b\.userId===user\.id/);
  assert.match(block, /\["active","suspended"\]\.includes\(b\.status\)/);
  assert.match(block, /target\.role==="super_admin"/);
  assert.match(block, /WHERE id=\? AND role!='super_admin'/);
  assert.match(block, /if\(b\.status==="suspended"\)await env\.DB\.prepare\("DELETE FROM sessions WHERE user_id=\?"\)/);
  assert.match(block, /await audit\(env,user\.id,"user\.status\.change"/);
});
