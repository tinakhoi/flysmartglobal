import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow=readFileSync(new URL("../.github/workflows/validate-site.yml",import.meta.url),"utf8");
const start=workflow.indexOf("- name: Verify Global Visa Intelligence through the matching Pages preview API bridge");
const end=workflow.indexOf("- name: Verify Cloudflare Workers AI language catalogue through Pages preview API bridge",start);
assert.ok(start>=0&&end>start,"Global Visa Intelligence Preview gate must exist");
const gate=workflow.slice(start,end);

test("D1 daily row-read exhaustion is recorded as BLOCKED and skipped without retry",()=>{
 const quota=gate.indexOf('body?.code === "D1_DAILY_ROW_READ_LIMIT"');
 const response=gate.indexOf("const response = await fetch(base + path");
 const retryDelay=gate.indexOf("await new Promise(resolve => setTimeout(resolve, 2000))");
 assert.ok(quota>=0,"The exact D1 quota code must be recognized");
 assert.ok(quota>response&&quota<retryDelay,"Quota detection must run immediately after parsing each response and before any retry delay");
 assert.match(gate,/::warning::BLOCKED: D1 daily row-read quota is exhausted/);
 assert.match(gate,/process\.exit\(0\)/,"Stop this quota-blocked probe and allow later independent workflow steps to continue");
});
