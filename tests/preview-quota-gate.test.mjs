import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/validate-site.yml", import.meta.url), "utf8");
const start = workflow.indexOf('      - name: Verify Global Visa Intelligence through the matching Pages preview API bridge');
const end = workflow.indexOf('      - name: ', start + 10);
assert.ok(start >= 0 && end > start, "Pages Preview visa API verification step must exist");
const step = workflow.slice(start, end);

test("Pages Preview visa API smoke stops immediately on D1 daily row-read quota exhaustion", () => {
  assert.match(step, /body\?\.code === "D1_DAILY_ROW_READ_LIMIT"/);
  assert.match(step, /throw new Error\(path \+ " blocked by exhausted staging D1 daily row-read quota/);
  assert.match(step, /attempt <= 3/, "Transient propagation retries must be bounded to three attempts.");
  assert.doesNotMatch(step, /attempt <= 120/, "Never poll a D1 quota failure for four minutes.");
});
