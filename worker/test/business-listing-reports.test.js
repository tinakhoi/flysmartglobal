import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET="report-test-session-secret-with-at-least-32-bytes";
function makeDb({attempts=0,business=true}={}){
 const writes=[];
 return {
  writes,
  prepare(sql){
   let params=[];
   return {
    bind(...values){params=values;return this;},
    async first(){
     if(sql.includes("SELECT COUNT(*) AS n FROM auth_attempts"))return {n:attempts};
     if(sql.includes("SELECT id FROM businesses WHERE public_slug="))return business?{id:"business-1"}:null;
     return null;
    },
    async all(){return {results:[]};},
    async run(){writes.push({sql,params});return {success:true,meta:{changes:1}};}
   };
  }
 };
}
async function request(path,{body,db=makeDb(),method="POST"}={}){
 const req=new Request("https://flysmartglobal.pages.dev"+path,{method,headers:{Origin:"https://flysmartglobal.pages.dev","Content-Type":"application/json","CF-Connecting-IP":"203.0.113.10"},body:body===undefined?undefined:JSON.stringify(body)});
 const response=await worker.fetch(req,{DB:db,SESSION_SECRET:SECRET,SITE_ORIGIN:"https://flysmartglobal.pages.dev"});
 return {response,data:await response.json(),db};
}
const valid={category:"incorrect_info",description:"The listed public telephone number is no longer correct.",email:"reporter@example.test",evidenceUrl:"https://example.test/source"};

test("public listing report is stored only against a published source-verified business",async()=>{
 const db=makeDb();
 const {response,data}=await request("/api/marketplace/business/verified-hotel/report",{body:valid,db});
 assert.equal(response.status,201);
 assert.equal(data.ok,true);
 assert.equal(data.status,"open");
 const saved=db.writes.find(x=>x.sql.includes("INSERT INTO business_listing_reports"));
 assert.ok(saved);
 assert.equal(saved.params[1],"business-1");
 assert.equal(saved.params[2],"incorrect_info");
 assert.equal(saved.params[3],valid.description);
 assert.equal(saved.params[5],"reporter@example.test");
});
test("report rejects invalid category, short descriptions and unsafe evidence URLs",async()=>{
 for(const payload of [{...valid,category:"fake"},{...valid,description:"short"},{...valid,evidenceUrl:"javascript:alert(1)"}]){
  const {response}=await request("/api/marketplace/business/verified-hotel/report",{body:payload});
  assert.equal(response.status,400);
 }
});
test("report endpoint does not accept unpublished or unknown business slugs",async()=>{
 const {response,data}=await request("/api/marketplace/business/hidden-draft/report",{body:valid,db:makeDb({business:false})});
 assert.equal(response.status,404);
 assert.equal(data.ok,false);
});
test("public report endpoint enforces per-IP rate limiting",async()=>{
 const {response}=await request("/api/marketplace/business/verified-hotel/report",{body:valid,db:makeDb({attempts:5})});
 assert.equal(response.status,429);
});
test("admin report queue is inaccessible without an administrator session",async()=>{
 const {response,data}=await request("/api/admin/marketplace/reports",{method:"GET"});
 assert.equal(response.status,403);
 assert.equal(data.ok,false);
});
