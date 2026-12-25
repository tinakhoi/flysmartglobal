import test from "node:test";
import assert from "node:assert/strict";
import { syncTravelpayoutsFinance } from "../src/travelpayouts-finance.js";
import worker from "../src/index.js";

const apiRows = [
  {action_id:"100:paid-1",state:"paid",date:"2026-12-20",updated_at:"2026-12-24 10:00:00",external_click_id:"click-123",sub_id:"fsg-flight-01",campaign_id:100,paid_profit_usd:"12.34"},
  {action_id:"100:pending-2",state:"processing",date:"2026-12-21",updated_at:"2026-12-24 11:00:00",external_click_id:"click-456",sub_id:"fsg-hotel-02",campaign_id:84,processing_profit_usd:"2.50"},
  {action_id:"100:cancelled-3",state:"cancelled",date:"2026-12-22",updated_at:"2026-12-24 12:00:00",external_click_id:"click-789",sub_id:"fsg-car-03",campaign_id:100}
];

function setupFetch() {
  const calls=[];
  const original=globalThis.fetch;
  globalThis.fetch=async(url,options={})=>{
    calls.push({url:String(url),options});
    if(String(url).endsWith("/statistics/v1/get_fields_list"))return new Response(JSON.stringify({fields:[
      ...["action_id","state","date","updated_at","created_at","external_click_id","sub_id","campaign_id","paid_profit_usd","processing_profit_usd"].map(name=>({name})),{name:"type",available_values:["action","referral"]}
    ]}),{status:200});
    if(String(url).endsWith("/statistics/v1/execute_query"))return new Response(JSON.stringify({results:apiRows,total_rows:apiRows.length}),{status:200});
    if(String(url).endsWith("/finance/v2/get_user_payments"))return new Response(JSON.stringify([
      {payment_uuid:"payout-uuid-1",amount:"5.67",currency:"usd",paid_at:"2026-12-23 08:00:00",payment_info_id:123,comment:"Monthly payout"}
    ]),{status:200});
    if(String(url).endsWith("/finance/v2/get_user_balance"))return new Response(JSON.stringify({balance:{usd:"25.00",eur:"10.50",rub:"100.00"}}),{status:200});
    if(String(url).endsWith("/finance/v2/get_user_next_payout"))return new Response(JSON.stringify({next_payout:{usd:"12.00",eur:"0.00",rub:"0.00"}}),{status:200});
    return new Response("not found",{status:404});
  };
  return {calls,restore:()=>{globalThis.fetch=original;}};
}
function setupDb(){
  const writes=[];
  const DB={prepare(sql){const statement={sql,params:[],bind(...params){this.params=params;return this;},async run(){writes.push({sql,params:this.params});return {meta:{changes:1}};}};return statement;}};
  return {DB,writes};
}

test("A8 imports Travelpayouts paid, processing and cancelled actions with click/SubID attribution",async()=>{
  const fetch=setupFetch(),db=setupDb();
  try{
    const result=await syncTravelpayoutsFinance({DB:db.DB,TRAVELPAYOUTS_API_TOKEN:"test-token"});
    assert.deepEqual(result,{actionsSynced:3,payoutsSynced:1,snapshotsSynced:3,failed:0});
    const actions=db.writes.filter(x=>x.sql.includes("INSERT INTO affiliate_events"));
    assert.equal(actions.length,3);
    const paid=actions.find(x=>x.params[3]==="100:paid-1");
    assert.equal(paid.params[1],"Travelpayouts");
    assert.equal(paid.params[4],"click-123");
    assert.equal(paid.params[5],"fsg-flight-01");
    assert.equal(paid.params[6],"USD");
    assert.equal(paid.params[7],1234);
    assert.equal(paid.params[8],"paid");
    assert.match(paid.sql,/ON CONFLICT\(provider,provider_event_id\) DO UPDATE/);
    const pending=actions.find(x=>x.params[3]==="100:pending-2");
    assert.equal(pending.params[8],"pending");
    const cancelled=actions.find(x=>x.params[3]==="100:cancelled-3");
    assert.equal(cancelled.params[8],"rejected");
    assert.equal(cancelled.params[7],null);
    const payout=db.writes.find(x=>x.sql.includes("INSERT INTO affiliate_payouts"));
    assert.equal(payout.params[2],"payout-uuid-1");
    assert.equal(payout.params[4],567);
    assert.equal(fetch.calls.every(x=>x.options.headers["X-Access-Token"]==="test-token"),true);
    const queryCall=fetch.calls.find(x=>x.url.endsWith("/statistics/v1/execute_query"));
    assert.ok(queryCall);
    const query=JSON.parse(queryCall.options.body);
    assert.deepEqual(query.filters[0],{field:"type",op:"in",value:["action","referral"]});
    assert.ok(fetch.calls.some(x=>x.url.endsWith("/finance/v2/get_user_payments")));
  }finally{fetch.restore();}
});

test("A8 does not expose or call Travelpayouts APIs when token is missing",async()=>{
  const db=setupDb();
  assert.deepEqual(await syncTravelpayoutsFinance({DB:db.DB}),{skipped:"travelpayouts_token_not_configured"});
  assert.equal(db.writes.length,0);
});

test("A8 keeps finance import failures visible without inventing commission or payout rows",async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>new Response("provider unavailable",{status:503});
  const db=setupDb();
  try{
    const result=await syncTravelpayoutsFinance({DB:db.DB,TRAVELPAYOUTS_API_TOKEN:"test-token"});
    assert.equal(result.failed,3);
    assert.equal(result.actionsSynced,0);
    assert.equal(result.payoutsSynced,0);
    assert.equal(result.snapshotsSynced,0);
    assert.equal(db.writes.length,0);
  }finally{globalThis.fetch=original;}
});

test("A8 on-demand finance sync endpoint rejects anonymous requests",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"a-secure-test-session-secret-at-least-32-characters",
    DB:{prepare(){return {bind(){return this;},async first(){return null;},async all(){return {results:[]};},async run(){return {meta:{changes:0}};}};}}
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/admin/affiliate/sync",{
    method:"POST",headers:{Origin:"https://flysmartglobal.pages.dev","Content-Type":"application/json"},body:"{}"
  }),env);
  assert.equal(response.status,401);
});
