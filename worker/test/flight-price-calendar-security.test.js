import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const start = source.indexOf('if(path==="/api/flights/price-calendar"&&method==="GET")');
const end = source.indexOf('if(path==="/api/auth/register"&&method==="POST")', start);
assert.notEqual(start, -1, "price calendar handler must exist");
assert.notEqual(end, -1, "price calendar handler boundary must exist");
const route = source.slice(start, end);

test("flight price calendar validates query dimensions before provider access", () => {
  assert.match(route, /\^\[A-Z\]\{3\}\$/);
  assert.match(route, /origin===destination/);
  assert.match(route, /\^\[0-9\]\{4\}-\(0\[1-9\]\|1\[0-2\]\)\$/);
  assert.match(route, /\["USD","MXN","EUR","VND"\]/);
  assert.match(route, /\["US","MX","ES","VN"\]/);
});

test("flight price calendar rate-limits requests before cache or provider access", () => {
  assert.match(route, /flight-price-calendar\|/);
  assert.match(route, /attempted_at>datetime\('now','-1 minute'\)/);
  assert.match(route,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE[\s\S]*?attempted_at>datetime\('now','-1 minute'\)\)<20/);
  assert.ok(route.indexOf("rateClaim?.meta?.changes") < route.indexOf("cache.match"));
  assert.ok(route.indexOf("rateClaim?.meta?.changes") < route.indexOf("api.travelpayouts.com"));
  assert.match(route, /flightPriceCalendarLocalRate/);
  assert.match(route, /D1 daily row-read quota exhausted/);
});

test("flight price calendar cache key includes the full route and fare market scope", () => {
  assert.match(route, /__cache\/flight-price-calendar/);
  for (const field of ["origin","destination","month","currency","market"]) assert.match(route, new RegExp("searchParams\\.set\\(\"" + field + "\""));
  assert.match(route, /cache\.put\(cacheKey\.toString\(\),response\.clone\(\)\)/);
  assert.match(route, /max-age=900/);
  assert.match(route, /p\.show_to_affiliates===true&&p\.actual===true/);
});
