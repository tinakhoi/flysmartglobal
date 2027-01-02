import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
function routeBlock(start, end) {
  const i = source.indexOf(start), j = source.indexOf(end, i);
  assert.notEqual(i, -1, `missing route marker: ${start}`);
  assert.notEqual(j, -1, `missing route boundary: ${end}`);
  return source.slice(i, j);
}

test("DoINeedVisa validates ISO-2 country pairs before provider or D1 access", () => {
  const route = routeBlock('if(path==="/api/visa/crosscheck"&&method==="GET")', 'if(path==="/api/visa/intelligence"&&method==="GET")');
  assert.match(route, /!\/\^\[A-Z\]\{2\}\$\/.test\(destination\)/);
  assert.match(route, /!\/\^\[A-Z\]\{2\}\$\/.test\(passport\)/);
  assert.ok(route.indexOf("return fail(") < route.indexOf("env.DOINEEDVISA_API_KEY"));
});

test("DoINeedVisa free-tier daily cap is claimed atomically under concurrent requests", () => {
  const route = routeBlock('if(path==="/api/visa/crosscheck"&&method==="GET")', 'if(path==="/api/visa/intelligence"&&method==="GET")');
  assert.match(route, /INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND attempted_at>datetime\('now','-1 day'\)\)<8/);
  assert.match(route, /Number\(quotaClaim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.match(route, /status:"CROSSCHECK_DAILY_LIMIT"/);
  assert.doesNotMatch(route, /SELECT COUNT\(\) AS n FROM auth_attempts[\s\S]*?\.first\(\)/);
});

test("DoINeedVisa response never upgrades external reference data to verified FSG law", () => {
  const route = routeBlock('if(path==="/api/visa/crosscheck"&&method==="GET")', 'if(path==="/api/visa/intelligence"&&method==="GET")');
  assert.match(route, /classification:"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED"/);
  assert.match(route, /status:"EXTERNAL_REFERENCE_ONLY"/);
  assert.match(route, /CROSSCHECK_PROVIDER_QUOTA_REACHED/);
  assert.match(route, /AbortSignal\.timeout\(12000\)/);
});
