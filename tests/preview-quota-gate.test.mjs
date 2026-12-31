import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/validate-site.yml", import.meta.url), "utf8");

test("Step 5.1 Preview smoke stops immediately on D1 daily row-read quota exhaustion", () => {
  const start = workflow.indexOf("id: visa_preview_api");
  const end = workflow.indexOf("const syncDiagnostics =", start);
  assert.ok(start >= 0 && end > start, "Visa Preview API gate must be present");
  const gate = workflow.slice(start, end);
  assert.ok(gate.includes('body?.code === "D1_DAILY_ROW_READ_LIMIT"'));
  assert.ok(gate.includes("return null"), "Quota exhaustion must exit the live coverage probe without retry");
  assert.ok(gate.includes("visa_api_acceptance=blocked"), "Quota exhaustion must be recorded as BLOCKED, not passed");
  assert.ok(gate.includes("attempt <= 3"), "Only a small bounded retry is allowed for transient propagation failures");
  assert.ok(!gate.includes("attempt <= 30"), "Do not repeat live D1 requests 30 times");
});
