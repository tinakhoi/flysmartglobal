import test from "node:test";
import assert from "node:assert/strict";
import { runFlightPriceAlerts, validateAlertInput } from "../src/price-alerts.js";

const nextMonth = offset => {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0,7);
};

test("A7 accepts valid opt-in alert input and converts target to minor units",()=>{
  const value=validateAlertInput({origin:"mex",destination:"nrt",month:nextMonth(2),currency:"USD",market:"MX",targetPrice:850,consent:true});
  assert.deepEqual(value,{origin:"MEX",destination:"NRT",month:nextMonth(2),currency:"USD",market:"MX",targetPriceMinor:85000});
});
test("A7 rejects missing consent, invalid routes, months, currencies and thresholds",()=>{
  const base={origin:"MEX",destination:"NRT",month:nextMonth(2),currency:"USD",market:"MX",targetPrice:850,consent:true};
  for(const change of [{consent:false},{origin:"MX"},{destination:"MEX"},{month:"2027-13"},{currency:"BTC"},{market:"CA"},{targetPrice:0},{targetPrice:-1},{targetPrice:"not-a-price"}]){
    assert.equal(validateAlertInput({...base,...change}),null);
  }
});
test("A7 rejects past months and months more than one year ahead",()=>{
  const base={origin:"MEX",destination:"NRT",month:nextMonth(2),currency:"USD",market:"MX",targetPrice:850,consent:true};
  assert.equal(validateAlertInput({...base,month:"2020-01"}),null);
  assert.equal(validateAlertInput({...base,month:nextMonth(13)}),null);
});
test("A7 handles zero-decimal VND targets without multiplying by 100",()=>{
  const value=validateAlertInput({origin:"HAN",destination:"SGN",month:nextMonth(2),currency:"VND",market:"VN",targetPrice:2500000,consent:true});
  assert.equal(value.targetPriceMinor,2500000);
});

test("A7 scheduled worker sends one email only for an actual affiliate-visible fare at or below target",async()=>{
  const calls=[],updates=[];
  const alert={id:"123e4567-e89b-42d3-a456-426614174000",origin:"MEX",destination:"NRT",travel_month:nextMonth(2),currency:"USD",market:"MX",target_price_minor:85000,status:"active",email:"traveler@example.com",expires_at:"2099-01-01T00:00:00.000Z"};
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(url,options={})=>{
    calls.push({url:String(url),options});
    if(String(url).includes("api.travelpayouts.com"))return new Response(JSON.stringify({prices:[
      {origin:"MEX",destination:"NRT",value:799.99,depart_date:"2027-04-10",show_to_affiliates:true,actual:true},
      {origin:"MEX",destination:"NRT",value:100,depart_date:"2027-04-11",show_to_affiliates:false,actual:true}
    ]}),{status:200,headers:{"content-type":"application/json"}});
    return new Response(JSON.stringify({id:"resend-email-id"}),{status:200,headers:{"content-type":"application/json"}});
  };
  const DB={prepare(sql){const statement={params:[],bind(...args){this.params=args;return this;},all:async()=>({results:alert.status==="active"?[alert]:[]}),run:async()=>{updates.push({sql,args:statement.params});if(sql.includes("status='triggered'"))alert.status="triggered";return {meta:{changes:1}};}};return statement;}};
  try{
    const result=await runFlightPriceAlerts({DB,TRAVELPAYOUTS_API_TOKEN:"test-token",RESEND_API_KEY:"test-resend",RESEND_FROM:"alerts@example.com",SESSION_SECRET:"a-secure-test-secret-with-more-than-32-characters"});
    assert.deepEqual(result,{checked:1,notified:1,failed:0});
    assert.equal(calls.length,2);
    assert.ok(calls[1].options.headers["Idempotency-Key"].startsWith("fsg-flight-alert-"+alert.id+"-"));
    assert.match(calls[1].options.body,/traveler@example.com/);
    assert.ok(calls[1].options.body.includes("This is a one-time alert."));
    assert.equal(updates.filter(x=>x.sql.includes("status='triggered'")).length,1);
    const retry=await runFlightPriceAlerts({DB,TRAVELPAYOUTS_API_TOKEN:"test-token",RESEND_API_KEY:"test-resend",RESEND_FROM:"alerts@example.com"});
    assert.deepEqual(retry,{checked:0,notified:0,failed:0});
    assert.equal(calls.length,2,"A triggered alert must never send a second email");
  }finally{globalThis.fetch=originalFetch;}
});

test("A7 does not send email for cached fares not marked actual or affiliate-visible",async()=>{
  const originalFetch=globalThis.fetch;let emailCalls=0;
  globalThis.fetch=async url=>{
    if(String(url).includes("api.travelpayouts.com"))return new Response(JSON.stringify({prices:[{origin:"MEX",destination:"NRT",value:100,depart_date:"2027-04-10",show_to_affiliates:false,actual:true}]}),{status:200});
    emailCalls++;return new Response("{}",{status:200});
  };
  const alert={id:"123e4567-e89b-42d3-a456-426614174000",origin:"MEX",destination:"NRT",travel_month:nextMonth(2),currency:"USD",market:"MX",target_price_minor:85000,status:"active",email:"traveler@example.com",expires_at:"2099-01-01T00:00:00.000Z"};
  const DB={prepare(sql){const statement={bind(){return this;},all:async()=>({results:[alert]}),run:async()=>({meta:{changes:1}})};return statement;}};
  try{
    const result=await runFlightPriceAlerts({DB,TRAVELPAYOUTS_API_TOKEN:"test-token",RESEND_API_KEY:"test-resend",RESEND_FROM:"alerts@example.com",SESSION_SECRET:"a-secure-test-secret-with-more-than-32-characters"});
    assert.equal(result.checked,1);assert.equal(result.notified,0);assert.equal(emailCalls,0);
  }finally{globalThis.fetch=originalFetch;}
});
