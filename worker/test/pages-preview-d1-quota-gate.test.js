import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../../.github/workflows/validate-site.yml", import.meta.url), "utf8");
const start = workflow.indexOf("- name: Verify Global Visa Intelligence through the matching Pages preview API bridge");
const end = workflow.indexOf("- name: Verify Cloudflare Workers AI language catalogue", start);
assert.ok(start >= 0 && end > start, "Visa preview check and independent Workers AI check must exist");
const step = workflow.slice(start, end);

test("D1 quota exhaustion marks Preview checks BLOCKED immediately without retrying dependent endpoints", () => {
  assert.match(step, /let d1QuotaBlocked = false/);
  assert.match(step, /d1QuotaBlocked = true/);
  assert.match(step, /D1_DAILY_ROW_READ_LIMIT/);
  assert.match(step, /BLOCKED, NOT PASSED/);
  assert.match(step, /process\.env\.GITHUB_STEP_SUMMARY/);
  assert.match(step, /if \(d1QuotaBlocked\)/);
  assert.match(step, /SKIPPED, NOT PASSED/);
  assert.ok(step.indexOf("d1QuotaBlocked = true") < step.indexOf("const portals = await get"));
});

test("quota-blocked D1 assertions do not disable independent locale and translation checks", () => {
  assert.ok(end > start);
  assert.match(workflow.slice(end), /Verify Cloudflare Workers AI language catalogue/);
  assert.match(workflow.slice(end), /Verify 15-locale Pages preview routing/);
});
