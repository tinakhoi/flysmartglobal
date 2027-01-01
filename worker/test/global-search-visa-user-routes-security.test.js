import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
function block(start,end){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  assert.notEqual(i,-1,`missing route marker: ${start}`);
  assert.notEqual(j,-1,`missing route boundary: ${end}`);
  return source.slice(i,j);
}

test("global news is a bounded read-only feed and explicitly remains unverified",()=>{
  const r=block('if(path==="/api/global-news"&&method==="GET")','if(path==="/api/global-search"&&method==="POST")');
  assert.match(r,/Math\.max\(1,Math\.min\(50/);
  assert.match(r,/q\.topic='news'/);
  assert.match(r,/LIMIT \?/);
  assert.match(r,/verifiedOfficial:false/);
  assert.doesNotMatch(r,/INSERT|UPDATE|DELETE/);
});

test("global search validates bounded inputs and rate-limits before storing queries",()=>{
  const r=block('if(path==="/api/global-search"&&method==="POST")','if((path==="/api/chat"||path==="/api/destination/intelligence")&&method==="POST")');
  assert.match(r,/keyword\.length<2/);
  assert.match(r,/slice\(0,240\)/);
  assert.match(r,/\^\[A-Z\]\{2\}\$/);
  assert.match(r,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE[\s\S]*?julianday\(attempted_at\)>julianday\('now','-1 minute'\)\)<10/);
  assert.match(r,/Number\(rateClaim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.ok(r.indexOf("rateClaim?.meta?.changes")<r.indexOf("INSERT INTO global_search_queries"));
  assert.match(r,/attempt<=3/);
  assert.match(r,/u\.protocol!=="https:"/);
  assert.match(r,/verifiedOfficial:false/);
});

test("destination intelligence has bounded input, rate limiting and private no-store responses",()=>{
  const r=block('if((path==="/api/chat"||path==="/api/destination/intelligence")&&method==="POST")','if(path==="/api/visa/assistant"&&method==="POST")');
  assert.match(r,/payload\|\|typeof payload!=="object"\|\|Array\.isArray\(payload\)/);
  assert.match(r,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE[\s\S]*?julianday\(attempted_at\)>julianday\('now','-1 minute'\)\)<8/);
  assert.match(r,/travelIntelligenceLocalRate/);
  assert.match(r,/Cache-Control":"no-store/);
  assert.match(r,/ai_share_consent_at IS NOT NULL/);
  assert.match(r,/path==="\/api\/chat"/);
});

test("visa readiness reports require authentication and filter every read by owning user",()=>{
  const r=block('if(path==="/api/visa/reports"&&method==="GET")','if(path==="/api/visa/reports"&&method==="POST")');
  assert.match(r,/if\(!user\)return fail\("Authentication required\.",401\)/);
  assert.match(r,/WHERE r\.user_id=\?/);
  assert.match(r,/bind\(user\.id\)/);
  assert.match(r,/LIMIT 50/);
});

test("visa change alerts require authentication and filter every read by owning user",()=>{
  const r=block('if(path==="/api/visa/alerts"&&method==="GET")','const visaAlertRead=');
  assert.match(r,/if\(!user\)return fail\("Authentication required\.",401\)/);
  assert.match(r,/WHERE a\.user_id=\?/);
  assert.match(r,/bind\(user\.id\)/);
  assert.match(r,/LIMIT 100/);
});
