import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../../.github/workflows/validate-site.yml", import.meta.url), "utf8");
const start = workflow.indexOf("- name: Verify AI chat through the Pages Advanced Mode worker handler");
const end = workflow.indexOf("- name: Diagnose Preview and upstream API routing", start);
assert.notEqual(start, -1, "live AI smoke step must exist");
assert.notEqual(end, -1, "next independent Preview diagnostic must remain enabled");
const step = workflow.slice(start, end);

test("live Gemini smoke classifies only explicit Free Tier daily request quota as skipped", () => {
  assert.match(step, /generate_content_free_tier_requests/);
  assert.match(step, /Generate content requests per day limit exceeded/);
  assert.match(step, /You exceeded your current quota/);
  assert.match(step, /SKIPPED — live Gemini AI inference smoke/);
  assert.match(step, /GITHUB_STEP_SUMMARY/);
  assert.match(step, /process\.exit\(0\)/);
});

test("generic AI, routing and malformed responses remain hard failures", () => {
  assert.match(step, /if \(!response\.ok \|\| !contentType\.includes\("application\/json"\)/);
  assert.match(step, /throw new Error\("AI chat smoke failed:/);
  assert.ok(step.indexOf("freeTierQuotaExhausted") < step.indexOf("const validRoute"));
});
