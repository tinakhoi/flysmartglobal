import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
function route(start, end) {
  const i=source.indexOf(start), j=source.indexOf(end,i);
  assert.notEqual(i,-1,`missing route ${start}`);
  assert.notEqual(j,-1,`missing boundary ${end}`);
  return source.slice(i,j);
}

test("aviation provider catalogue exposes readiness only and keeps credentials server-side",()=>{
  const r=route('if(path==="/api/aviation/providers"&&method==="GET")','if(path==="/api/aviation/schedule-provider-status"&&method==="GET")');
  assert.match(r,/isOagSubscriptionConfigured\(env\)/);
  assert.match(r,/isFlightAwareCommercialScheduleEnabled\(env\)/);
  assert.match(r,/FLIGHTBYTE_API_KEY/);
  assert.match(r,/FLIGHTBYTE_WEBHOOK_SECRET/);
  assert.match(r,/try\{await env\.DB\.prepare/);
  assert.match(r,/supportsSchedules:true/);
  assert.match(r,/supportsFlightStatus:true/);
  assert.match(r,/seatInventory:false/);
  assert.match(r,/commercialLicenseRequired:true/);
  assert.doesNotMatch(r,/env\.(?:OAG_SUBSCRIPTION_KEY|FLIGHTAWARE_API_KEY)\s*[,}]/);
});

test("schedule provider status separates OAG credentials from public redistribution approval",()=>{
  const r=route('if(path==="/api/aviation/schedule-provider-status"&&method==="GET")','// OAG Flight Info v2 is the primary schedules/status source.');
  assert.match(r,/oagCredentialConfigured=isOagSubscriptionConfigured\(env\)/);
  assert.match(r,/oagPublicConfigured=oagCredentialConfigured&&isOagPublicRedistributionApproved\(env\)/);
  assert.match(r,/configured=oagPublicConfigured\|\|flightAwareConfigured/);
  assert.match(r,/primaryConfigured:oagPublicConfigured/);
  assert.match(r,/credentialConfigured:oagCredentialConfigured/);
  assert.match(r,/publicRedistributionApproved:oagPublicConfigured/);
  assert.match(r,/configured OAG credential is not public redistribution permission/);
  assert.doesNotMatch(r,/OAG_SUBSCRIPTION_KEY\s*:/);
});
