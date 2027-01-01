import test from "node:test";
import assert from "node:assert/strict";
import { validateAffiliateEvent } from "../src/affiliate-events.js";

const base = {
  provider:"Aviasales", eventId:"av-evt-1001", eventType:"conversion",
  status:"confirmed", currency:"USD", amountMinor:1250,
  clickId:"123e4567-e89b-42d3-a456-426614174000",
  subId:"fsg-campaign-01", occurredAt:"2026-12-25T12:00:00.000Z"
};

test("A8 accepts a well-formed confirmed partner commission in minor units",()=>{
  assert.deepEqual(validateAffiliateEvent(base),{
    provider:"Aviasales",eventId:"av-evt-1001",eventType:"conversion",status:"confirmed",
    currency:"USD",amountMinor:1250,clickId:base.clickId,subId:"fsg-campaign-01",
    occurredAt:"2026-12-25T12:00:00.000Z"
  });
});

test("A8 accepts pending non-revenue events without a commission amount",()=>{
  const event=validateAffiliateEvent({provider:"Klook",eventId:"lead-1",eventType:"lead",status:"pending"});
  assert.equal(event.status,"pending");
  assert.equal(event.amountMinor,null);
  assert.equal(event.currency,null);
});

test("A8 accepts reversal events as a distinct negative-ledger state",()=>{
  const event=validateAffiliateEvent({...base,eventId:"av-refund-1001",eventType:"reversal",status:"reversed"});
  assert.equal(event.status,"reversed");
  assert.equal(event.amountMinor,1250);
});

test("A8 rejects unknown partners, statuses, event types, currencies and malformed amounts",()=>{
  for(const patch of [
    {provider:"Unknown Partner"},{status:"maybe"},{eventType:"arbitrary"},
    {currency:"BTC"},{amountMinor:-1},{amountMinor:1.5},{amountMinor:Number.MAX_SAFE_INTEGER+1},
    {status:"paid",amountMinor:null},{occurredAt:"yesterday"},{eventId:""}
  ]) assert.equal(validateAffiliateEvent({...base,...patch}),null);
});

test("A8 normalizes status, event type and currency without changing provider event identity",()=>{
  const event=validateAffiliateEvent({...base,status:"PAID",eventType:"COMMISSION",currency:"mxn"});
  assert.equal(event.status,"paid");
  assert.equal(event.eventType,"commission");
  assert.equal(event.currency,"MXN");
  assert.equal(event.eventId,base.eventId);
});

import worker from "../src/index.js";

function postbackEnv({duplicate=false,failure=null}={}) {
  const writes=[];
  return {
    writes,
    env:{
      SITE_ORIGIN:"https://flysmartglobal.pages.dev",
      SESSION_SECRET:"a-secure-test-secret-for-affiliate-postbacks",
      AFFILIATE_INGEST_SECRET:"partner-test-secret",
      DB:{prepare(sql){return {params:[],bind(...params){this.params=params;return this;},async first(){return null;},async run(){writes.push({sql,params:this.params});if(failure)throw failure;if(duplicate)throw new Error("UNIQUE constraint failed: affiliate_events.provider_event_id");return {meta:{changes:1}};}};}}
    }
  };
}
const postbackRequest=(payload,secret="partner-test-secret")=>new Request("https://flysmartglobal.pages.dev/api/partner/postback",{
  method:"POST",headers:{"Content-Type":"application/json","X-Partner-Secret":secret},body:JSON.stringify(payload)
});

test("A8 partner postback stores only normalized validated event fields",async()=>{
  const {env,writes}=postbackEnv();
  const response=await worker.fetch(postbackRequest(base),env);
  const data=await response.json();
  assert.equal(response.status,201);
  assert.equal(data.accepted,true);
  const insert=writes.find(x=>x.sql.includes("INSERT INTO affiliate_events"));
  assert.ok(insert);
  assert.equal(insert.params[1],"Aviasales");
  assert.equal(insert.params[7],1250);
  assert.equal(insert.params[8],"confirmed");
  assert.equal(insert.params[10],JSON.stringify(validateAffiliateEvent(base)));
});

test("A8 partner postback rejects unauthorized and malformed events before writing",async()=>{
  const {env,writes}=postbackEnv();
  const unauthorized=await worker.fetch(postbackRequest(base,"wrong-secret"),env);
  assert.equal(unauthorized.status,403);
  const invalid=await worker.fetch(postbackRequest({...base,status:"mystery"}),env);
  assert.equal(invalid.status,400);
  assert.equal(writes.length,0);
});

test("A8 partner postback acknowledges duplicate deliveries idempotently",async()=>{
  const {env,writes}=postbackEnv({duplicate:true});
  const response=await worker.fetch(postbackRequest(base),env);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.duplicate,true);
  assert.equal(writes.length,1);
});

test("A8 never books leads, signups or bookings as confirmed commission by event classification",()=>{
  for(const eventType of ["click","lead","signup","booking","adjustment","status_update"]){
    const event=validateAffiliateEvent({...base,eventId:"non-revenue-"+eventType,eventType,status:"confirmed"});
    assert.ok(event,"Non-revenue operational events may be stored");
    assert.notEqual(event.eventType,"conversion");
    assert.notEqual(event.eventType,"commission");
  }
});

test("A8 rejects confirmed refunds as positive revenue and rejects reversals without refund semantics",()=>{
  assert.equal(validateAffiliateEvent({...base,eventId:"refund-wrong-sign",eventType:"refund",status:"confirmed"}),null);
  assert.equal(validateAffiliateEvent({...base,eventId:"conversion-reversed",eventType:"conversion",status:"reversed"}),null);
  assert.equal(validateAffiliateEvent({...base,eventId:"refund-zero",eventType:"refund",status:"reversed",amountMinor:0}),null);
  const refund=validateAffiliateEvent({...base,eventId:"refund-final",eventType:"refund",status:"reversed"});
  assert.equal(refund.status,"reversed");
  assert.equal(refund.eventType,"refund");
});

test("A8 rejects zero-value confirmed commission entries",()=>{
  assert.equal(validateAffiliateEvent({...base,eventId:"zero-commission",eventType:"commission",status:"approved",amountMinor:0}),null);
});

test("A8 partner postback does not misreport database outages as duplicate deliveries",async()=>{
  const {env,writes}=postbackEnv({failure:new Error("D1_ERROR: daily row read limit exceeded")});
  const response=await worker.fetch(postbackRequest(base),env);
  const data=await response.json();
  assert.equal(response.status,503);
  assert.equal(data.ok,false);
  assert.equal(data.error,"Partner event could not be persisted. Retry delivery safely.");
  assert.equal(writes.length,1);
});


test("A8 partner postback rejects oversized payloads before parsing or D1 writes",async()=>{
  const {env,writes}=postbackEnv();
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/partner/postback",{
    method:"POST",headers:{"X-Partner-Secret":"partner-test-secret","Content-Type":"application/json"},
    body:"{"+ "x".repeat(10001)
  }),env);
  assert.equal(response.status,413);
  assert.equal(writes.length,0);
});
