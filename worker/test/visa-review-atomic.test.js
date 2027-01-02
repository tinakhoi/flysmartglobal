import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("visa rule, application route and consular office review writes are atomic", async () => {
  const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const ruleStart = source.indexOf('const visaRuleReview=path.match(');
  const ruleEnd = source.indexOf("// Non-custodial wallet account directory", ruleStart);
  assert.ok(ruleStart >= 0 && ruleEnd > ruleStart, "visa-rule review handler must exist");
  const ruleHandler = source.slice(ruleStart, ruleEnd);
  assert.match(ruleHandler, /env\.DB\.batch\(\[/);
  assert.match(ruleHandler, /INSERT INTO visa_rule_versions\([\s\S]*?\) SELECT/);
  assert.match(ruleHandler, /INSERT INTO audit_logs\([\s\S]*?\) SELECT/);
  assert.match(ruleHandler, /ruleReviewResults\.some\(result=>Number\(result\?\.meta\?\.changes\|\|0\)!==1\)/);
  assert.doesNotMatch(ruleHandler, /await env\.DB\.prepare\("INSERT INTO visa_rule_versions[^"]*VALUES/);

  const routeStart = source.indexOf('const visaAppRouteId=');
  const userDeclaration = source.indexOf("const user=await currentUser(request,env);");
  const routeEnd = source.indexOf("// Explicit opt-in: save only a minimal visa-readiness summary", routeStart);
  assert.ok(routeStart > userDeclaration && routeEnd > routeStart, "application-route and office review handlers must run after session resolution");
  const filingHandler = source.slice(routeStart, routeEnd);
  for (const [table, resultName] of [
    ["visa_application_route_versions", "routeReviewResults"],
    ["visa_application_office_versions", "officeReviewResults"],
  ]) {
    assert.match(filingHandler, new RegExp("env\\.DB\\.batch\\(\\["));
    assert.ok(filingHandler.includes("INSERT INTO " + table + "("), table + " version history must be written");
    assert.ok(filingHandler.includes(resultName + ".some("), table + " batch result must be checked");
  }
  assert.match(filingHandler, /INSERT INTO audit_logs\([\s\S]*?\) SELECT/);
  assert.doesNotMatch(filingHandler, /await env\.DB\.prepare\("INSERT INTO visa_application_(?:route|office)_versions[^"]*VALUES/);
});
