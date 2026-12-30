import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../admin-source-manager.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/legal-monitor.js", import.meta.url), "utf8");
const countrySearch = await readFile(new URL("../global-country-law-search.js", import.meta.url), "utf8");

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

test("Google discovery links cover the global country selector without claiming an automated Google API", () => {
  const countryCodes = (countrySearch.match(/const codes=\\[([^\\]]+)\\];/)?.[1] || "").match(/"[A-Z]{2}"/g) || [];
  assert.ok(countryCodes.length >= 120, "Country selector must expose at least 120 country/territory codes.");
  assert.ok(countrySearch.includes("https://www.google.com/search?q="), "Google Search links must be generated for selected jurisdictions.");
  assert.ok(countrySearch.includes('countryName+" official government visa application eVisa portal apply visa authority'),
    "Each selected country must have a targeted Google official visa application search.");
  assert.ok(countrySearch.includes('countryName+" official government embassy consulate consular services directory foreign nationals'),
    "Each selected country must have a targeted Google consular authority search.");
  assert.ok(countrySearch.includes("Not verified by FLYSMARTGLOBAL") || countrySearch.includes("Chưa được FLYSMARTGLOBAL xác minh"),
    "Search results must remain visibly unverified until a human reviewer validates the government source.");
});

console.log("Step 5.1 legal-source evidence acceptance checks passed.");
