import test from "node:test";
import assert from "node:assert/strict";
import { handleMerchantRoutes } from "../src/merchant-marketplace.js";

const BUSINESS="00000000-0000-4000-8000-000000000040";
const BRANCH="00000000-0000-4000-8000-000000000041";
const user={id:"merchant-owner",email:"owner@example.test",role:"user"};
const path="/api/merchant/businesses/"+BUSINESS+"/service-areas";
function makeEnv({member={member_role:"manager",status:"active"},branch=true}={}) {
  const statements=[];
  const env={DB:{prepare(sql){const stmt={sql,params:[],bind(...params){this.params=params;return this;},
    async first(){statements.push({kind:"first",sql,params:this.params});
      if(sql.includes("SELECT member_role,status FROM business_members"))return member;
      if(sql.includes("SELECT id FROM business_branches WHERE id=? AND business_id=?"))return branch?{id:BRANCH}:null;
      return null;},
    async all(){statements.push({kind:"all",sql,params:this.params});return {results:[]};},
    async run(){statements.push({kind:"run",sql,params:this.params});return {meta:{changes:1}};}
  };return stmt;}}};
  return {env,statements};
}
function request(body){return new Request("https://flysmartglobal.pages.dev"+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});}

test("merchant radius service areas validate coordinates and store structured JSON",async()=>{
  const {env,statements}=makeEnv();
  const response=await handleMerchantRoutes({request:request({areaType:"radius",countryCode:"MX",branchId:BRANCH,areaData:{center:{latitude:19.4326,longitude:-99.1332},radiusKm:12}}),env,path,method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,201);
  assert.equal(data.serviceArea.areaData.radiusKm,12);
  const insert=statements.find(item=>item.kind==="run"&&item.sql.includes("INSERT INTO service_areas"));
  assert.ok(insert);
  assert.equal(insert.params[3],"radius");
  assert.equal(JSON.parse(insert.params[5]).center.longitude,-99.1332);
});

test("merchant polygon service areas are closed and bounded",async()=>{
  const {env}=makeEnv();
  const response=await handleMerchantRoutes({request:request({areaType:"polygon",countryCode:"MX",areaData:{coordinates:[[-99.2,19.4],[-99.1,19.4],[-99.1,19.5]]}}),env,path,method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,201);
  assert.deepEqual(data.serviceArea.areaData.coordinates[0],data.serviceArea.areaData.coordinates.at(-1));
});

test("merchant service areas reject invalid data and cross-tenant branches",async()=>{
  const invalidRadius=makeEnv();
  const bad=await handleMerchantRoutes({request:request({areaType:"radius",countryCode:"MX",areaData:{center:{latitude:200,longitude:0},radiusKm:5}}),env:invalidRadius.env,path,method:"POST",user,headers:{}});
  assert.equal(bad.status,400);
  const wrongBranch=makeEnv({branch:false});
  const denied=await handleMerchantRoutes({request:request({areaType:"country",countryCode:"MX",branchId:BRANCH}),env:wrongBranch.env,path,method:"POST",user,headers:{}});
  assert.equal(denied.status,404);
  const wrongRole=makeEnv({member:{member_role:"staff",status:"active"}});
  const roleDenied=await handleMerchantRoutes({request:request({areaType:"country",countryCode:"MX"}),env:wrongRole.env,path,method:"POST",user,headers:{}});
  assert.equal(roleDenied.status,403);
});
