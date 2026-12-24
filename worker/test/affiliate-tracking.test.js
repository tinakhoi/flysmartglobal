import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function makeEnv(options={}){
  const statements=[];
  const env={
    AFFILIATE_INGEST_SECRET:options.ingestSecret,
    DB:{
      statements,
      prepare(sql){
        const statement={sql,params:[],bind(...params){this.params=params;return this;},
          async first(){statements.push({sql,params:this.params});if(sql.includes("COUNT(*) AS n FROM auth_attempts"))return {n:options.rateCount??0};return null;},
          async run(){
            statements.push({sql,params:this.params});
            if(options.duplicateClick&&sql.includes("INSERT INTO affiliate_clicks"))throw new Error("duplicate");
            if(options.duplicateEvent&&sql.includes("INSERT INTO affiliate_events"))throw new Error("duplicate");
            return {success:true,meta:{changes:1}};
          }
        };
        return statement;
      }
    }
  };
  return {env,statements};
}
const CLICK_ID="00000000-0000-4000-8000-000000000001";
const clickPayload=(overrides={})=>({clickId:CLICK_ID,provider:"Aviasales",category:"flights",language:"en",sourcePath:"/",...overrides});
const postbackPayload=(overrides={})=>({
  provider:"Aviasales",eventId:"evt-123",eventType:"booking_confirmed",clickId:CLICK_ID,
  subId:"sub-123",currency:"USD",amountMinor:1299,status:"confirmed",
  occurredAt:"2026-12-24T12:00:00.000Z",email:"customer@example.com",passport:"SENSITIVE-TEST-DATA",...overrides
});
function post(path,payload,headers={}){
 return new Request("https://flysmartglobal.pages.dev"+path,{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.9",...headers},body:JSON.stringify(payload)});
}

test("guest affiliate click is accepted without an account and stores only attribution metadata",async()=>{
 const {env,statements}=makeEnv();
 const response=await worker.fetch(post("/api/affiliate/click",clickPayload()),env);
 const data=await response.json();
 assert.equal(response.status,202);
 assert.equal(data.accepted,true);
 const insert=statements.find(x=>x.sql.includes("INSERT INTO affiliate_clicks"));
 assert.ok(insert);
 assert.deepEqual(insert.params,[CLICK_ID,"Aviasales","flights","en","/"]);
 assert.equal(JSON.stringify(statements).includes("203.0.113.9"),false);
 assert.equal(JSON.stringify(statements).includes("customer@example.com"),false);
});

test("affiliate click rejects unknown providers and invalid paths",async()=>{
 const {env,statements}=makeEnv();
 const badProvider=await worker.fetch(post("/api/affiliate/click",clickPayload({provider:"<img src=x onerror=alert(1)>"})),env);
 assert.equal(badProvider.status,400);
 const badPath=await worker.fetch(post("/api/affiliate/click",clickPayload({sourcePath:"//attacker.example"})),makeEnv().env);
 assert.equal(badPath.status,400);
 assert.equal(statements.some(x=>x.sql.includes("INSERT INTO affiliate_clicks")),false);
});

test("affiliate click rate limit and duplicate idempotency are enforced",async()=>{
 const limited=await worker.fetch(post("/api/affiliate/click",clickPayload()),makeEnv({rateCount:60}).env);
 assert.equal(limited.status,429);
 const duplicate=await worker.fetch(post("/api/affiliate/click",clickPayload()),makeEnv({duplicateClick:true}).env);
 const data=await duplicate.json();
 assert.equal(duplicate.status,200);
 assert.equal(data.accepted,false);
 assert.equal(data.duplicate,true);
});

test("partner postback requires the shared ingest secret",async()=>{
 const {env}=makeEnv();
 const response=await worker.fetch(post("/api/partner/postback",postbackPayload()),env);
 assert.equal(response.status,403);
});

test("partner postback validates fields and stores only the allowlisted privacy-minimal payload",async()=>{
 const {env,statements}=makeEnv({ingestSecret:"trusted-partner-secret"});
 const response=await worker.fetch(post("/api/partner/postback",postbackPayload(),{"X-Partner-Secret":"trusted-partner-secret"}),env);
 const data=await response.json();
 assert.equal(response.status,201);
 assert.equal(data.accepted,true);
 const insert=statements.find(x=>x.sql.includes("INSERT INTO affiliate_events"));
 assert.ok(insert);
 const safe=JSON.parse(insert.params[10]);
 assert.equal(safe.provider,"Aviasales");
 assert.equal(safe.amountMinor,1299);
 assert.equal("email" in safe,false);
 assert.equal("passport" in safe,false);
 assert.equal(JSON.stringify(insert.params).includes("customer@example.com"),false);
 assert.equal(JSON.stringify(insert.params).includes("SENSITIVE-TEST-DATA"),false);
});

test("partner postback rejects unsafe provider, currency and status fields",async()=>{
 const env=makeEnv({ingestSecret:"trusted-partner-secret"}).env;
 const headers={"X-Partner-Secret":"trusted-partner-secret"};
 const unsafeProvider=await worker.fetch(post("/api/partner/postback",postbackPayload({provider:"<svg onload=alert(1)>"}),headers),env);
 assert.equal(unsafeProvider.status,400);
 const unsafeCurrency=await worker.fetch(post("/api/partner/postback",postbackPayload({currency:"US$"}),makeEnv({ingestSecret:"trusted-partner-secret"}).env).then?post("/api/partner/postback",postbackPayload({currency:"US$"}),headers):null,env);
 assert.equal(unsafeCurrency.status,400);
 const unsafeStatus=await worker.fetch(post("/api/partner/postback",postbackPayload({status:"<script>"}),headers),makeEnv({ingestSecret:"trusted-partner-secret"}).env);
 assert.equal(unsafeStatus.status,400);
});

test("duplicate partner postback event IDs are idempotently rejected",async()=>{
 const {env}=makeEnv({ingestSecret:"trusted-partner-secret",duplicateEvent:true});
 const response=await worker.fetch(post("/api/partner/postback",postbackPayload(),{"X-Partner-Secret":"trusted-partner-secret"}),env);
 assert.equal(response.status,409);
});
