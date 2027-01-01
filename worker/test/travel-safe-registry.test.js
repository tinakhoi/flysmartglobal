import test from "node:test";
import assert from "node:assert/strict";
import { reviewTravelSafeRegistry, travelSafeEvidenceUrlIsValid } from "../src/travel-safe-registry.js";
function fakeDb(records = {}) {
  const calls=[];
  return {calls,prepare(sql){return {bind(...args){return {
    first:async()=>sql.includes("travel_safe_licenses")&&sql.includes("review_status")?records.license||null:records.record||null,
    run:async()=>{calls.push({sql,args});return {success:true}}
  }}}}};
}
const approvedLicenseRights={commercial_use:true,storage_allowed:true,modification_allowed:true,redistribution_allowed:true,attribution_required:true,share_alike_required:true};
test("approval requires HTTPS evidence and a meaningful review note",async()=>{
 const env={DB:fakeDb({record:{id:"lic-1",rights_json:JSON.stringify(approvedLicenseRights)}})};
 const result=await reviewTravelSafeRegistry(env,{id:"admin-1",role:"super_admin"},{kind:"license",id:"lic-1",decision:"approve",evidenceUrl:"http://example.com",note:"Reviewed"});
 assert.equal(result.ok,false); assert.equal(result.status,400); assert.equal(env.DB.calls.length,0);
});
test("only super admin can approve publication",async()=>{
 const result=await reviewTravelSafeRegistry({DB:fakeDb({record:{id:"src-1"}})},{id:"admin-1",role:"admin"},{kind:"source",id:"src-1",decision:"approve",evidenceUrl:"https://example.gov/terms",note:"Reviewed the official terms and confirmed redistribution rights."});
 assert.equal(result.status,403);
});
test("licence approval requires explicit commercial and redistribution rights",async()=>{
 const env={DB:fakeDb({record:{id:"lic-1",rights_json:JSON.stringify({...approvedLicenseRights,redistribution_allowed:null})}})};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",decision:"approve",evidenceUrl:"https://example.org/license",note:"Reviewed official licence terms and confirmed the applicable reuse permissions."});
 assert.equal(result.status,409); assert.equal(env.DB.calls.length,0);
});
test("approved licences are updated and audited with evidence",async()=>{
 const env={DB:fakeDb({record:{id:"lic-1",rights_json:JSON.stringify(approvedLicenseRights)}})};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",decision:"approve",evidenceUrl:"https://example.org/license",note:"Reviewed official licence terms and confirmed the applicable reuse permissions."});
 assert.equal(result.ok,true); assert.equal(result.status,"approved"); assert.equal(env.DB.calls.length,2);
 assert.match(env.DB.calls[0].sql,/UPDATE travel_safe_licenses/); assert.match(env.DB.calls[1].sql,/travel_safe_registry_audit/);
});
test("source approval requires its linked licence to be approved",async()=>{
 const env={DB:fakeDb({record:{id:"src-1",license_id:"lic-1"},license:{review_status:"pending"}})};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"source",id:"src-1",decision:"approve",evidenceUrl:"https://example.gov/source",note:"Reviewed the official source scope and content."});
 assert.equal(result.status,409); assert.equal(env.DB.calls.length,0);
});
test("unknown records are rejected and non-super-admin cannot suspend",async()=>{
 const missing=await reviewTravelSafeRegistry({DB:fakeDb({})},{id:"root-1",role:"super_admin"},{kind:"source",id:"missing",decision:"needs_review",note:""});
 assert.equal(missing.status,404);
 const denied=await reviewTravelSafeRegistry({DB:fakeDb({record:{id:"src-1"}})},{id:"admin-1",role:"admin"},{kind:"source",id:"src-1",decision:"suspend"});
 assert.equal(denied.status,403);
});
test("evidence URLs reject unsafe schemes and credentials",()=>{
 assert.equal(travelSafeEvidenceUrlIsValid("https://example.gov/terms"),true);
 assert.equal(travelSafeEvidenceUrlIsValid("javascript:alert(1)"),false);
 assert.equal(travelSafeEvidenceUrlIsValid("https://user:pass@example.gov"),false);
});
