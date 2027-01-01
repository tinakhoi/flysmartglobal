import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET="partner-application-test-secret";
function makeEnv(options={}){
  const statements=[];
  const applications=options.applications||[{id:"app-1",company_name:"North Travel",contact_name:"Sam",email:"sam@example.com",country:"Mexico",business_type:"Tours",website_url:"https://example.com",message:"Partner proposal",language:"en",status:"pending",created_at:"2026-12-24T10:00:00Z"}];
  const adminRow=options.adminRow||null;
  const rateCount=options.rateCount??0;
  const duplicateCount=options.duplicateCount??0;
  const applicationExists=options.applicationExists??true;
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:SECRET,
    DB:{
      statements,
      prepare(sql){
        const statement={sql,params:[],bind(...params){this.params=params;return this;},
          async first(){
            statements.push({sql,params:this.params});
            if(sql.includes("FROM partner_applications WHERE email=?"))return duplicateCount?{id:"duplicate-app"}:null;
            if(sql.includes("FROM sessions s JOIN users u"))return adminRow;
            if(sql.includes("SELECT id FROM partner_applications WHERE id=?"))return applicationExists?{id:this.params[0]}:null;
            return null;
          },
          async all(){
            statements.push({sql,params:this.params});
            if(sql.includes("FROM auth_attempts"))return {results:Array.from({length:rateCount},(_,i)=>({id:"attempt-"+i}))};
            return {results:applications};
          },
          async run(){statements.push({sql,params:this.params});return {success:true,meta:{changes:1}};}
        };
        return statement;
      }
    }
  };
  return {env,statements};
}
const partnerBody=(overrides={})=>({
  company:"North Travel",
  contact:"Sam Example",
  email:"sam@example.com",
  country:"Mexico",
  type:"Tours",
  website:"https://example.com",
  message:"We would like to discuss a tour distribution partnership.",
  language:"en",
  consent:true,
  ...overrides
});
const request=(path,body,headers={})=>new Request("https://flysmartglobal.pages.dev"+path,{
  method:"POST",
  headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.7",...headers},
  body:JSON.stringify(body)
});
async function sessionCookie(userId="admin-user"){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("session-1")));
  const signature=btoa(String.fromCharCode(...sig)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return "__Host-fsg_session="+encodeURIComponent("session-1."+signature);
}
function adminEnv(role="admin",options={}){
  const row={id:"admin-user",email:"admin@example.com",role,status:"active",session_id:"session-1"};
  return makeEnv({...options,adminRow:row});
}

test("valid partner application is stored server-side as pending with consent and no raw IP",async()=>{
  const {env,statements}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody()),env);
  const data=await res.json();
  assert.equal(res.status,201);
  assert.equal(data.ok,true);
  assert.equal(data.application.status,"pending");
  const insert=statements.find(x=>x.sql.includes("INSERT INTO partner_applications"));
  assert.ok(insert);
  assert.equal(insert.params[1],"North Travel");
  assert.equal(insert.params[3],"sam@example.com");
  assert.equal(insert.params[5],"Tours");
  assert.equal(insert.params[8],"en");
  assert.equal(JSON.stringify(statements).includes("203.0.113.7"),false);
});

test("partner applications require explicit consent and valid business fields",async()=>{
  const {env,statements}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody({consent:false})),env);
  assert.equal(res.status,400);
  assert.equal(statements.some(x=>x.sql.includes("INSERT INTO partner_applications")),false);
  const badEmail=await worker.fetch(request("/api/partner/applications",partnerBody({email:"not-an-email"})),makeEnv().env);
  assert.equal(badEmail.status,400);
});

test("invalid partner application payloads are rejected before any D1 read or write",async()=>{
  const {env,statements}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",{}),env);
  assert.equal(res.status,400);
  assert.equal(statements.length,0);
});

test("honeypot partner submissions are acknowledged without touching D1",async()=>{
  const {env,statements}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody({fax:"spam"})),env);
  assert.equal(res.status,202);
  assert.equal(statements.length,0);
});

test("partner application endpoint rejects non-http website URLs",async()=>{
  const {env}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody({website:"javascript:alert(1)"})),env);
  assert.equal(res.status,400);
});

test("partner application rate limit is enforced before accepting a sixth request",async()=>{
  const {env,statements}=makeEnv({rateCount:5});
  const res=await worker.fetch(request("/api/partner/applications",partnerBody()),env);
  assert.equal(res.status,429);
  assert.equal(statements.some(x=>x.sql.includes("INSERT INTO partner_applications")),false);
});

test("duplicate partner email submissions within 24 hours are rejected",async()=>{
  const {env,statements}=makeEnv({duplicateCount:1});
  const res=await worker.fetch(request("/api/partner/applications",partnerBody()),env);
  assert.equal(res.status,409);
  assert.equal(statements.some(x=>x.sql.includes("INSERT INTO partner_applications")),false);
});

test("honeypot submissions are accepted silently but never stored",async()=>{
  const {env,statements}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody({fax:"spam"})),env);
  assert.equal(res.status,202);
  assert.equal(statements.length,0);
});

test("partner applications reject untrusted browser origins",async()=>{
  const {env}=makeEnv();
  const res=await worker.fetch(request("/api/partner/applications",partnerBody(),{Origin:"https://attacker.example"}),env);
  assert.equal(res.status,403);
});

test("partner application admin list requires an authenticated administrator",async()=>{
  const {env}=makeEnv();
  const res=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications"),env);
  assert.equal(res.status,401);
});

test("authenticated admin can list server-side partner applications",async()=>{
  const {env}=adminEnv("admin");
  const cookie=await sessionCookie();
  const res=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications",{headers:{Cookie:cookie}}),env);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.applications.length,1);
  assert.equal(data.applications[0].company_name,"North Travel");
});

test("ordinary users cannot list partner applications",async()=>{
  const {env}=adminEnv("user");
  const cookie=await sessionCookie();
  const res=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications",{headers:{Cookie:cookie}}),env);
  assert.equal(res.status,403);
});

test("authenticated admin can review a partner application and audit the decision",async()=>{
  const {env,statements}=adminEnv("admin");
  const cookie=await sessionCookie();
  const res=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications/00000000-0000-4000-8000-000000000001/review",{
    method:"POST",headers:{Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify({status:"approved",adminNotes:"Verified business details."})
  }),env);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.status,"approved");
  assert.ok(statements.some(x=>x.sql.includes("UPDATE partner_applications SET status=?")));
  assert.ok(statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params.includes("partner.application.reviewed")));
});

test("partner application admin review rejects invalid status and excessive notes",async()=>{
  const {env}=adminEnv("admin");
  const cookie=await sessionCookie();
  const invalid=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications/00000000-0000-4000-8000-000000000001/review",{
    method:"POST",headers:{Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify({status:"published"})
  }),env);
  assert.equal(invalid.status,400);
  const longNotes=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications/00000000-0000-4000-8000-000000000001/review",{
    method:"POST",headers:{Cookie:cookie,"Content-Type":"application/json"},body:JSON.stringify({status:"reviewing",adminNotes:"x".repeat(2001)})
  }),env);
  assert.equal(longNotes.status,400);
});

test("partner application stores all 15 supported interface locales",async()=>{
  for(const language of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]){
    const {env,statements}=makeEnv();
    const res=await worker.fetch(request("/api/partner/applications",partnerBody({language})),env);
    assert.equal(res.status,201,language);
    const insert=statements.find(x=>x.sql.includes("INSERT INTO partner_applications"));
    assert.ok(insert,language);
    assert.equal(insert.params[8],language);
  }
});


test("partner-role accounts cannot list or review partner applications",async()=>{
  const {env,statements}=adminEnv("partner");
  const cookie=await sessionCookie();
  const list=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications",{headers:{Cookie:cookie}}),env);
  assert.equal(list.status,403);
  const review=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/partner-applications/00000000-0000-4000-8000-000000000001/review",{
    method:"POST",headers:{Cookie:cookie,"Content-Type":"application/json"},
    body:JSON.stringify({status:"approved",adminNotes:"Attempted partner self-approval."})
  }),env);
  assert.equal(review.status,403);
  assert.equal(statements.some(x=>x.sql.includes("UPDATE partner_applications SET status=?")),false);
});
