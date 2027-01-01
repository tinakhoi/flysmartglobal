import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../../.github/workflows/deploy-flysmartglobal-connect-preview.yml", import.meta.url),
  "utf8"
);

test("Connect Preview detects only known D1 daily row-read quota failures", () => {
  assert.match(workflow, /code\\[\\[:space:\\]\\]\\*7500/);
  assert.match(workflow, /D1_DAILY_ROW_READ_LIMIT/);
  assert.match(workflow, /daily row\\[- \\]read/);
  assert.match(workflow, /exit "\$STATUS"/);
});

test("Connect Preview never deploys or mutates runtime secrets after a quota-blocked migration", () => {
  assert.match(workflow, /echo "result=quota_blocked" >> "\$GITHUB_OUTPUT"/);
  assert.match(workflow, /id: connect_migrations/);
  const gatedSteps = [
    "Create isolated Worker deployment",
    "Configure Connect Preview runtime secrets",
    "Verify anonymous registration endpoint is reachable"
  ];
  for (const name of gatedSteps) {
    const index = workflow.indexOf("- name: " + name);
    assert.notEqual(index, -1, "missing workflow step: " + name);
    assert.match(workflow.slice(index, index + 220), /if: steps\\.connect_migrations\\.outputs\\.result == 'applied'/);
  }
});
