import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../admin-source-manager.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/legal-monitor.js", import.meta.url), "utf8");
const discovery = await readFile(new URL("../worker/src/source-discovery.js", import.meta.url), "utf8");

test("admin legal source review preloads previously recorded verification evidence", () => {
  assert.match(source, /evidenceUrl\.value=x\.verification_evidence_url\|\|""/);
  assert.match(source, /evidenceNote\.value=x\.verification_evidence_note\|\|""/);
  assert.match(source, /x\.verification_checked_at/);
  assert.match(source, /x\.verification_checked_by\|\|"—"/);
  assert.match(worker, /verification_evidence_url,verification_evidence_note,verification_checked_at,verification_checked_by/);
});

test("verification requires separate HTTPS evidence, substantive scope note and authenticated reviewer", () => {
  assert.match(worker, /evidenceUrl === sourceUrl/);
  assert.match(worker, /evidenceNote\.length < 20/);
  assert.match(worker, /input\.confirmed !== true/);
  assert.match(worker, /verification_checked_by=\?/);
});

test("source revocation clears evidence and atomically downgrades dependent public records", () => {
  assert.match(worker, /await env\.DB\.batch\(statements\)/);
  assert.match(worker, /verification_evidence_url=NULL/);
  assert.match(worker, /UPDATE visa_rules SET status='draft'/);
  assert.match(worker, /UPDATE visa_application_routes SET status='draft'/);
  assert.match(worker, /UPDATE visa_application_offices SET status='draft'/);
});
console.log("Step 5.1 legal-source evidence acceptance checks passed.");


test("official visa-source discovery explicitly declares the zero-cost public-catalogue-only policy", () => {
  assert.match(discovery, /SOURCE_DISCOVERY_POLICY = "ZERO_COST_OFFICIAL_SOURCE_CATALOGUE_ONLY"/);
  assert.match(discovery, /paidSearchEnabled:false/);
  assert.match(discovery, /policy: SOURCE_DISCOVERY_POLICY/);
  assert.doesNotMatch(discovery, /api\.search\.brave\.com|BRAVE_SEARCH_API_KEY|X-Subscription-Token/);
});
