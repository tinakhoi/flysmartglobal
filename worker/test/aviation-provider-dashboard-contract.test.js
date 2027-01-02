import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const html = await readFile(new URL("../../admin/index.html", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../../admin/dashboard.js", import.meta.url), "utf8");

function block(start,end){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  assert.notEqual(i,-1,`missing route marker: ${start}`);
  assert.notEqual(j,-1,`missing route boundary: ${end}`);
  return source.slice(i,j);
}

test("aviation provider catalogue exposes local free-tier guards and never exposes secrets",()=>{
  const r=block('if(path==="/api/aviation/providers"&&method==="GET")','if(path==="/api/aviation/schedule-provider-status"&&method==="GET")');
  assert.match(r,/lookupsPerMonth:120/);
  assert.match(r,/watchedFlightsPerMonth:3/);
  assert.match(r,/lookupsPerIpPerMinute:20/);
  assert.match(r,/uncachedRequestsPerIpPerMinute:30/);
  assert.match(r,/cacheTtlSeconds:900/);
  assert.match(r,/requestsPerIpPerMinute:60/);
  assert.match(r,/liveProviderVerification:"not_probed"/);
  assert.match(r,/emailDelivery:/);
  assert.match(r,/affiliatePostbacks:/);
  assert.match(r,/general_search_and_news_only_not_official_legal_source_verification/);
  assert.doesNotMatch(r,/OAG_SUBSCRIPTION_KEY\s*:/);
  assert.doesNotMatch(r,/FLIGHTAWARE_API_KEY\s*:/);
  assert.doesNotMatch(r,/FLIGHTBYTE_API_KEY\s*:/);
});

test("Admin dashboard displays provider configuration, local limits and separate live verification",()=>{
  assert.match(html,/providerHealthCard/);
  assert.match(html,/providerStatusTable/);
  assert.match(dashboard,/api\("\/api\/aviation\/providers"\)/);
  assert.match(dashboard,/api\("\/api\/aviation\/schedule-provider-status"\)/);
  assert.match(dashboard,/Live provider not probed/);
  assert.match(dashboard,/credentialConfigured/);
  assert.match(dashboard,/publicRedistributionApproved/);
  assert.match(dashboard,/Admin-only; redistribution not approved/);
  assert.match(dashboard,/lookupsPerMonth\|\|120/);
  assert.match(dashboard,/watchedFlightsPerMonth\|\|3/);
  assert.match(source,/A configured OAG credential is not public redistribution permission/);
});
