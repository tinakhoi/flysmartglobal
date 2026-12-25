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
