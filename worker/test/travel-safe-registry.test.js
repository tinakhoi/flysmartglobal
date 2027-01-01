import test from "node:test";
import assert from "node:assert/strict";
import { reviewTravelSafeRegistry, travelSafeEvidenceUrlIsValid } from "../src/travel-safe-registry.js";

function fakeDb({record=true, licenseApproved=true, rights=true}={}) {
  const calls=[];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            first: async () => {
              if (!record) return null;
              if (sql.includes("SELECT * FROM travel_safe_licenses")) {
                return {id:args[0],rights_json:JSON.stringify({
                  commercial_use:rights,
                  storage_allowed:rights,
                  modification_allowed:rights,
                  redistribution_allowed:rights
                })};
              }
              if (sql.includes("SELECT * FROM travel_safe_sources")) return {id:args[0],license_id:"lic-1"};
              if (sql.includes("SELECT review_status FROM travel_safe_licenses")) return {review_status:licenseApproved?"approved":"pending"};
              return {id:args[0]};
            },
            run: async () => {
              calls.push({sql,args});
              return {success:true,meta:{changes:1}};
            }
          };
        }
      };
    }
  };
}

const approval={decision:"approve",evidenceUrl:"https://example.gov/terms",note:"Reviewed official terms and confirmed the applicable reuse and redistribution permissions."};

test("approval requires HTTPS evidence and a meaningful review note",async()=>{
 const env={DB:fakeDb()};
 const result=await reviewTravelSafeRegistry(env,{id:"admin-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval,evidenceUrl:"http://example.com",note:"Reviewed"});
 assert.equal(result.ok,false); assert.equal(result.status,400); assert.equal(env.DB.calls.length,0);
});
test("only super admin can approve publication",async()=>{
 const result=await reviewTravelSafeRegistry({DB:fakeDb()},{id:"admin-1",role:"admin"},{kind:"source",id:"src-1",...approval});
 assert.equal(result.status,403);
});
test("licence approval is blocked unless all redistribution rights are explicitly true",async()=>{
 const result=await reviewTravelSafeRegistry({DB:fakeDb({rights:false})},{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
 assert.equal(result.status,409);
});
test("approved licence is updated and audited with evidence",async()=>{
 const env={DB:fakeDb()};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"license",id:"lic-1",...approval});
 assert.equal(result.ok,true); assert.equal(result.status,"approved"); assert.equal(env.DB.calls.length,2);
 assert.match(env.DB.calls[0].sql,/UPDATE travel_safe_licenses/); assert.match(env.DB.calls[1].sql,/travel_safe_registry_audit/);
});
test("source approval requires a linked approved licence",async()=>{
 const env={DB:fakeDb({licenseApproved:false})};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"source",id:"src-1",...approval});
 assert.equal(result.status,409); assert.equal(env.DB.calls.length,0);
});
test("source with an approved licence can be approved and audited",async()=>{
 const env={DB:fakeDb()};
 const result=await reviewTravelSafeRegistry(env,{id:"root-1",role:"super_admin"},{kind:"source",id:"src-1",...approval});
 assert.equal(result.ok,true); assert.equal(result.status,"approved"); assert.equal(env.DB.calls.length,2);
 assert.match(env.DB.calls[0].sql,/UPDATE travel_safe_sources/);
});
test("unknown records are rejected and non-super-admin cannot suspend",async()=>{
 const missing=await reviewTravelSafeRegistry({DB:fakeDb({record:false})},{id:"root-1",role:"super_admin"},{kind:"source",id:"missing",decision:"needs_review",note:""});
 assert.equal(missing.status,404);
 const denied=await reviewTravelSafeRegistry({DB:fakeDb()},{id:"admin-1",role:"admin"},{kind:"source",id:"src-1",decision:"suspend"});
 assert.equal(denied.status,403);
});
test("evidence URLs reject unsafe schemes and credentials",()=>{
 assert.equal(travelSafeEvidenceUrlIsValid("https://example.gov/terms"),true);
 assert.equal(travelSafeEvidenceUrlIsValid("javascript:alert(1)"),false);
 assert.equal(travelSafeEvidenceUrlIsValid("https://user:pass@example.gov"),false);
});
