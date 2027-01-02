import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../src/index.js";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const env = {
  SITE_ORIGIN: "https://flysmartglobal.pages.dev",
  SESSION_SECRET: "visa-reference-route-test-secret-at-least-32",
  DB: { prepare() { throw new Error("D1 must not be reached for invalid/reference-unconfigured requests"); } }
};
const request = (path) => new Request("https://flysmartglobal.pages.dev" + path, { headers: { accept: "application/json" } });

test("DoINeedVisa cross-check rejects invalid country pairs before D1 or provider access", async () => {
  const response = await worker.fetch(request("/api/visa/crosscheck?destination=GBR&passport=MX"), env);
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /ISO-2/);
});

test("DoINeedVisa cross-check fails closed as an optional external reference when no key is configured", async () => {
  const response = await worker.fetch(request("/api/visa/crosscheck?destination=GB&passport=MX"), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.status, "CROSSCHECK_PROVIDER_NOT_CONFIGURED");
  assert.equal(data.record, null);
});

test("visa intelligence enforces issuer and transit array caps before bundle evaluation", async () => {
  const issuers = Array.from({ length: 9 }, (_, i) => "A" + String(i).padStart(1, "0")).join(",");
  const transits = Array.from({ length: 13 }, (_, i) => "A" + String(i).padStart(1, "0")).join(",");
  const issuerResponse = await worker.fetch(request("/api/visa/intelligence?destination=GB&passport=MX&issuers=" + issuers), env);
  const transitResponse = await worker.fetch(request("/api/visa/intelligence?destination=GB&passport=MX&transits=" + transits), env);
  assert.equal(issuerResponse.status, 400);
  assert.equal(transitResponse.status, 400);
});

test("document type catalogue maps invalid issuer country to HTTP 400", async () => {
  const response = await worker.fetch(request("/api/visa/document-types?issuer=USA"), env);
  assert.equal(response.status, 400);
});

test("reference data and official portal catalogues reject malformed destination before network fetch", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("must not fetch"); };
  try {
    for (const path of ["/api/visa/reference-data?country=GBR", "/api/visa/official-portals?country=GBR"]) {
      const response = await worker.fetch(request(path), env);
      assert.equal(response.status, 400, path);
    }
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("external visa datasets remain advisory, bounded, attributed and separate from verified FSG rules", () => {
  const crosscheck = source.slice(source.indexOf('if(path==="/api/visa/crosscheck"'), source.indexOf('if(path==="/api/visa/intelligence"', source.indexOf('if(path==="/api/visa/crosscheck"')));
  const intelligence = source.slice(source.indexOf('if(path==="/api/visa/intelligence"'), source.indexOf('if(path==="/api/visa/document-types"', source.indexOf('if(path==="/api/visa/intelligence"')));
  const types = source.slice(source.indexOf('if(path==="/api/visa/document-types"'), source.indexOf('if((path==="/api/visa/reference-data"', source.indexOf('if(path==="/api/visa/document-types"')));
  const references = source.slice(source.indexOf('if((path==="/api/visa/reference-data"'), source.indexOf('// Destination-specific visa application routes'));
  assert.match(crosscheck, /INSERT INTO auth_attempts[\s\S]*<8/);
  assert.match(crosscheck, /api\.doineedvisa\.to/);
  assert.match(crosscheck, /EXTERNAL_REFERENCE_NOT_FSG_VERIFIED/);
  assert.match(intelligence, /documentIssuers\.length>8/);
  assert.match(intelligence, /transitCountries\.length>12/);
  assert.match(intelligence, /getVisaIntelligenceBundle/);
  assert.match(types, /getVisaDocumentTypes/);
  assert.match(types, /INVALID_ISSUER_COUNTRY/);
  assert.match(references, /travelrequirements\.info/);
  assert.match(references, /passportprivilege\.co/);
  assert.match(references, /PORTAL_LINK_CANDIDATE_NOT_FSG_VERIFIED/);
  assert.match(references, /A missing passport assessment is not evidence of visa-free entry/);
});


test("public visa reference GET-only routes reject all write methods before D1 or provider access", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => { providerCalls++; throw new Error("write method must not call provider"); };
  const paths = [
    "/api/visa/crosscheck?destination=GB&passport=MX",
    "/api/visa/intelligence?destination=GB&passport=MX",
    "/api/visa/document-types?issuer=MX",
    "/api/visa/reference-data?country=MX",
    "/api/visa/official-portals?country=MX"
  ];
  try {
    for (const path of paths) {
      for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
        const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev" + path, {
          method,
          headers: { accept: "application/json", "content-type": "application/json" },
          body: "{}"
        }), env);
        assert.ok([401, 404].includes(response.status),
          method + " " + path + " must be rejected before dispatching a GET-only handler");
        const body = await response.json();
        assert.equal(body.ok, false, method + " " + path + " must not return a successful reference response");
      }
    }
    assert.equal(providerCalls, 0, "unsupported methods must not contact external providers");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
