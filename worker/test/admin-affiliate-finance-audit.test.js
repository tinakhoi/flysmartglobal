import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("affiliate finance synchronization is admin-only and writes a sanitized audit event", () => {
  const marker = 'if(path==="/api/admin/affiliate/sync"&&method==="POST")';
  const start = source.indexOf(marker);
  assert.notEqual(start, -1);
  const block = source.slice(start, start + 1000);
  assert.match(block, /!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(block, /syncTravelpayoutsFinance\(env\)/);
  assert.match(block, /audit\(env,user\.id,"affiliate\.finance\.sync","affiliate_finance",null/);
  assert.match(block, /actionsSynced:Number\(result\.actionsSynced\|\|0\)/);
  assert.match(block, /payoutsSynced:Number\(result\.payoutsSynced\|\|0\)/);
  assert.match(block, /snapshotsSynced:Number\(result\.snapshotsSynced\|\|0\)/);
  assert.doesNotMatch(block, /TRAVELPAYOUTS_API_TOKEN|raw_json|payment_uuid|comment:/);
});

test("admin analytics endpoints require administrator role and bound result sets", () => {
  for (const marker of [
    'if(path==="/api/admin/reports"&&method==="GET")',
    'if(path==="/api/admin/overview"&&method==="GET")',
    'if(path==="/api/admin/metric-details"&&method==="GET")'
  ]) {
    const start = source.indexOf(marker);
    assert.notEqual(start, -1);
    assert.match(source.slice(start, start + 500), /!\["admin","super_admin"\]\.includes\(user\.role\)/);
  }
  const details = source.slice(source.indexOf('if(path==="/api/admin/metric-details"'), source.indexOf('if(path==="/api/admin/reports"'));
  assert.match(details, /LIMIT \? OFFSET \?/);
  assert.match(details, /Math\.min\(100,Number\(params\.searchParams\.get\("pageSize"\)\)\|\|25\)/);
});
