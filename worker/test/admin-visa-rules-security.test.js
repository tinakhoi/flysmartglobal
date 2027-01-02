import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
function block(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.notEqual(from, -1, `missing route marker: ${start}`);
  assert.notEqual(to, -1, `missing route boundary: ${end}`);
  return source.slice(from, to);
}

test("admin visa rule listing is restricted to administrators and hard capped", () => {
  const route = block('if(path==="/api/admin/visa/rules"&&method==="GET")', 'if(path==="/api/admin/visa/rules"&&method==="POST")');
  assert.match(route, /!user\|\|!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /ORDER BY updated_at DESC LIMIT 300/);
  assert.doesNotMatch(route, /SELECT \*/);
});

test("new visa rules are validated and always created as drafts with version snapshots", () => {
  const route = block('if(path==="/api/admin/visa/rules"&&method==="POST")', 'const visaRuleReview=');
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /validDate\(b\.effectiveFrom\)/);
  assert.match(route, /b\.sourceUrl\.startsWith\("https:\/\/"\)/);
  assert.match(route, /VALUES\(\?,\?,'draft'/);
  assert.match(route, /INSERT INTO visa_rule_versions/);
  assert.match(route, /Draft created/);
  assert.doesNotMatch(route, /status\s*=\s*["']verified["']/);
});

test("visa rule verification requires human review and matching verified official-source evidence", () => {
  const route = block('const visaRuleReview=', '// Non-custodial wallet account directory');
  assert.match(route, /\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(route, /sourceReviewed!==true/);
  assert.match(route, /verificationNote\.trim\(\)\.length<20/);
  assert.match(route, /hasVerifiedLegalSource\(env,rule\.source_url,rule\.destination_country/);
  assert.match(route, /verification_evidence_url IS NOT NULL/);
  assert.match(route, /verification_checked_by IS NOT NULL/);
  assert.match(route, /env\.DB\.batch\(/);
  assert.match(route, /visa_rule_versions/);
  assert.match(route, /visa\.rule\.reviewed/);
  assert.match(route, /could not be committed atomically/);
});
