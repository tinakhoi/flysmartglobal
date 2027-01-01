import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const base="https://flysmartglobal.pages.dev";
const secret="oag-test-subscription-key-123456";
const request=(query)=>new Request(base+"/api/aviation/oag-flights?"+new URLSearchParams(query));

function dbWithGate(changes=1, error=null){
  return {
    prepare(sql){
      return {
        bind(){
          return {
            async run(){
              if(error)throw error;
              return {meta:{changes}};
            }
          };
        }
      };
    }
  };
}

function oagFlight(){
  return {
    flightNumber:"123",
    carrier:{iata:"AA",name:"American Airlines"},
    departure:{airport:{iata:"JFK"},date:{local:"2026-12-31"},time:{local:"10:00"}},
    arrival:{airport:{iata:"LAX"},date:{local:"2026-12-31"},time:{local:"13:00"}}
  };
}

test("OAG live schedule returns normalized provider data, not a fabricated fallback",async()=>{
  const originalFetch=globalThis.fetch;
  let calledUrl="",calledHeaders={};
  globalThis.fetch=async(url,options)=>{
    calledUrl=String(url);
    calledHeaders=options.headers;
    return Response.json({data:[oagFlight()],paging:{totalCount:1}});
  };
  try{
    const response=await worker.fetch(request({date:"2026-12-31",origin:"JFK"}),{
      SITE_ORIGIN:base,DB:dbWithGate(),SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.ok,true);
    assert.equal(body.status,"OAG_SCHEDULE_RESULTS");
    assert.equal(body.source,"OAG");
    assert.equal(body.flights.length,1);
    assert.equal(body.flights[0].flightNumber,"AA123");
    assert.equal(body.flights[0].departureAirport,"JFK");
    assert.equal(body.flights[0].arrivalAirport,"LAX");
    assert.match(calledUrl,/api\.oag\.com\/flight-instances/);
    assert.equal(calledHeaders["Subscription-Key"],secret);
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG schedule rejects missing subscription configuration",async()=>{
  const response=await worker.fetch(request({date:"2026-12-31",origin:"JFK"}),{
    SITE_ORIGIN:base,DB:dbWithGate(),SESSION_SECRET:"oag-route-test-session"
  });
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.status,"OAG_PROVIDER_NOT_CONFIGURED");
});

test("OAG upstream failures are surfaced as gateway errors, not empty success",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response("upstream unavailable",{status:503});
  try{
    const response=await worker.fetch(request({date:"2026-12-31",origin:"JFK"}),{
      SITE_ORIGIN:base,DB:dbWithGate(),SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    const body=await response.json();
    assert.equal(response.status,502);
    assert.equal(body.ok,false);
    assert.equal(body.status,"OAG_PROVIDER_ERROR");
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG schedule validates date and airport input before calling provider",async()=>{
  const originalFetch=globalThis.fetch;
  let called=false;
  globalThis.fetch=async()=>{called=true;return Response.json({data:[]});};
  try{
    const response=await worker.fetch(request({date:"2026-02-31",origin:"JFK"}),{
      SITE_ORIGIN:base,DB:dbWithGate(),SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    assert.equal(response.status,400);
    assert.equal(called,false);
    const missingDate=await worker.fetch(request({origin:"JFK"}),{
      SITE_ORIGIN:base,DB:dbWithGate(),SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    assert.equal(missingDate.status,400);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});


test("OAG search atomically rate-limits uncached provider calls before contacting OAG",async()=>{
  const originalFetch=globalThis.fetch;
  let called=false,gateSql="";
  const db = {
    prepare(sql) {
      gateSql = sql;
      return {
        bind() {
          return {
            async run() { return { meta: { changes: 0 } }; }
          };
        }
      };
    }
  };
  globalThis.fetch=async()=>{called=true;return Response.json({data:[]});};
  try{
    const response=await worker.fetch(request({date:"2026-12-31",origin:"JFK"}),{
      SITE_ORIGIN:base,DB:db,SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    const body=await response.json();
    assert.equal(response.status,429);
    assert.equal(body.status,"OAG_RATE_LIMITED");
    assert.match(gateSql,/COUNT\(\*\)[\s\S]*<30/);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG search fails closed when D1 daily quota prevents the provider rate-limit claim",async()=>{
  const originalFetch=globalThis.fetch;
  let called=false;
  globalThis.fetch=async()=>{called=true;return Response.json({data:[]});};
  try{
    const response=await worker.fetch(request({date:"2026-12-31",origin:"JFK"}),{
      SITE_ORIGIN:base,DB:dbWithGate(0,new Error("D1 daily row read limit exceeded")),SESSION_SECRET:"oag-route-test-session",OAG_SUBSCRIPTION_KEY:secret
    });
    const body=await response.json();
    assert.equal(response.status,503);
    assert.equal(body.status,"OAG_RATE_LIMIT_UNAVAILABLE");
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});
