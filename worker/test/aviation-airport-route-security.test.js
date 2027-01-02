import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const start = source.indexOf('if(path==="/api/aviation/airports"&&method==="GET")');
assert.notEqual(start, -1, "airport directory route must exist");
const end = source.indexOf("// FlightByte Free: lookup a flight the traveller already knows.", start);
assert.notEqual(end, -1, "airport directory route boundary must exist");
const route = source.slice(start, end);

test("airport directory validates ISO-2 country and bounded numeric offset before D1 access", () => {
  assert.match(route, /!\/\^\[A-Z\]\{2\}\$\/\.test\(country\)/);
  assert.match(route, /!\/\^\\d\{1,6\}\$\/\.test\(offsetRaw\)/);
  assert.match(route, /offset>100000/);
  assert.ok(route.indexOf("return fail(") < route.indexOf("env.DB.prepare("));
});

test("airport directory claims the 60-per-minute IP limit atomically", () => {
  assert.match(route, /freeairportdb\|/);
  assert.match(route, /CF-Connecting-IP/);
  assert.match(route, /INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND attempted_at>datetime\('now','-1 minute'\)\)<60/);
  assert.match(route, /Number\(rateClaim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.match(route, /Airport directory rate limit reached[\s\S]*?429/);
  assert.doesNotMatch(route, /SELECT COUNT\(\*\) AS n FROM auth_attempts/);
});

test("airport directory fails closed when D1 quota prevents the rate-limit claim", () => {
  assert.match(route, /AIRPORT_RATE_LIMIT_UNAVAILABLE/);
  assert.match(route, /D1 daily quota prevents checking the airport directory rate limit/);
  assert.match(route, /No provider request was made/);
  assert.match(route, /\},503,headers\)/);
  assert.ok(route.indexOf("AIRPORT_RATE_LIMIT_UNAVAILABLE") < route.indexOf("fetch(upstream.toString()"));
});

test("airport provider request is fixed to FreeAirportDB with a bounded page size and timeout", () => {
  assert.match(route, /https:\/\/api\.freeairportdb\.com\/v1\/airports/);
  assert.match(route, /searchParams\.set\("limit","100"\)/);
  assert.match(route, /AbortSignal\.timeout\(12000\)/);
  assert.match(route, /license:"CC-BY-4\.0"/);
  assert.match(route, /attribution:/);
});

test("airport provider failure returns an empty non-fabricated result", () => {
  assert.match(route, /AIRPORT_PROVIDER_UNAVAILABLE/);
  assert.match(route, /AIRPORT_PROVIDER_ERROR/);
  assert.match(route, /airports:\[\]/);
  assert.match(route, /payload\.data\.map\(row=>normalizeAirport\(row,country\)\)\.filter\(Boolean\)/);
});
