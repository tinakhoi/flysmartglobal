import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { normalizeOagSchedule } from "../src/aviation.js";

function envWithDb(extra={}){
  return {
    DB:{
      prepare(){
        return {first:async()=>({n:0}),bind(){return {first:async()=>({n:0}),run:async()=>({meta:{changes:1}})};}};
      }
    },
    SESSION_SECRET:"test-session-secret",
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    ...extra
  };
}
function req(query){return new Request("https://api.example.test/api/aviation/airport-arrivals?"+query,{method:"GET"});}
function statusReq(query){return new Request("https://api.example.test/api/aviation/flight-status?"+query,{method:"GET"});}

test("known-flight status lookup is public for pre-booking visitors when provider is not configured",async()=>{
  const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date="+date),envWithDb());
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.status,"FLIGHTBYTE_PROVIDER_NOT_CONFIGURED");
});

test("global airline directory search requires a meaningful query",async()=>{
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?search=A"),envWithDb());
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/at least two characters/i);
});
test("global airline directory can return the full active carrier list for the native dropdown",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>{assert.match(String(url),/staticdata\.dev\/v1\/airlines\.json/);return new Response(JSON.stringify([{name:"Alpha Air",iata:"AA",icao:"AAA",country:"Aland",active:true},{name:"Inactive Air",iata:"ZZ",icao:"ZZZ",active:false}]),{status:200,headers:{"content-type":"application/json"}});};
  try{
    const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?all=1"),envWithDb());
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"LIVE_AIRLINE_RESULTS");
    assert.equal(body.airlines.length,1);
    assert.equal(body.datasetRecords,1);
    assert.equal(body.airlines[0].name,"Alpha Air");
  }finally{globalThis.fetch=originalFetch;}
});
test("global airline directory offset pagination returns the next carrier page",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify([
    {name:"Alpha Air",iata:"AA",icao:"AAA",country:"Aland",active:true},
    {name:"Beta Air",iata:"BB",icao:"BBB",country:"Bland",active:true}
  ]),{status:200,headers:{"content-type":"application/json"}});
  try{
    const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?all=1&offset=1"),envWithDb());
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.offset,1);
    assert.equal(body.airlines.length,1);
    assert.equal(body.airlines[0].name,"Beta Air");
    assert.equal(body.hasMore,false);
  }finally{globalThis.fetch=originalFetch;}
});
test("global airline directory rejects malformed pagination offsets",async()=>{
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?all=1&offset=1.5"),envWithDb());
  assert.equal(response.status,400);
});
test("global airline directory searches the ODbL community catalogue without paid Aviationstack",async()=>{
  const originalFetch=globalThis.fetch;let requested="";
  globalThis.fetch=async url=>{requested=String(url);return new Response(JSON.stringify([{name:"Example Air",iata:"EA",icao:"EXA",country:"Exampleland",callsign:"EXAMPLE",active:true},{name:"Closed Air",iata:"CA",icao:"CLA",active:false}]),{status:200,headers:{"content-type":"application/json"}});};
  try{
    const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airlines?search=Example"),envWithDb({AVIATIONSTACK_API_KEY:"must-not-be-used"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"LIVE_AIRLINE_RESULTS");
    assert.equal(body.airlines.length,1);
    assert.equal(body.airlines[0].iataCode,"EA");
    assert.equal(body.airlines[0].icaoCode,"EXA");
    assert.equal(body.license,"ODbL-1.0");
    assert.match(body.attribution,/OpenFlights/);
    assert.match(requested,/staticdata\.dev\/v1\/airlines\.json/);
  }finally{globalThis.fetch=originalFetch;}
});
test("aviation schedule lookup validates airport, airline and calendar date",async()=>{
  const response=await worker.fetch(req("airport=BADCODE&airline=AA&date=2027-01-01"),envWithDb());
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/valid destination airport/i);
  const invalidDate=await worker.fetch(req("airport=MEX&airline=AA&date=2027-02-30"),envWithDb());
  assert.equal(invalidDate.status,400);
});
test("scheduled-arrival lookup accepts an ICAO-only carrier reference",async()=>{
  const originalFetch=globalThis.fetch;let called=false;
  globalThis.fetch=async()=>{called=true;throw new Error("schedule provider must remain disabled without commercial license");};
  try{
    const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
    const response=await worker.fetch(req("airport=MEX&airlineIcao=AMX&date="+date),envWithDb());
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"SCHEDULE_PROVIDER_NOT_CONFIGURED");
    assert.equal(body.provider,"FlightAware AeroAPI");
    assert.deepEqual(body.flights,[]);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});
test("global airport-arrival schedules remain explicitly unavailable without paid provider calls",async()=>{
  const originalFetch=globalThis.fetch;let called=false;
  globalThis.fetch=async()=>{called=true;throw new Error("paid schedule provider must never be called");};
  try{
    const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
    const response=await worker.fetch(req("airport=MEX&airline=AM&date="+date),envWithDb({AVIATIONSTACK_API_KEY:"must-not-be-used"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"SCHEDULE_PROVIDER_NOT_CONFIGURED");
    assert.deepEqual(body.flights,[]);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});
test("FreeAirportDB country directory is paginated and normalizes airport identifiers",async()=>{
  const originalFetch=globalThis.fetch;let requestedUrl="";
  globalThis.fetch=async url=>{
    requestedUrl=String(url);
    return new Response(JSON.stringify({total:1,limit:100,offset:0,data:[
      {code:"KJFK",iata:"JFK",icao:"KJFK",name:"John F Kennedy International",country_code:"US",municipality:"New York",type:"large_airport",time_zone:"America/New_York"},
      {code:"KYYZ",iata:"YYZ",icao:"CYYZ",name:"Wrong country",country_code:"CA",municipality:"Toronto"}
    ]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const response=await worker.fetch(new Request("https://api.example.test/api/aviation/airports?country=US&offset=0"),envWithDb());
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"AIRPORTS_LIVE");
    assert.equal(body.airports.length,1);
    assert.equal(body.airports[0].iata,"JFK");
    assert.equal(body.airports[0].icao,"KJFK");
    assert.equal(body.airports[0].timeZone,"America/New_York");
    assert.equal(body.license,"CC-BY-4.0");
    assert.ok(requestedUrl.startsWith("https://api.freeairportdb.com/v1/airports?"));
    assert.equal(new URL(requestedUrl).searchParams.get("country"),"US");
  }finally{globalThis.fetch=originalFetch;}
});
test("FlightByte lookup clearly reports a missing free API key without making a request",async()=>{
  const originalFetch=globalThis.fetch;let called=false;
  globalThis.fetch=async()=>{called=true;throw new Error("no provider key should mean no request");};
  try{
    const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-01-15"),envWithDb());
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"FLIGHTBYTE_PROVIDER_NOT_CONFIGURED");
    assert.equal(body.flight,null);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});
test("FlightByte lookup validates carrier, flight number and date before provider access",async()=>{
  const response=await worker.fetch(statusReq("carrier=A&flightNumber=123&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
  assert.equal(response.status,400);
  const invalidDate=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-02-30"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
  assert.equal(invalidDate.status,400);
  const tooLong=await worker.fetch(statusReq("carrier=AA&flightNumber=12345&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
  assert.equal(tooLong.status,400);
});
test("FlightByte 429 responses distinguish monthly free quota from per-minute throttling",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({window:"month",retryAfterSeconds:3600}),{status:429,headers:{"content-type":"application/json","Retry-After":"3600"}});
  try{
    const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
    const body=await response.json();
    assert.equal(body.status,"FLIGHTBYTE_FREE_QUOTA_REACHED");
    assert.equal(body.quotaWindow,"month");
  }finally{globalThis.fetch=originalFetch;}
  globalThis.fetch=async()=>new Response(JSON.stringify({window:"minute",retryAfterSeconds:30}),{status:429,headers:{"content-type":"application/json","Retry-After":"30"}});
  try{
    const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
    const body=await response.json();
    assert.equal(body.status,"FLIGHTBYTE_RATE_LIMITED");
    assert.equal(body.retryAfterSeconds,30);
  }finally{globalThis.fetch=originalFetch;}
});
test("FlightByte 402 plan allowance is not misreported as monthly lookup quota",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({error:"plan allowance"}),{status:402,headers:{"content-type":"application/json"}});
  try{
    const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"test"}));
    const body=await response.json();
    assert.equal(body.status,"FLIGHTBYTE_WATCH_LIMIT_REACHED");
    assert.match(body.message,/does not create a watched-flight subscription/i);
  }finally{globalThis.fetch=originalFetch;}
});
test("FlightByte lookup uses the Worker secret and returns the provider flight snapshot",async()=>{
  const originalFetch=globalThis.fetch;let requestedUrl="",requestedKey="";
  globalThis.fetch=async(url,options)=>{requestedUrl=String(url);requestedKey=options.headers["x-api-key"];return new Response(JSON.stringify({
    flightKey:"AA123:2027-01-15@MEX-JFK",carrier:{iata:"AA",name:"American Airlines"},status:{phase:"scheduled",delayed:false},
    departure:{airport:{iata:"MEX"},gate:"A2",times:{scheduledGate:{local:"2027-01-15T08:00:00"}}},
    arrival:{airport:{iata:"JFK"}}
  }),{status:200,headers:{"content-type":"application/json"}});};
  try{
    const response=await worker.fetch(statusReq("carrier=AA&flightNumber=123&date=2027-01-15"),envWithDb({FLIGHTBYTE_API_KEY:"server-only-test-key"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"FLIGHT_STATUS_LIVE");
    assert.equal(body.flight.flightKey,"AA123:2027-01-15@MEX-JFK");
    assert.ok(requestedUrl.startsWith("https://api.flightbyte.dev/v1/flights/"));
    assert.equal(requestedKey,"server-only-test-key");
  }finally{globalThis.fetch=originalFetch;}
});


test("OAG schedule normalizer validates carrier, airport, effective dates and overnight arrival date",()=>{
  const row={carrierCode:{iata:"AM",icao:"AMX"},flightNumber:123,serviceSuffix:"",departure:{airport:{iata:"JFK"},passengerLocalTime:"22:30"},arrival:{airport:{iata:"MEX"},passengerLocalTime:"01:15"},arrivalIntervalDays:1,effectivePeriod:{startDate:"2027-01-01",endDate:"2027-12-31"},legDaysOfOperation:["friday"],oagFingerprint:"oag-test-fingerprint"};
  const normalized=normalizeOagSchedule(row,{airport:"MEX",airline:"AM",departureDate:"2027-01-01",arrivalDate:"2027-01-02"});
  assert.equal(normalized.flightNumber,"AM123");
  assert.equal(normalized.departureTime,"2027-01-01T22:30");
  assert.equal(normalized.arrivalTime,"2027-01-02T01:15");
  assert.equal(normalized.timesAreLocal,true);
  assert.equal(normalized.source,"OAG Schedules API");
  assert.equal(normalizeOagSchedule(row,{airport:"JFK",airline:"AM",departureDate:"2027-01-01",arrivalDate:"2027-01-02"}),null);
  assert.equal(normalizeOagSchedule(row,{airport:"MEX",airline:"AA",departureDate:"2027-01-01",arrivalDate:"2027-01-02"}),null);
  assert.equal(normalizeOagSchedule(row,{airport:"MEX",airline:"AM",departureDate:"2027-01-02",arrivalDate:"2027-01-02"}),null);
});

test("OAG published-arrival lookup uses server secret, filters schedule records and never fabricates flights",async()=>{
  const originalFetch=globalThis.fetch;let requestedUrl="",requestedKey="";
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const departureDate=new Date(Date.parse(tomorrow+"T00:00:00Z")-86400000).toISOString().slice(0,10);
  globalThis.fetch=async(url,options)=>{
    requestedUrl=String(url);requestedKey=options.headers["Subscription-Key"];
    return new Response(JSON.stringify({data:[
      {carrierCode:{iata:"AM",icao:"AMX"},flightNumber:123,departure:{airport:{iata:"JFK"},passengerLocalTime:"22:30"},arrival:{airport:{iata:"MEX"},passengerLocalTime:"01:15"},arrivalIntervalDays:1,effectivePeriod:{startDate:departureDate,endDate:tomorrow},oagFingerprint:"live-oag-test"},
      {carrierCode:{iata:"AM",icao:"AMX"},flightNumber:999,departure:{airport:{iata:"JFK"},passengerLocalTime:"08:00"},arrival:{airport:{iata:"CUN"},passengerLocalTime:"12:00"},arrivalIntervalDays:0,effectivePeriod:{startDate:departureDate,endDate:tomorrow}}
    ]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const response=await worker.fetch(req("airport=MEX&airline=AM&date="+tomorrow),envWithDb({OAG_SUBSCRIPTION_KEY:"server-only-oag-subscription-test"}));
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"LIVE_SCHEDULE_RESULTS");
    assert.equal(body.provider,"OAG Schedules API");
    assert.equal(body.flights.length,1);
    assert.equal(body.flights[0].flightNumber,"AM123");
    assert.equal(body.flights[0].arrivalTime,tomorrow+"T01:15");
    assert.ok(requestedUrl.startsWith("https://api.oag.com/flights?"));
    assert.equal(new URL(requestedUrl).searchParams.get("ArrivalAirport"),"MEX");
    assert.equal(new URL(requestedUrl).searchParams.get("IataCarrierCode"),"AM");
    assert.equal(requestedKey,"server-only-oag-subscription-test");
    assert.equal(JSON.stringify(body).includes("server-only-oag-subscription-test"),false);
  }finally{globalThis.fetch=originalFetch;}
});
