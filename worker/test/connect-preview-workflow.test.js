import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../../.github/workflows/deploy-flysmartglobal-connect-preview.yml", import.meta.url),
  "utf8"
);

test("Connect Preview detects only known D1 daily row-read quota failures", () => {
  assert.ok(workflow.includes("code[[:space:]]*7500"));
  assert.ok(workflow.includes("D1_DAILY_ROW_READ_LIMIT"));
  assert.ok(workflow.includes("daily row[- ]read"));
  assert.ok(workflow.includes('exit "$STATUS"'));
});

test("Connect Preview never deploys or mutates runtime secrets after a quota-blocked migration", () => {
  assert.ok(workflow.includes('echo "result=quota_blocked" >> "$GITHUB_OUTPUT"'));
  assert.ok(workflow.includes("id: connect_migrations"));
  const gatedSteps = [
    "Create isolated Worker deployment",
    "Configure Connect Preview runtime secrets",
    "Verify anonymous registration endpoint is reachable"
  ];
  for (const name of gatedSteps) {
    const index = workflow.indexOf("- name: " + name);
    assert.notEqual(index, -1, "missing workflow step: " + name);
    assert.ok(
      workflow.slice(index, index + 220).includes("if: steps.connect_migrations.outputs.result == 'applied'"),
      "step must be gated on a successful migration: " + name
    );
  }
});
