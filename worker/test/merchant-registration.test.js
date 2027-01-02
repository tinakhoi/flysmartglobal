import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleMerchantRegistrationRoutes } from "../src/merchant-registration.js";

const APP_ID = "00000000-0000-4000-8000-000000000001";
const BUSINESS_ID = "00000000-0000-4000-8000-000000000002";

function makeEnv({role="super_admin",appStatus="submitted",documents={registration_count:1,identity_count:1},batchChanges=[1,1]}={}) {
  const statements=[];
  const env={DB:{
    prepare(sql) {
      const statement={sql,params:[],bind(...params){this.params=params;return this;},
        async first() {
          statements.push({kind:"first",sql,params:this.params});
          if(sql.includes("SELECT id,business_id,status FROM business_applications"))return {id:APP_ID,business_id:BUSINESS_ID,status:appStatus};
          if(sql.includes("SELECT id,status FROM business_applications WHERE business_id=?"))return {id:APP_ID,status:appStatus};
          if(sql.includes("COUNT(DISTINCT CASE"))return documents;
          if(sql.includes("SELECT member_role,status FROM business_members"))return {member_role:"owner",status:"active"};
          return null;
        },
        async run(){statements.push({kind:"run",sql,params:this.params});return {meta:{changes:1}};}
      };
      return statement;
    },
    async batch(items) {
      statements.push({kind:"batch",items:items.map(item=>({sql:item.sql,params:item.params}))});
      return batchChanges.map(changes=>({meta:{changes}}));
    }
  }};
  return {env,statements,user:{id:"reviewer-1",email:"reviewer@example.test",role}};
}
function request(path,body) {
  return new Request("https://flysmartglobal.pages.dev"+path,{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify(body)
  });
}
const reviewPath="/api/admin/merchant-applications/"+APP_ID+"/review";

test("merchant final approval requires Super Admin and clean registration plus identity evidence",async()=>{
  const ordinary=makeEnv({role:"admin"});
  const denied=await handleMerchantRegistrationRoutes({request:request(reviewPath,{status:"approved",reason:"Reviewed documents."}),env:ordinary.env,path:reviewPath,method:"POST",user:ordinary.user,headers:{}});
  assert.equal(denied.status,403);
  assert.equal(ordinary.statements.length,0,"ordinary admin must be rejected before database review reads");

  const missingDocs=makeEnv({documents:{registration_count:0,identity_count:1}});
  const blocked=await handleMerchantRegistrationRoutes({request:request(reviewPath,{status:"approved",reason:"Reviewed documents."}),env:missingDocs.env,path:reviewPath,method:"POST",user:missingDocs.user,headers:{}});
  assert.equal(blocked.status,409);
  assert.equal(missingDocs.statements.some(item=>item.kind==="batch"),false,"approval must not write without clean required evidence");
});

test("merchant application review uses compare-and-set status and audits only a winning transition",async()=>{
  const success=makeEnv();
  const response=await handleMerchantRegistrationRoutes({request:request(reviewPath,{status:"approved",reason:"Official registration and owner identity checked."}),env:success.env,path:reviewPath,method:"POST",user:success.user,headers:{}});
  assert.equal(response.status,200);
  const batch=success.statements.find(item=>item.kind==="batch");
  assert.ok(batch);
  assert.match(batch.items[0].sql,/WHERE id=\? AND status=\?/,"application update must compare the previously read state");
  assert.match(batch.items[1].sql,/EXISTS \(SELECT 1 FROM business_applications WHERE id=\? AND status=\?\)/,"business state must follow the winning application transition");
  assert.ok(success.statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO business_application_events")));
  assert.ok(success.statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));

  const stale=makeEnv({batchChanges:[0,0]});
  const conflict=await handleMerchantRegistrationRoutes({request:request(reviewPath,{status:"approved",reason:"Duplicate concurrent review."}),env:stale.env,path:reviewPath,method:"POST",user:stale.user,headers:{}});
  assert.equal(conflict.status,409,"a stale reviewer must reload instead of overwriting a concurrent decision");
  assert.equal(stale.statements.some(item=>item.kind==="run"&&/INSERT INTO (business_application_events|audit_logs)/.test(item.sql)),false,"losing concurrent review must not create duplicate events or audit entries");
});

test("merchant submission also compares the draft status before recording submission",async()=>{
  const env=makeEnv({appStatus:"draft",batchChanges:[0,0]});
  const path="/api/merchant/businesses/"+BUSINESS_ID+"/submit";
  const response=await handleMerchantRegistrationRoutes({request:request(path,{}),env:env.env,path,method:"POST",user:env.user,headers:{}});
  assert.equal(response.status,409);
  const batch=env.statements.find(item=>item.kind==="batch");
  assert.match(batch.items[0].sql,/WHERE id=\? AND status=\?/);
  assert.equal(env.statements.some(item=>item.kind==="run"&&/INSERT INTO (business_application_events|audit_logs)/.test(item.sql)),false);
});


test("Worker merchant registration dispatch is behind authentication and fail-closed rate limits", async () => {
  const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const authGate = source.indexOf('if(path.startsWith("/api/")&&!user&&!publicVisaReferenceRead');
  const userLimit = source.indexOf('userOperationsRateLimitResponse(env,user,"merchant-registration-write",20,headers)');
  const adminLimit = source.indexOf('adminOperationsRateLimitResponse(env,user,scope,method==="GET"?30:10,headers)');
  const dispatch = source.indexOf("const merchantRegistrationResponse = await handleMerchantRegistrationRoutes");
  assert.ok(authGate >= 0 && userLimit > authGate && adminLimit > authGate && dispatch > userLimit && dispatch > adminLimit);
  assert.ok(source.slice(source.indexOf('if(path.startsWith("/api/admin/merchant-applications")'), dispatch).includes('!["admin","super_admin"].includes(user.role)'));
  assert.ok(source.includes('import { handleMerchantRegistrationRoutes } from "./merchant-registration.js"'));
});
