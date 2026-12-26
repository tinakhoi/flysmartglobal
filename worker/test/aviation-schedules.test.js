import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function envWithDb(extra={}){
  return {
    DB:{
      prepare(sql){
        return {
          first:async()=>sql.includes("aviation_provider_rate_limits")?{last_request_at:"2026-12-26 00:00:00"}:{n:0},
          bind(){return {
            first:async()=>({n:0}),
            run:async()=>({meta:{changes:1}})
          };}
        };
      }
    },
    SESSION_SECRET:"test-session-secret",
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    ...extra
  };
}
function req(query){
  return new Request("https://api.example.test/api/aviation/airport-arrivals?"+query,{method:"GET"});
}

test("global airline directory search requires a meaningful query",async()=>{
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?search=A"),envWithDb());
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/at least two characters/i);
});

test("global airline directory search clearly reports missing licensed provider",async()=>{
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?search=Example"),envWithDb());
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.status,"AIRLINE_PROVIDER_NOT_CONFIGURED");
  assert.deepEqual(body.airlines,[]);
});

test("global airline directory normalizes IATA and ICAO carrier codes",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>{
    assert.ok(String(url).includes("/airlines?"));
    return new Response(JSON.stringify({data:[
      {airline_name:"Example Air",iata_code:"AB",icao_code:"EXA",country_name:"Exampleland"},
      {name:"Regional Example",iata_code:null,icao_code:"REX",country:"Exampleland"}
    ]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?search=Example"),envWithDb({AVIATIONSTACK_API_KEY:"test-only-key"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"LIVE_AIRLINE_RESULTS");
    assert.deepEqual(body.airlines.map(x=>[x.name,x.iataCode,x.icaoCode]),[["Example Air","AB","EXA"],["Regional Example","","REX"]]);
  }finally{globalThis.fetch=originalFetch;}
});

test("aviation schedule lookup validates airport, airline and date",async()=>{
  const response=await worker.fetch(req("airport=BADCODE&airline=AA&date=2027-01-01"),envWithDb());
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/valid destination airport/i);
});

test("aviation schedule lookup respects the provider-wide ten-second cooldown",async()=>{
  const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const db={prepare(){return {first:async()=>null,bind(){return {first:async()=>({n:0}),run:async()=>({meta:{changes:1}})};}};}};
  const response=await worker.fetch(req("airport=MEX&airline=AM&date="+date),envWithDb({DB:db,AVIATIONSTACK_API_KEY:"test-only-key"}));
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.status,"SCHEDULE_RATE_LIMITED");
  assert.equal(body.retryAfterSeconds,10);
});

test("aviation schedule lookup clearly reports missing provider credentials",async()=>{
  const response=await worker.fetch(req("airport=MEX&airline=AM&date=2027-01-01"),envWithDb());
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.status,"SCHEDULE_PROVIDER_NOT_CONFIGURED");
  assert.deepEqual(body.flights,[]);
});

test("aviation schedule date is interpreted in the traveler's supplied time zone",async()=>{
  const originalFetch=globalThis.fetch;
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const values=Object.fromEntries(parts.filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
  const localDate=values.year+"-"+values.month+"-"+values.day;
  let requestedUrl="";
  globalThis.fetch=async url=>{requestedUrl=String(url);return new Response(JSON.stringify({data:[]}),{status:200,headers:{"content-type":"application/json"}});};
  try{
    const response=await worker.fetch(req("airport=MEX&airline=AM&date="+localDate+"&timezone=America%2FMexico_City"),envWithDb({AVIATIONSTACK_API_KEY:"test-only-key"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"NO_MATCHING_SCHEDULED_FLIGHTS");
    assert.match(requestedUrl,/timetable/,"the selected local travel date should use the current-day timetable endpoint");
  }finally{globalThis.fetch=originalFetch;}
});

test("aviation schedule lookup returns only selected airline arrivals for destination airport",async()=>{
  const originalFetch=globalThis.fetch;
  const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
  let requestedUrl="";
  globalThis.fetch=async url=>{
    requestedUrl=String(url);
    return new Response(JSON.stringify({data:[
      {airline:{iataCode:"AM",name:"Aeromexico"},flight:{iataNumber:"AM123"},departure:{iataCode:"GDL",scheduledTime:"08:00"},arrival:{iataCode:"MEX",scheduledTime:"09:00"}},
      {airline:{iataCode:"AA",name:"American Airlines"},flight:{iataNumber:"AA456"},departure:{iataCode:"DFW",scheduledTime:"08:00"},arrival:{iataCode:"MEX",scheduledTime:"10:00"}},
      {airline:{iataCode:"AM",name:"Aeromexico"},flight:{iataNumber:"AM789"},departure:{iataCode:"CUN",scheduledTime:"11:00"},arrival:{iataCode:"CUN",scheduledTime:"13:00"}},
      {airline:{icaoCode:"EXA",name:"Example Regional"},flight:{icaoNumber:"EXA999"},departure:{iataCode:"GDL",scheduledTime:"12:00"},arrival:{iataCode:"MEX",scheduledTime:"14:00"}}
    ]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const response=await worker.fetch(req("airport=MEX&airline=AM&date="+date),envWithDb({AVIATIONSTACK_API_KEY:"test-only-key"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"LIVE_SCHEDULE_RESULTS");
    assert.match(requestedUrl,/flightsFuture/);
    assert.equal(new URL(requestedUrl).searchParams.get("access_key"),"test-only-key");
    assert.equal(new URL(requestedUrl).searchParams.get("airline_iata"),"AM");
    assert.deepEqual(body.flights.map(x=>x.flightNumber),["AM123"]);
    assert.equal(body.flights[0].arrivalAirport,"MEX");
    const icaoResponse=await worker.fetch(req("airport=MEX&airline=EXA&date="+date),envWithDb({AVIATIONSTACK_API_KEY:"test-only-key"}));
    const icaoBody=await icaoResponse.json();
    assert.equal(icaoBody.status,"LIVE_SCHEDULE_RESULTS");
    assert.deepEqual(icaoBody.flights.map(x=>x.flightNumber),["EXA999"],"ICAO-only airline schedules must use the ICAO flight designator");
    assert.equal(new URL(requestedUrl).searchParams.get("airline_icao"),"EXA");
  }finally{globalThis.fetch=originalFetch;}
});
