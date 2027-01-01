import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

function around(marker, length = 1800) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `missing route marker: ${marker}`);
  return source.slice(start, start + length);
}

function assertAtomicClaim(route, limit, label) {
  assert.match(route, /INSERT INTO auth_attempts\\(id,attempt_key\\) SELECT \\?,\\?/,`${label} must claim its limit in one conditional insert`);
  assert.match(route, /Number\\(rateClaim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1|Number\\(claim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1/,`${label} must reject a failed claim`);
  assert.match(route, new RegExp(`<${limit}(?:\\\\)|$)`), `${label} must preserve its configured threshold`);
}

test("emergency location lookup uses an atomic 40-per-minute IP claim", () => {
  assertAtomicClaim(around('if((path==="/api/emergency/geocode"'), 40, "emergency location");
});

test("affiliate click ingestion uses an atomic 60-per-minute IP claim", () => {
  assertAtomicClaim(around('if(path==="/api/affiliate/click"'), 60, "affiliate click");
});

test("FlightByte status lookup uses an atomic 20-per-minute IP claim", () => {
  assertAtomicClaim(around('if(path==="/api/aviation/flight-status"'), 20, "FlightByte status");
});

test("OAG scheduled arrivals atomically enforce both cooldown and daily caps", () => {
  const route = around('const rateKey=await sign("oag-schedule|', 3000);
  assert.match(route, /INSERT INTO auth_attempts\\(id,attempt_key\\) SELECT \\?,\\? WHERE/);
  assert.match(route, /attempted_at>datetime\\('now','-10 seconds'\\)\\)=0/);
  assert.match(route, /attempted_at>datetime\\('now','-1 day'\\)\\)<50/);
  assert.match(route, /Number\\(rateClaim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1/);
});

test("FlightAware scheduled arrivals atomically enforce both cooldown and daily caps", () => {
  const route = around('const rateKey=await sign("flightaware-schedule|', 2600);
  assert.match(route, /INSERT INTO auth_attempts\\(id,attempt_key\\) SELECT \\?,\\? WHERE/);
  assert.match(route, /attempted_at>datetime\\('now','-10 seconds'\\)\\)=0/);
  assert.match(route, /attempted_at>datetime\\('now','-1 day'\\)\\)<50/);
  assert.match(route, /Number\\(rateClaim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1/);
});

test("global web search uses an atomic 10-per-minute IP claim before storing queries", () => {
  const route = around('if(path==="/api/global-search"&&method==="POST")', 2200);
  assert.match(route, /INSERT INTO auth_attempts\\(id,attempt_key\\) SELECT \\?,\\? WHERE/);
  assert.match(route, /julianday\\(attempted_at\\)>julianday\\('now','-1 minute'\\)\\)<10/);
  assert.match(route, /Number\\(rateClaim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1/);
  assert.ok(route.indexOf("rateClaim?.meta?.changes") < route.indexOf("INSERT INTO global_search_queries"));
});

test("visa assistant uses an atomic 10-per-minute IP claim before evidence processing", () => {
  const route = around('if(path==="/api/visa/assistant"&&method==="POST")', 1200);
  assert.match(route, /INSERT INTO auth_attempts\\(id,attempt_key\\) SELECT \\?,\\? WHERE/);
  assert.match(route, /attempted_at>datetime\\('now','-1 minute'\\)\\)<10/);
  assert.match(route, /Number\\(rateClaim\\?\\.meta\\?\\.changes\\|\\|0\\)!==1/);
  assert.ok(route.indexOf("rateClaim?.meta?.changes") < route.indexOf("answerVisaQuestion"));
});
