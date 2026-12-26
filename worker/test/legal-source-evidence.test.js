import test from "node:test";
import assert from "node:assert/strict";
import { findVerifiedLegalSource, hasVerifiedLegalSource } from "../src/legal-source-evidence.js";

test("verified legal source lookup requires exact URL, active verified status and recorded independent evidence", async () => {
  let captured = null;
  const expected = { id:"mx-visa-source", country_code:"MX", topic:"visa", verification_evidence_url:"https://www.gob.mx/inm", verification_checked_at:"2026-12-26T00:00:00.000Z" };
  const DB = { prepare(sql) { return { bind(...args) { captured={sql,args}; return { first:async()=>expected }; } }; } };
  const result = await findVerifiedLegalSource({DB},"https://example.gov.mx/visa#current","MX",["visa","other"]);
  assert.equal(result,expected);
  assert.equal(captured.args[0],"https://example.gov.mx/visa");
  assert.equal(await findVerifiedLegalSource({DB},"https://example.gov.mx/visa#another-section","MX",["visa"]),expected);
  assert.deepEqual(captured.args.slice(1),["MX","visa"]);
  assert.match(captured.sql,/url=\? AND country_code=\?/);
  assert.match(captured.sql,/active=1 AND verification_status='verified'/);
  assert.match(captured.sql,/verification_evidence_url IS NOT NULL/);
  assert.match(captured.sql,/length\(trim\(verification_evidence_note\)\)>=20/);
  assert.match(captured.sql,/verification_checked_at IS NOT NULL/);
  assert.match(captured.sql,/verification_checked_by IS NOT NULL/);
  assert.match(captured.sql,/trim\(verification_checked_by\)<>/);
});

test("source lookup rejects unsafe URLs and unsupported topics without querying D1", async () => {
  let calls=0;
  const DB={prepare(){calls++;throw new Error("must not query");}};
  assert.equal(await findVerifiedLegalSource({DB},"http://example.gov.mx/visa","MX",["visa"]),null);
  assert.equal(await findVerifiedLegalSource({DB},"https://user:pass@example.gov.mx/visa","MX",["visa"]),null);
  assert.equal(await findVerifiedLegalSource({DB},"https://example.gov.mx/visa","MX",["other"]),null);
  assert.equal(calls,0);
});

test("hasVerifiedLegalSource fails closed when no evidence-backed source matches", async () => {
  const DB={prepare(){return {bind(){return {first:async()=>null};}};}};
  assert.equal(await hasVerifiedLegalSource({DB},"https://example.gov.mx/visa","MX",["visa"]),false);
});
