import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const legal = await readFile(new URL("../src/legal-monitor.js", import.meta.url), "utf8");

function routeBlock(marker, nextMarker) {
  const start = worker.indexOf(marker);
  assert.notEqual(start, -1, `route marker missing: ${marker}`);
  const end = nextMarker ? worker.indexOf(nextMarker, start + marker.length) : start + 2600;
  return worker.slice(start, end < 0 ? start + 2600 : end);
}

test("admin legal read and review routes enforce administrator roles", () => {
  const adminMarkers = [
    'if(path==="/api/admin/legal/sources"&&method==="GET")',
    'if(path==="/api/admin/legal/source-sync-failures"&&method==="GET")',
    'if(path==="/api/admin/legal/source-candidates"&&method==="GET")',
    'if(path==="/api/admin/legal/source-candidates/review"&&method==="POST")',
    'if(path==="/api/admin/legal/discover"&&method==="POST")',
    'if(path==="/api/admin/legal/changes"&&method==="GET")',
    'if(path==="/api/admin/legal/changes/review"&&method==="POST")',
    'if(path==="/api/admin/legal/check"&&method==="POST")'
  ];
  for (const marker of adminMarkers) {
    const block = routeBlock(marker);
    assert.match(block, /!\["admin","super_admin"\]\.includes\(user\.role\)/, `${marker} must deny non-admin roles`);
  }
});

test("global reference sync is restricted to Super Admin", () => {
  const block = routeBlock('if(path==="/api/admin/legal/source-sync/run"&&method==="POST")', 'const legalSourceSnapshotsMatch=path.match');
  assert.match(block, /user\.role!=="super_admin"/);
  assert.match(block, /batchSize:12/);
  assert.match(block, /legal\.global_reference_sync\.run/);
});

test("source snapshots and source-verification writes are administrator-gated and audited", () => {
  const snapshots = routeBlock('const legalSourceSnapshotsMatch=path.match');
  assert.match(snapshots, /!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(snapshots, /adminLegalSourceSnapshots\(env,legalSourceSnapshotsMatch\[1\]\)/);
  const update = routeBlock('const travelSafetySourceMatch=path.match');
  assert.match(update, /!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(update, /updateLegalSourceStatus\(env,travelSafetySourceMatch\[1\],await body\(request\),user\)/);
  assert.match(update, /legal\.source_status\.update/);
});

test("admin legal source, snapshot and change queues have fixed result caps", () => {
  assert.match(legal, /ORDER BY country_code,jurisdiction,agency LIMIT 500/);
  assert.match(legal, /ORDER BY fetched_at DESC LIMIT 12/);
  assert.match(legal, /review_status='needs_review'[\s\S]*?LIMIT 100/);
});

test("manual legal source monitor is rate-limited per administrator and fails closed when D1 quota is exhausted", () => {
  const block = routeBlock('if(path==="/api/admin/legal/check"&&method==="POST")', 'if(path==="/api/admin/partner-applications"&&method==="GET")');
  assert.match(block, /!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(block, /legal-source-monitor\|"\+user\.id/);
  assert.match(block, /INSERT INTO auth_attempts[\s\S]*?attempted_at>datetime\('now','-1 minute'\)/);
  assert.match(block, /SOURCE_MONITOR_RATE_LIMIT_UNAVAILABLE/);
  assert.match(block, /Number\(monitorRate\?\.meta\?\.changes\|\|0\)!==1/);
  assert.ok(block.indexOf("monitorRate") < block.indexOf("runLegalMonitor(env"));
});


test("admin legal and affiliate sync routes expose only their reviewed HTTP methods", () => {
  const allowed = new Map([
    ['/api/admin/legal/sources', 'GET'],
    ['/api/admin/legal/source-sync-failures', 'GET'],
    ['/api/admin/legal/source-candidates', 'GET'],
    ['/api/admin/legal/source-candidates/review', 'POST'],
    ['/api/admin/legal/discover', 'POST'],
    ['/api/admin/legal/changes', 'GET'],
    ['/api/admin/legal/changes/review', 'POST'],
    ['/api/admin/legal/check', 'POST'],
    ['/api/admin/affiliate/sync', 'POST']
  ]);
  for (const [path, method] of allowed) {
    const marker = `if(path==="${path}"&&method==="${method}")`;
    assert.notEqual(worker.indexOf(marker), -1, `${path} must be explicitly gated to ${method}`);
    const other = method === "GET" ? "POST" : "GET";
    assert.equal(worker.includes(`if(path==="${path}"&&method==="${other}")`), false,
      `${path} must not expose an unintended ${other} handler`);
  }
});

test("admin legal route handlers remain behind the global authenticated API boundary", () => {
  const boundary = worker.indexOf('if(path.startsWith("/api/")&&!user&&!publicVisaReferenceRead');
  assert.notEqual(boundary, -1, "global API authentication boundary must exist");
  for (const path of [
    "/api/admin/legal/sources",
    "/api/admin/legal/source-sync-failures",
    "/api/admin/legal/source-candidates",
    "/api/admin/legal/source-candidates/review",
    "/api/admin/legal/discover",
    "/api/admin/legal/changes",
    "/api/admin/legal/changes/review",
    "/api/admin/legal/check",
    "/api/admin/affiliate/sync"
  ]) {
    const route = worker.indexOf(`if(path==="${path}"`);
    assert.ok(route > boundary, `${path} must be evaluated after the global authentication boundary`);
  }
});


test("public visa application and airport catalogue routes are GET-only", () => {
  assert.ok(worker.includes('if(path==="/api/visa/applications"&&method==="GET")'));
  assert.ok(worker.includes('if(path==="/api/aviation/airports"&&method==="GET")'));
  assert.equal(worker.includes('if(path==="/api/visa/applications"&&method==="POST")'), false);
  assert.equal(worker.includes('if(path==="/api/aviation/airports"&&method==="POST")'), false);
});

test("My Trips exposes only its documented collection and owner-scoped item methods", () => {
  assert.ok(worker.includes('if(path==="/api/trips"&&method==="GET")'));
  assert.ok(worker.includes('if(path==="/api/trips"&&method==="POST")'));
  assert.match(worker, /const tripMatch=path\.match\(\/\^\\\/api\\\/trips\\\/\(\[\\w-\]\+\)\$\/\)/);
  assert.ok(worker.includes('tripMatch&&method==="PUT"'));
  assert.ok(worker.includes('tripMatch&&method==="DELETE"'));
  assert.equal(worker.includes('if(path==="/api/trips"&&method==="DELETE")'), false);
});
