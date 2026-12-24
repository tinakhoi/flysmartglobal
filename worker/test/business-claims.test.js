import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET="business-claim-test-secret-with-more-than-32-bytes";
async function sessionCookie(role="partner",userId="claimant-1"){
 const sid="session-claim-test";
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(sid)));
 const signature=btoa(String.fromCharCode(...sig)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 const token=sid+"."+signature;
 const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)));
 const tokenHash=[...digest].map(x=>x.toString(16).padStart(2,"0")).join("");
 return {cookie:"__Host-fsg_session="+encodeURIComponent(token),sid,tokenHash,role,userId};
}
function claimDb({role="partner",application=true,owned=false,daily=0,claimStatus="pending",batchChanges=[1,1,1]}={}){
 const writes=[],batches=[];
 const session={id:"claimant-1",email:"claimant@example.test",role,status:"active",session_id:"session-claim-test"};
 const claim={id:"claim-1",business_id:"biz-1",claimant_user_id:"claimant-1",partner_application_id:"approved-app",status:claimStatus};
 const db={
  writes,batches,
  prepare(sql){let params=[];return {sql,get params(){return params;},bind(...values){params=values;return this;},async first(){
   if(sql.includes("FROM sessions s JOIN users u"))return session;
   if(sql.includes("FROM partner_applications WHERE applicant_user_id"))return application?{id:"approved-app"}:null;
   if(sql.includes("FROM business_claim_requests WHERE claimant_user_id"))return {n:daily};
   if(sql.includes("FROM businesses WHERE public_slug="))return {id:"biz-1",created_by_user_id:owned?"existing-owner":null};
   if(sql.includes("FROM business_claim_requests WHERE id=?"))return claim;
   return null;
  },async all(){return {results:[]};},async run(){writes.push({sql,params});return {success:true,meta:{changes:1}};}};},
  async batch(statements){batches.push(statements);return statements.map((_,i)=>({success:true,meta:{changes:batchChanges[i]??1}}));}
 };
 return db;
}
async function call(path,{method="POST",payload={},db=claimDb(),role="partner"}={}){
 const auth=await sessionCookie(role);
 const request=new Request("https://flysmartglobal.pages.dev"+path,{method,headers:{Origin:"https://flysmartglobal.pages.dev",Cookie:auth.cookie,"Content-Type":"application/json"},body:method==="GET"?undefined:JSON.stringify(payload)});
 const response=await worker.fetch(request,{DB:db,SESSION_SECRET:SECRET,SITE_ORIGIN:"https://flysmartglobal.pages.dev"});
 return {response,data:await response.json(),db,auth};
}
const valid={evidenceUrl:"https://company.example.test/ownership",message:"I am an authorized representative of this business and can provide public registration evidence."};

test("claim requires an authenticated account and an approved partner application",async()=>{
 const unauth=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/marketplace/business/sample-hotel/claim",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(valid)}),{DB:claimDb(),SESSION_SECRET:SECRET,SITE_ORIGIN:"https://flysmartglobal.pages.dev"});
 assert.equal(unauth.status,401);
 const denied=await call("/api/marketplace/business/sample-hotel/claim",{payload:valid,db:claimDb({application:false})});
 assert.equal(denied.response.status,403);
});
test("claim stores public HTTPS evidence and does not transfer ownership before review",async()=>{
 const db=claimDb();
 const {response,data}=await call("/api/marketplace/business/sample-hotel/claim",{payload:valid,db});
 assert.equal(response.status,201);
 assert.equal(data.status,"pending");
 const saved=db.writes.find(x=>x.sql.includes("INSERT INTO business_claim_requests"));
 assert.ok(saved);
 assert.equal(saved.params[1],"biz-1");
 assert.equal(saved.params[2],"claimant-1");
 assert.equal(db.writes.some(x=>x.sql.includes("UPDATE businesses SET created_by_user_id")),false);
});
test("claim rejects unsafe evidence, short messages, owned businesses and daily-limit abuse",async()=>{
 for(const payload of [{...valid,evidenceUrl:"http://insecure.example.test"},{...valid,message:"short"}]){
  const result=await call("/api/marketplace/business/sample-hotel/claim",{payload});
  assert.equal(result.response.status,400);
 }
 const owned=await call("/api/marketplace/business/sample-hotel/claim",{payload:valid,db:claimDb({owned:true})});
 assert.equal(owned.response.status,409);
 const limited=await call("/api/marketplace/business/sample-hotel/claim",{payload:valid,db:claimDb({daily:3})});
 assert.equal(limited.response.status,429);
});
test("admin approval atomically assigns an unowned business and returns it to review",async()=>{
 const db=claimDb({role:"admin"});
 const {response,data}=await call("/api/admin/marketplace/claims/claim-1",{method:"PUT",payload:{status:"approved",note:"Evidence reviewed."},db,role:"admin"});
 assert.equal(response.status,200);
 assert.equal(data.ownershipAssigned,true);
 const first=db.batches[0][0].sql;
 assert.match(first,/created_by_user_id=\?/);
 assert.match(first,/listing_status='pending'/);
 assert.match(first,/verification_status='pending_review'/);
 assert.match(first,/created_by_user_id IS NULL/);
 assert.match(first,/partner_application_id IS NULL/);
 assert.match(first,/partner_application_id=\?/);
 assert.match(first,/business_claim_requests/);
});
test("stale claim approval cannot assign ownership if another reviewer already claimed it",async()=>{
 const db=claimDb({role:"admin",batchChanges:[0,0,0]});
 const {response}=await call("/api/admin/marketplace/claims/claim-1",{method:"PUT",payload:{status:"approved"},db,role:"admin"});
 assert.equal(response.status,409);
});
test("non-admin users cannot read the claim moderation queue",async()=>{
 const {response}=await call("/api/admin/marketplace/claims",{method:"GET",role:"partner"});
 assert.equal(response.status,403);
});
