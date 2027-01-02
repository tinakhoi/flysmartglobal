import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../../.github/workflows/deploy-flysmartglobal-staging-api.yml", import.meta.url), "utf8");

test("staging migration quota exhaustion is explicitly classified as skipped", () => {
  const migration = workflow.indexOf("- name: Apply all pending migrations to isolated staging D1");
  assert.ok(migration >= 0, "staging migration step must exist");
  const next = workflow.slice(migration);
  assert.match(next, /id: staging_migrations/);
  assert.match(next, /code: 7500/);
  assert.match(next, /status=quota_skipped/);
  assert.match(next, /SKIPPED — staging D1 migration\/deployment/);
  assert.match(next, /exit "\$migration_status"/, "non-quota migration errors must still fail");
});

test("all staging secret, deploy and runtime steps are gated after a quota skip", () => {
  const migration = workflow.indexOf("- name: Apply all pending migrations to isolated staging D1");
  const later = workflow.slice(migration);
  const steps = [...later.matchAll(/^      - name: (.+)$/gm)];
  assert.ok(steps.length > 1, "post-migration staging steps must exist");
  for (const step of steps.slice(1)) {
    const start = step.index;
    const end = steps.find(item => item.index > start)?.index ?? later.length;
    const block = later.slice(start, end);
    assert.match(block, /steps\.staging_migrations\.outputs\.status != 'quota_skipped'/,
      "post-migration step must be skipped when remote migration is quota-blocked: " + step[1]);
  }
});

test("staging verifies the Admin-only OAG endpoint rejects anonymous traveler requests", () => {
  const start = workflow.indexOf("- name: Verify public schedule endpoint keeps restricted OAG data private");
  const end = workflow.indexOf("- name: Smoke test partner application validation without D1", start);
  assert.ok(start >= 0 && end > start, "public schedule safety smoke must exist");
  const block = workflow.slice(start, end);
  assert.match(block, /api\/aviation\/oag-flights/);
  assert.match(block, /anonymousAdminRoute\.status !== 403/);
  assert.match(block, /Admin-only OAG endpoint must reject anonymous travelers/);
});

test("OAG authentication blockers remain visible but do not stop independent staging smoke checks", () => {
  const start = workflow.indexOf("- name: Verify live OAG Flight Info v2 schedule through authenticated Admin staging route");
  const end = workflow.indexOf("- name: Smoke test staging API", start);
  assert.ok(start >= 0 && end > start, "authenticated OAG staging smoke must exist");
  const block = workflow.slice(start, end);
  assert.match(block, /continue-on-error: true/);
  assert.match(block, /BLOCKED, NOT PASSED/);
  assert.match(block, /OAG_AUTHENTICATION_FAILED/);
});
