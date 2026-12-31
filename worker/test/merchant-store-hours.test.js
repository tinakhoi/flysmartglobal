import test from "node:test";
import assert from "node:assert/strict";
import { handleMerchantRoutes } from "../src/merchant-marketplace.js";

const BUSINESS="00000000-0000-4000-8000-000000000030";
const BRANCH="00000000-0000-4000-8000-000000000031";
const user={id:"store-manager",email:"manager@example.test",role:"user"};
function makeEnv({member={member_role:"manager",status:"active"},branch=true}={}) {
  const statements=[];
  return {statements,env:{DB:{
    prepare(sql){const stmt={sql,params:[],bind(...params){this.params=params;return this;},
      async first(){statements.push({kind:"first",sql,params:this.params});
        if(sql.includes("SELECT member_role,status FROM business_members"))return member;
        if(sql.includes("SELECT id FROM business_branches WHERE id=? AND business_id=?"))return branch?{id:BRANCH}:null;
        return null;},
      async all(){statements.push({kind:"all",sql,params:this.params});return {results:[]};},
      async run(){statements.push({kind:"run",sql,params:this.params});return {meta:{changes:1}};}
    };return stmt;},
    async batch(items){statements.push({kind:"batch",items:items.map(item=>({sql:item.sql,params:item.params}))});return items.map(()=>({meta:{changes:1}}));}
  }}};
}
const path="/api/merchant/businesses/"+BUSINESS+"/branches/"+BRANCH+"/hours";
const week=Array.from({length:7},(_,dayOfWeek)=>({dayOfWeek,isClosed:dayOfWeek===0,opensAt:dayOfWeek===0?null:"09:00",closesAt:dayOfWeek===0?null:"18:00",timezone:"America/Mexico_City"}));
function request(body){return new Request("https://flysmartglobal.pages.dev"+path,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(body)});}

test("merchant weekly store hours require all seven days and persist atomically",async()=>{
  const {env,statements}=makeEnv();
  const response=await handleMerchantRoutes({request:request({hours:week}),env,path,method:"PUT",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.hours.length,7);
  assert.equal(data.hours[0].isClosed,true);
  const batch=statements.find(item=>item.kind==="batch");
  assert.equal(batch.items.length,7);
  assert.ok(batch.items.every(item=>item.sql.includes("ON CONFLICT(branch_id,day_of_week) DO UPDATE")));
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));
});

test("store hours reject duplicate days, missing days, mixed timezones and invalid times",async()=>{
  const cases=[
    week.slice(0,6),
    [...week.slice(0,6),{...week[5]}],
    week.map((item,index)=>index===6?{...item,timezone:"Europe/Madrid"}:item),
    week.map((item,index)=>index===1?{...item,opensAt:"24:00"}:item),
    week.map((item,index)=>index===1?{...item,opensAt:"22:00",closesAt:"06:00"}:item),
    week.map((item,index)=>index===1?{...item,timezone:"Not/A_Real_Zone"}:item)
  ];
  for(const hours of cases){
    const {env,statements}=makeEnv();
    const response=await handleMerchantRoutes({request:request({hours}),env,path,method:"PUT",user,headers:{}});
    assert.equal(response.status,400);
    assert.equal(statements.some(item=>item.kind==="batch"),false);
  }
});

test("staff without manager rights and non-members cannot change store hours",async()=>{
  const staff=makeEnv({member:{member_role:"staff",status:"active"}});
  const denied=await handleMerchantRoutes({request:request({hours:week}),env:staff.env,path,method:"PUT",user,headers:{}});
  assert.equal(denied.status,403);
  const outsider=makeEnv({member:null});
  const noAccess=await handleMerchantRoutes({request:request({hours:week}),env:outsider.env,path,method:"PUT",user,headers:{}});
  assert.equal(noAccess.status,403);
});
