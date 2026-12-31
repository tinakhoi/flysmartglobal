import test from "node:test";
import assert from "node:assert/strict";
import { handleMerchantRoutes } from "../src/merchant-marketplace.js";

const BUSINESS="00000000-0000-4000-8000-000000000050";
const path="/api/merchant/businesses/"+BUSINESS+"/store-profile";
const user={id:"store-owner",email:"owner@example.test",role:"user"};
function makeEnv({member={member_role:"owner",status:"active"},profile=null}={}) {
  const statements=[];
  const env={DB:{prepare(sql){const stmt={sql,params:[],bind(...params){this.params=params;return this;},
    async first(){statements.push({kind:"first",sql,params:this.params});
      if(sql.includes("SELECT member_role,status FROM business_members"))return member;
      if(sql.includes("SELECT business_id,description,public_contact_json"))return profile;
      return null;},
    async run(){statements.push({kind:"run",sql,params:this.params});return {meta:{changes:1}};}
  };return stmt;}}};
  return {env,statements};
}
function request(body){return new Request("https://flysmartglobal.pages.dev"+path,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(body)});}

test("merchant store profile accepts safe public contact and declared options",async()=>{
  const {env,statements}=makeEnv();
  const response=await handleMerchantRoutes({request:request({
    description:"Local travel services and airport transfers.",
    publicContact:{website:"https://example.com",phone:"+525500000000",email:"store@example.com"},
    paymentOptions:["cash_at_store","bank_transfer_to_merchant"],
    deliveryOptions:["pickup","merchant_delivery"]
  }),env,path,method:"PUT",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.storeProfile.publicationStatus,"hidden");
  assert.equal(data.storeProfile.paymentOptions.length,2);
  const update=statements.find(item=>item.kind==="run"&&item.sql.includes("INSERT INTO store_profiles"));
  assert.ok(update);
  assert.match(update.sql,/publication_status='hidden',published_at=NULL/,"editing public fields must require a new Super Admin publication decision");
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));
});

test("merchant store profile rejects invalid URLs and undeclared payment methods",async()=>{
  for(const body of [
    {description:"x",publicContact:{website:"javascript:alert(1)"},paymentOptions:[],deliveryOptions:[]},
    {description:"x",publicContact:{},paymentOptions:["platform_checkout"],deliveryOptions:[]}
  ]){
    const {env,statements}=makeEnv();
    const response=await handleMerchantRoutes({request:request(body),env,path,method:"PUT",user,headers:{}});
    assert.equal(response.status,400);
    assert.equal(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO store_profiles")),false);
  }
});

test("only an active owner, representative or manager can edit the store profile",async()=>{
  const {env}=makeEnv({member:{member_role:"staff",status:"active"}});
  const response=await handleMerchantRoutes({request:request({description:"Store"}),env,path,method:"PUT",user,headers:{}});
  assert.equal(response.status,403);
});
