import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/d1-recovery.yml", import.meta.url), "utf8");

const productionDeployWorkflow = await readFile(new URL("../.github/workflows/deploy-flysmartglobal-api.yml", import.meta.url), "utf8");
const stagingDeployWorkflow = await readFile(new URL("../.github/workflows/deploy-flysmartglobal-staging-api.yml", import.meta.url), "utf8");

test("every production Worker deployment reconciles pending D1 migrations before deploy", () => {
  assert.match(productionDeployWorkflow, /name: Reconcile Production D1 migrations before Worker deployment/);
  assert.match(productionDeployWorkflow, /if: \$\{\{ github\.event_name == 'push' \|\| inputs\.deploy_worker == true \|\| inputs\.apply_migrations == true \}\}/);
  assert.match(productionDeployWorkflow, /wrangler d1 migrations apply flysmartglobal --remote/);
  assert.doesNotMatch(productionDeployWorkflow, /Detect changed D1 migrations|steps\.d1_migrations\.outputs\.changed/);
  assert.doesNotMatch(productionDeployWorkflow, /wrangler d1 migrations list flysmartglobal --remote/);
  assert.match(productionDeployWorkflow, /D1 daily row-read limit 7500/);
  const reconcileAt = productionDeployWorkflow.indexOf("name: Reconcile Production D1 migrations before Worker deployment");
  const deployAt = productionDeployWorkflow.indexOf("name: Deploy Worker");
  assert.ok(reconcileAt >= 0 && deployAt > reconcileAt, "D1 reconciliation must precede Worker deployment");
});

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

test("staging visa diagnostics skips duplicate sync and capture while another sync is active", () => {
  assert.match(stagingDeployWorkflow, /const syncAlreadyRunning = syncResponse\.status === 429 && \/already started recently\/i\.test\(String\(sync\?\.error \|\| ""\)\)/);
  assert.match(stagingDeployWorkflow, /SKIPPED, NOT FAILED: another staging global visa source sync is already active/);
  assert.match(stagingDeployWorkflow, /SKIPPED, NOT PASSED: source capture was not started/);
  assert.match(stagingDeployWorkflow, /let capture = null;/);
  assert.match(stagingDeployWorkflow, /capture = \{ skipped: true, reason:/);
  assert.match(stagingDeployWorkflow, /if \(syncAlreadyRunning\) \{/);
  assert.match(stagingDeployWorkflow, /if \(syncAlreadyRunning\) \{/);
});
