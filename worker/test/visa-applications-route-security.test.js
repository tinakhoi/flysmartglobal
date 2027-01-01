import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function fixture(rows = []) {
  const calls = [];
  const env = {
    SITE_ORIGIN: "https://flysmartglobal.pages.dev",
    SESSION_SECRET: "visa-route-security-test-secret-at-least-32",
    DB: {
      prepare(sql) {
        const call = { sql, params: [] };
        calls.push(call);
        return {
          bind(...params) { call.params = params; return this; },
          async all() { return { results: rows }; }
        };
      }
    }
  };
  return { env, calls };
}

function request(url, method = "GET") {
  return new Request(url, { method, headers: { "Origin": "https://flysmartglobal.pages.dev" } });
}

test("public visa application route rejects invalid country and date input before querying D1", async () => {
  const f = fixture();
  const response = await worker.fetch(request("https://flysmartglobal.pages.dev/api/visa/applications?destinationCountry=GBR&passportNationality=MX&departureDate=2027-02-30"), f.env);
  assert.equal(response.status, 400);
  assert.equal(f.calls.length, 0);
  assert.match(response.headers.get("cache-control") || "", /no-store/i);
});

test("public visa application route uses verified official evidence filters and a bounded result query", async () => {
  const f = fixture([]);
  const response = await worker.fetch(request("https://flysmartglobal.pages.dev/api/visa/applications?destinationCountry=GB&passportNationality=MX&residenceCountry=MX&passportType=ordinary&purpose=tourism&departureDate=2027-02-01"), f.env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.status, "NO_VERIFIED_APPLICATION_ROUTE");
  assert.equal(f.calls.length, 1);
  assert.match(f.calls[0].sql, /r\.status='verified'/);
  assert.match(f.calls[0].sql, /s\.verification_status='verified'/);
  assert.match(f.calls[0].sql, /s\.verification_evidence_url IS NOT NULL/);
  assert.match(f.calls[0].sql, /s\.verification_checked_by IS NOT NULL/);
  assert.match(f.calls[0].sql, /ORDER BY[\s\S]*LIMIT 30$/);
  assert.deepEqual(f.calls[0].params.slice(0, 5), ["GB", "MX", "ordinary", "MX", "tourism"]);
  assert.match(response.headers.get("cache-control") || "", /no-store/i);
});

test("public visa application route rejects unsupported HTTP methods before querying D1", async () => {
  const f = fixture();
  const response = await worker.fetch(request("https://flysmartglobal.pages.dev/api/visa/applications?destinationCountry=GB&passportNationality=MX", "POST"), f.env);
  assert.equal(response.status, 401, "unsupported methods must not reach the public GET handler");
  assert.equal(f.calls.length, 0);
});

test("public visa application route accepts real leap days and rejects impossible calendar dates", async () => {
  const invalid = fixture();
  const invalidResponse = await worker.fetch(request("https://flysmartglobal.pages.dev/api/visa/applications?destinationCountry=GB&passportNationality=MX&departureDate=2028-02-30"), invalid.env);
  assert.equal(invalidResponse.status, 400);
  assert.equal(invalid.calls.length, 0);

  const leapDay = fixture([]);
  const leapResponse = await worker.fetch(request("https://flysmartglobal.pages.dev/api/visa/applications?destinationCountry=GB&passportNationality=MX&departureDate=2028-02-29"), leapDay.env);
  assert.equal(leapResponse.status, 200);
  assert.equal(leapDay.calls.length, 1);
  assert.equal(leapDay.calls[0].params[9], "2028-02-29");
});
