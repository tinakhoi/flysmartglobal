import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const BUSINESS="123e4567-e89b-12d3-a456-426614174000";
const SERVICE="123e4567-e89b-12d3-a456-426614174001";
const CLICK="123e4567-e89b-12d3-a456-426614174002";

function dbFor({serviceExists=true,businessExists=true}={}){
  const statements=[];
  return {
    statements,
    prepare(sql){
      let values=[];
      return {
        bind(...args){values=args;return this;},
        async first(){
          if(sql.includes("SELECT COUNT(*) AS n FROM auth_attempts"))return {n:0};
          if(sql.includes("FROM businesses WHERE id="))return businessExists?{id:BUSINESS}:null;
          if(sql.includes("FROM business_services WHERE id="))return serviceExists?{id:SERVICE}:null;
          return null;
        },
        async run(){statements.push({sql,values});return {success:true};},
        async all(){return {results:[]};}
      };
    }
  };
}
const envFor=DB=>({DB,SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:"test-only-session-secret-with-at-least-32-bytes",AFFILIATE_INGEST_SECRET:"staging-test-secret"});

test("affiliate click stores validated business and service attribution",async()=>{
  const DB=dbFor(),env=envFor(DB);
  const request=new Request("https://flysmartglobal.pages.dev/api/affiliate/click",{method:"POST",headers:{Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},body:JSON.stringify({clickId:CLICK,provider:"BusinessDirectory",category:"other",language:"en",sourcePath:"/business/",businessId:BUSINESS,serviceId:SERVICE})});
  const response=await worker.fetch(request,env);
  assert.equal(response.status,202);
  const insert=DB.statements.find(x=>x.sql.includes("INSERT INTO affiliate_clicks"));
  assert.ok(insert);
  assert.match(insert.sql,/business_id,service_id,offer_id/);
  assert.deepEqual(insert.values.slice(-3),[BUSINESS,SERVICE,null]);
});

test("affiliate click rejects unpublished or unverified business attribution",async()=>{
  const DB=dbFor({businessExists:false}),env=envFor(DB);
  const request=new Request("https://flysmartglobal.pages.dev/api/affiliate/click",{method:"POST",headers:{Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},body:JSON.stringify({clickId:CLICK,provider:"BusinessDirectory",category:"other",language:"en",sourcePath:"/business/",businessId:BUSINESS})});
  const response=await worker.fetch(request,env);
  assert.equal(response.status,404);
  assert.equal(DB.statements.some(x=>x.sql.includes("INSERT INTO affiliate_clicks")),false);
});

test("partner postback inherits attribution only from the recorded click id",async()=>{
  const DB=dbFor(),env=envFor(DB);
  const request=new Request("https://flysmartglobal.pages.dev/api/partner/postback",{method:"POST",headers:{Origin:env.SITE_ORIGIN,"Content-Type":"application/json","X-Partner-Secret":env.AFFILIATE_INGEST_SECRET},body:JSON.stringify({provider:"ApprovedNetwork",eventId:"network-event-1",eventType:"conversion",clickId:CLICK,currency:"USD",amountMinor:2500,status:"confirmed"})});
  const response=await worker.fetch(request,env);
  assert.equal(response.status,201);
  const insert=DB.statements.find(x=>x.sql.includes("INSERT INTO affiliate_events"));
  assert.ok(insert);
  assert.match(insert.sql,/SELECT business_id FROM affiliate_clicks WHERE click_id=\?/);
  assert.deepEqual(insert.values.slice(-3),[CLICK,CLICK,CLICK]);
});
