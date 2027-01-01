import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/validate-site.yml", import.meta.url),
  "utf8"
);
const start = workflow.indexOf("      - name: Verify Global Visa Intelligence through the matching Pages preview API bridge");
const end = workflow.indexOf("      - name: Verify Cloudflare Workers AI language catalogue through Pages preview API bridge");
assert.ok(start >= 0 && end > start, "visa API smoke step must exist");
const step = workflow.slice(start, end);

test("live visa smoke stops immediately and explicitly on the known D1 daily quota response", () => {
  assert.ok(step.includes('response.status === 503 && body?.code === "D1_DAILY_ROW_READ_LIMIT"'));
  assert.ok(step.includes("process.exit(0)"));
  assert.ok(step.includes("No repeated probes will be sent"));
});

test("non-quota HTTP failures remain failures after bounded retries", () => {
  assert.ok(step.includes("attempt <= 30"));
  assert.ok(step.includes('throw new Error(path + " failed through Pages preview: HTTP "'));
});
