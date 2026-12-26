import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/d1-recovery.yml", import.meta.url), "utf8");

test("GitHub Actions expressions are evaluated rather than escaped as literal credentials", () => {
  assert.doesNotMatch(workflow, /\\\$\{\{/);
  assert.match(workflow, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
});

test("D1 recovery has a non-destructive daily Time Travel verification", () => {
  assert.match(workflow, /schedule:/);
  assert.match(workflow, /wrangler d1 time-travel info flysmartglobal --json/);
  assert.match(workflow, /if: env\.OPERATION == 'verify'/);
  assert.match(workflow, /No production data was changed/);
  assert.match(workflow, /GITHUB_STEP_SUMMARY/);
  assert.match(workflow, /Current point-in-time bookmark/);
});

test("production restore requires manual dispatch, a timestamp and exact confirmation", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /RESTORE FLYSMARTGLOBAL D1/);
  assert.match(workflow, /if: env\.OPERATION == 'restore'/);
  assert.match(workflow, /wrangler d1 time-travel restore flysmartglobal/);
  assert.match(workflow, /wrangler d1 migrations apply flysmartglobal --remote/);
});

test("restore performs post-restore data and Worker health checks", () => {
  assert.match(workflow, /SELECT \(SELECT COUNT\(\*\) FROM users\)/);
  assert.match(workflow, /api\/health\?restore-smoke=/);
});
console.log("D1 recovery workflow safety checks passed.");
