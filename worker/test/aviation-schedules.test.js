import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { normalizeOagFlight } from "../src/aviation.js";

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
function adminEnv(extra={}){
  const env=envWithDb(extra);
  env.DB={
    prepare(sql){
      return {
        bind(){return this;},
        async first(){
          if(sql.includes("FROM sessions s JOIN users u"))return {id:"oag-admin-id",email:"oag-admin@example.com",role:"admin",status:"active",session_id:"oag-admin-session"};
          if(sql.includes("SELECT SUM("))return {recent:0,daily:0};
          return {n:0};
        },
        async all(){return {results:[]};},
        async run(){return {meta:{changes:1}};}
      };
    }
  };
  return env;
}
async function adminCookie(secret){
  const sid="oag-admin-session";
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=Buffer.from(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(sid))).toString("base64url");
  return "__Host-fsg_session="+encodeURIComponent(sid+"."+signature);
}
async function adminOagReq(query,env){
  return new Request("https://api.example.test/api/aviation/oag-flights?"+query,{method:"GET",headers:{Cookie:await adminCookie(env.SESSION_SECRET)}});
}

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


test("OAG Flight Info reports configured credentials separately from verified authentication",async()=>{
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/oag-provider-status"),envWithDb({OAG_SUBSCRIPTION_KEY:"configured-test-key-123456"}));
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.configured,true);
  assert.equal(body.authenticationVerified,false);
  assert.equal(body.status,"CONFIGURED_NOT_YET_AUTHENTICATED");
});

test("OAG Flight Info refuses a lookup without a server-side subscription key",async()=>{
  const originalFetch=globalThis.fetch;let called=false;
  globalThis.fetch=async()=>{called=true;throw new Error("OAG must not be called without a key");};
  try{
    const date=new Date(Date.now()+86400000).toISOString().slice(0,10);
    const env=adminEnv();
    const response=await worker.fetch(await adminOagReq("date="+date+"&origin=MEX",env),env);
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"OAG_PROVIDER_NOT_CONFIGURED");
    assert.deepEqual(body.flights,[]);
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG Flight Info validates date, airport, carrier and flight-number query before provider access",async()=>{
  const originalFetch=globalThis.fetch;let called=false;
  globalThis.fetch=async()=>{called=true;throw new Error("invalid OAG query must not reach provider");};
  try{
    const env=adminEnv({OAG_SUBSCRIPTION_KEY:"configured-test-key-123456"});
    for(const query of ["date=2027-02-30&origin=MEX","date=2027-01-15&origin=BADCODE","date=2027-01-15&carrier=A","date=2027-01-15&flightNumber=123"]){
      const response=await worker.fetch(await adminOagReq(query,env),env);
      assert.equal(response.status,400);
    }
    assert.equal(called,false);
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG Flight Info maps real provider fields and keeps the subscription key server-side",async()=>{
  const originalFetch=globalThis.fetch;let requestedUrl="",requestedKey="";
  globalThis.fetch=async(url,options)=>{
    requestedUrl=String(url);requestedKey=options?.headers?.["Subscription-Key"]||"";
    return new Response(JSON.stringify({data:[{
      carrier:{iata:"AM",icao:"AMX",name:"Aeromexico"},flightNumber:"123",
      departure:{airport:{iata:"MEX"},date:{local:"2027-01-15"},time:{local:"08:10"}},
      arrival:{airport:{iata:"JFK"},date:{local:"2027-01-15"},time:{local:"13:45"}},
      elapsedTime:275,aircraftType:{iata:"738"}
    }],paging:{totalCount:1}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const date="2027-01-15",secret="configured-test-key-123456";
    const env=adminEnv({OAG_SUBSCRIPTION_KEY:secret});
    const response=await worker.fetch(await adminOagReq("date="+date+"&origin=MEX&destination=JFK&carrier=AM&flightNumber=123",env),env);
    const body=await response.json();
    assert.equal(response.status,200);
    assert.equal(body.status,"OAG_SCHEDULE_RESULTS");
    assert.equal(body.provider,"OAG Flight Info v2");
    assert.equal(body.flights.length,1);
    assert.deepEqual(body.flights[0],{flightNumber:"AM123",carrierCode:"AM",carrierName:"Aeromexico",departureAirport:"MEX",arrivalAirport:"JFK",departureDate:date,departureTime:"08:10",arrivalDate:date,arrivalTime:"13:45",durationMinutes:275,aircraftType:"738",source:"OAG Flight Info v2"});
    assert.equal(new URL(requestedUrl).searchParams.get("DepartureAirport"),"MEX");
    assert.equal(new URL(requestedUrl).searchParams.get("ArrivalAirport"),"JFK");
    assert.equal(new URL(requestedUrl).searchParams.get("CarrierCode"),"AM");
    assert.equal(new URL(requestedUrl).searchParams.get("FlightNumber"),"123");
    assert.equal(requestedKey,secret);
    assert.equal(JSON.stringify(body).includes(secret),false);
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG authentication and quota failures are reported distinctly without fabricating flights",async()=>{
  const originalFetch=globalThis.fetch;
  try{
    for(const [status,expected] of [[401,"OAG_AUTHENTICATION_FAILED"],[429,"OAG_QUOTA_OR_RATE_LIMIT"]]){
      globalThis.fetch=async()=>new Response(JSON.stringify({error:"provider response"}),{status});
      const env=adminEnv({OAG_SUBSCRIPTION_KEY:"configured-test-key-123456"});
      const response=await worker.fetch(await adminOagReq("date=2027-01-15&origin=MEX",env),env);
      const body=await response.json();
      assert.equal(response.status,200);
      assert.equal(body.status,expected);
      assert.deepEqual(body.flights,[]);
    }
  }finally{globalThis.fetch=originalFetch;}
});

test("OAG normalization rejects incomplete provider rows rather than inventing route data",()=>{
  assert.equal(normalizeOagFlight({carrier:{iata:"AM"},flightNumber:"123",departure:{airport:{iata:"MEX"}}}),null);
  assert.equal(normalizeOagFlight({carrier:{iata:"AM"},flightNumber:"ABC",departure:{airport:{iata:"MEX"}},arrival:{airport:{iata:"JFK"}}}),null);
});


test("OAG schedule evaluation endpoint remains Admin-only and is not a public flight-number feed",async()=>{
  const env=envWithDb({OAG_SUBSCRIPTION_KEY:"configured-test-key-123456"});
  const response=await worker.fetch(new Request("https://api.example.test/api/aviation/oag-flights?date=2027-01-15&origin=MEX"),env);
  assert.equal(response.status,403);
  assert.match((await response.json()).error,/admin/i);
});
