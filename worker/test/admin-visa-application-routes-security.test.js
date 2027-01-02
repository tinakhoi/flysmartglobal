import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

function block(marker, nextMarker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "missing route: " + marker);
  const end = nextMarker ? source.indexOf(nextMarker, start + marker.length) : -1;
  return source.slice(start, end < 0 ? start + 20000 : end);
}

test("admin visa office and application route reads are role-gated and bounded", () => {
  const offices = block('if(path==="/api/admin/visa/application-offices"&&method==="GET")');
  const routes = block('if(path==="/api/admin/visa/application-routes"&&method==="GET")');
  for (const [name, handler] of [["offices", offices], ["routes", routes]]) {
    assert.match(handler, /!user\|\|!\["admin","super_admin"\]\.includes\(user\.role\)/, name + " GET must require admin role");
    assert.match(handler, /LIMIT (300|500)/, name + " GET must have a hard result cap");
  }
});

test("admin visa office creation validates official HTTPS provenance and creates a draft", () => {
  const handler = block('if(path==="/api/admin/visa/application-offices"&&method==="POST")','if(path==="/api/admin/visa/application-routes"&&method==="POST")');
  assert.match(handler, /!user\|\|!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(handler, /safeVisaHttps\(b\.sourceUrl\)/);
  assert.match(handler, /validDate\(b\.effectiveFrom\)/);
  assert.match(handler, /status:"draft"/);
  assert.match(handler, /visa_application_office_versions/);
  assert.match(handler, /status:"draft"/);
  assert.doesNotMatch(handler, /status:"verified"/);
});

test("admin visa route creation validates profile scope, authority and source before persistence", () => {
  const handler = block('if(path==="/api/admin/visa/application-routes"&&method==="POST")','const visaAppRouteId=');
  assert.match(handler, /!user\|\|!\["admin","super_admin"\]\.includes\(user\.role\)/);
  assert.match(handler, /safeVisaHttps\(b\.authorityUrl\)/);
  assert.match(handler, /safeVisaHttps\(b\.sourceUrl\)/);
  assert.match(handler, /validDate\(b\.effectiveFrom\)/);
  assert.match(handler, /visa_application_route_versions/);
  assert.match(handler, /status:"draft"/);
  assert.doesNotMatch(handler, /status:"verified"/);
});

test("admin visa office and route endpoints enforce fail-closed per-admin rate limits", () => {
  assert.match(source, /async function adminVisaRateLimitResponse\(env,user,scope,limit,headers\)/);
  assert.match(source, /admin-visa\|"\+scope\+"\|"\+user\.id/);
  assert.match(source, /attempted_at>datetime\('now','-1 minute'\)\)<\d+/);
  assert.match(source, /temporarily unavailable\. No data was read or changed\./);
  const cases = [
    ['application-offices"&&method==="GET"', 'offices-read', 30],
    ['application-routes"&&method==="GET"', 'routes-read', 30],
    ['application-offices"&&method==="POST"', 'offices-write', 10],
    ['application-routes"&&method==="POST"', 'routes-write', 10],
    ['if(/^[0-9a-fA-F-]{36}$/.test(visaAppRouteId)&&method==="POST"){', 'route-review', 10],
    ['if(/^[0-9a-fA-F-]{36}$/.test(visaAppOfficeId)&&method==="POST"){', 'office-review', 10],
  ];
  for (const [marker, scope, limit] of cases) {
    const handler = block('if(path==="/api/admin/visa/' + marker + ')');
    assert.match(handler, new RegExp('adminVisaRateLimitResponse\\(env,user,"' + scope + '",' + limit + ',headers\\)'), scope + ' must be rate limited');
    assert.match(handler, /if\(rateLimitResponse\)return rateLimitResponse/);
  }
  const routeReview = source.slice(source.indexOf('if(/^[0-9a-fA-F-]{36}$/.test(visaAppRouteId)&&method==="POST"){'), source.indexOf('const visaAppOfficeId='));
  const officeReviewStart = source.indexOf('if(/^[0-9a-fA-F-]{36}$/.test(visaAppOfficeId)&&method==="POST"){');
  const officeReviewEnd = source.indexOf('\\n  if(', officeReviewStart + 1);
  const officeReview = source.slice(officeReviewStart, officeReviewEnd < 0 ? officeReviewStart + 9000 : officeReviewEnd);
  assert.match(routeReview, /adminVisaRateLimitResponse\(env,user,"route-review",10,headers\)/);
  assert.match(officeReview, /adminVisaRateLimitResponse\(env,user,"office-review",10,headers\)/);
  assert.equal((routeReview.match(/const rateLimitResponse=/g)||[]).length, 1, "route review must declare one rate-limit response");
  assert.equal((officeReview.match(/const rateLimitResponse=/g)||[]).length, 1, "office review must declare one rate-limit response");
});

test("admin visa office and application route review mutations enforce fail-closed rate limits", () => {
  const routeReview = block("const visaAppRouteId=", "const visaAppOfficeId=");
  const officeReview = block("const visaAppOfficeId=");
  for (const [name, handler, scope] of [
    ["route review", routeReview, "routes-review"],
    ["office review", officeReview, "offices-review"],
  ]) {
    assert.match(handler, /!user\\|\\|!\\["admin","super_admin"\\]\\.includes\\(user\\.role\\)/, name + " must require admin role");
    assert.ok(handler.includes('adminVisaRateLimitResponse(env,user,"' + scope + '",10,headers)'), name + " must be limited to 10/min per admin");
    assert.match(handler, /if\\(rateLimitResponse\\)return rateLimitResponse/, name + " must fail closed when the limiter is unavailable");
  }
});
