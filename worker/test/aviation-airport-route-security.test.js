import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const start = source.indexOf('if(path==="/api/aviation/airports"&&method==="GET")');
assert.notEqual(start, -1, "airport directory route must exist");
const end = source.indexOf('// FlightByte Free: lookup a flight the traveller already knows.', start);
assert.notEqual(end, -1, "airport directory route boundary must exist");
const route = source.slice(start, end);

test("airport directory validates ISO-2 country and bounded numeric offset before D1 access", () => {
  assert.match(route, /!\/\^\[A-Z\]\{2\}\$\/\.test\(country\)/);
  assert.match(route, /!\/\^\\d\{1,6\}\$\/\.test\(offsetRaw\)/);
  assert.match(route, /offset>100000/);
  assert.ok(route.indexOf("return fail(") < route.indexOf("env.DB.prepare("));
});

test("airport directory applies an IP-keyed per-minute rate limit before upstream fetch", () => {
  assert.match(route, /freeairportdb\|/);
  assert.match(route, /CF-Connecting-IP/);
  assert.match(route, /attempted_at>datetime\('now','-1 minute'\)/);
  assert.match(route, /Number\(recent\?\.n\|\|0\)>=60/);
  assert.ok(route.indexOf(">=60") < route.indexOf("fetch(upstream.toString()"));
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
