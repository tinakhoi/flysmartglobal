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


test("legal source verification requires separate HTTPS evidence, explicit confirmation and reviewer identity", () => {
  const start = legal.indexOf("export async function updateLegalSourceStatus");
  const end = legal.indexOf("export async function reviewLegalChange", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const block = legal.slice(start, end);
  assert.match(block, /verificationStatus === "verified"/);
  assert.match(block, /normalizeHttpsUrl\(source\.url\)/);
  assert.match(block, /normalizeHttpsUrl\(input\.verificationEvidenceUrl\)/);
  assert.match(block, /input\.confirmed !== true/);
  assert.match(block, /evidenceNote\.length < 20 \|\| evidenceNote\.length > 1200/);
  assert.match(block, /typeof admin\?\.id !== "string"/);
  assert.match(block, /verification_checked_by=\?/);
});

test("revoking a legal source atomically demotes every dependent public legal record", () => {
  const start = legal.indexOf("export async function updateLegalSourceStatus");
  const end = legal.indexOf("export async function reviewLegalChange", start);
  const block = legal.slice(start, end);
  assert.match(block, /const statements = \[/);
  for (const table of ["legal_sources", "visa_rules", "visa_application_routes", "visa_application_offices", "legal_updates"]) {
    assert.ok(block.includes("UPDATE " + table), "revocation batch must update " + table);
  }
  assert.match(block, /await env\.DB\.batch\(statements\)/);
  assert.match(block, /dependentRecordsRevoked:true/);
});

test("publishing a legal update requires current human verification and commits publication with review state atomically", () => {
  const start = legal.indexOf("export async function reviewLegalChange");
  assert.notEqual(start, -1);
  const block = legal.slice(start);
  assert.match(block, /change\.verification_status !== "verified"/);
  assert.match(block, /change\.verification_evidence_url/);
  assert.match(block, /change\.verification_checked_by/);
  assert.match(block, /const publication = await env\.DB\.batch\(\[/);
  assert.match(block, /review_status='needs_review'/);
  assert.match(block, /review_status='published'/);
});

test("admin legal read and review endpoints use per-admin fail-closed rate limits", () => {
  assert.match(worker, /async function adminOperationsRateLimitResponse\(env,user,scope,limit,headers\)/);
  const cases = [
    ['if(path==="/api/admin/legal/sources"&&method==="GET")', "legal-sources-read", 30],
    ['if(path==="/api/admin/legal/source-sync-failures"&&method==="GET")', "legal-sync-failures-read", 30],
    ['if(path==="/api/admin/legal/source-candidates"&&method==="GET")', "legal-source-candidates-read", 30],
    ['if(path==="/api/admin/legal/source-candidates/review"&&method==="POST")', "legal-source-candidate-review", 10],
    ['if(path==="/api/admin/legal/changes"&&method==="GET")', "legal-changes-read", 30],
    ['if(path==="/api/admin/legal/changes/review"&&method==="POST")', "legal-change-review", 10],
  ];
  for (const [marker, scope, limit] of cases) {
    const block = routeBlock(marker);
    assert.ok(block.includes('adminOperationsRateLimitResponse(env,user,"' + scope + '",' + limit + ',headers)'), marker + " must be limited per admin");
    assert.match(block, /if\(rateLimitResponse\)return rateLimitResponse/, marker + " must fail closed when D1 is unavailable");
  }
});

test("manual global source sync and discovery are per-admin throttled and fail closed", () => {
  const sync = routeBlock('if(path==="/api/admin/legal/source-sync/run"&&method==="POST")', "const legalSourceSnapshotsMatch=path.match");
  assert.ok(sync.includes('legal-global-source-sync|"+user.id'));
  assert.ok(sync.includes("attempted_at>datetime('now','-10 minutes')"));
  assert.ok(sync.includes("SOURCE_SYNC_COOLDOWN"));
  assert.ok(sync.includes("D1_DAILY_ROW_READ_LIMIT"));
  const discovery = routeBlock('if(path==="/api/admin/legal/discover"&&method==="POST")', 'if(path==="/api/admin/legal/changes"');
  assert.ok(discovery.includes('legal-source-discovery|"+user.id'));
  assert.ok(discovery.includes("attempted_at>datetime('now','-1 minute')"));
  assert.ok(discovery.includes("SOURCE_DISCOVERY_RATE_LIMIT_UNAVAILABLE"));
});

test("administrator-triggered affiliate finance sync is rate limited before provider work", () => {
  const block = routeBlock('if(path==="/api/admin/affiliate/sync"&&method==="POST")', 'if(path==="/api/admin/audit-logs"');
  assert.ok(block.includes('if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);'));
  assert.ok(block.includes('adminOperationsRateLimitResponse(env,user,"affiliate-finance-sync",1,headers)'));
  assert.ok(block.includes("if(rateLimitResponse)return rateLimitResponse"));
  assert.ok(block.indexOf("rateLimitResponse") < block.indexOf("syncTravelpayoutsFinance(env)"));
});
