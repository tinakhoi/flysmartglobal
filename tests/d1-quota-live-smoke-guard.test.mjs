import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/validate-site.yml", import.meta.url), "utf8");
const start = workflow.indexOf('      - name: Verify Global Visa Intelligence through the matching Pages preview API bridge');
const end = workflow.indexOf('      - name: ', start + 10);
assert.ok(start >= 0 && end > start, "Pages Preview visa API verification step must exist");
const step = workflow.slice(start, end);

test("live visa smoke stops immediately on the explicit D1 daily row-read quota response", () => {
  assert.ok(step.includes('body?.code === "D1_DAILY_ROW_READ_LIMIT"'));
  assert.ok(step.includes('throw new Error(path + " blocked by exhausted staging D1 daily row-read quota'));
  assert.ok(step.includes("BLOCKED, NOT PASSED"));
  assert.ok(step.includes("staging D1 daily read quota resets"));
  assert.ok(step.includes("attempt <= 3"), "Only bounded transient propagation retries are allowed.");
});

test("non-quota failures remain hard failures and are not mislabeled as quota skips", () => {
  assert.ok(step.includes("lastStatus === 429 || (response && ![404, 502, 503, 504].includes(lastStatus))"));
  assert.ok(step.includes("returned a non-retryable API error"));
  assert.ok(step.includes("failed through Pages preview: HTTP"));
  assert.ok(step.includes("if (!/D1_DAILY_ROW_READ_LIMIT"));
});
