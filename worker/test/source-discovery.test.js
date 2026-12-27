import test from "node:test";
import assert from "node:assert/strict";
import { runGlobalSourceDiscovery, reviewLegalSourceCandidate } from "../src/source-discovery.js";

function fakeDb({state={last_region_index:-1},candidate={id:"candidate-1",title:"Official immigration authority",url:"https://immigration.gov.example/visa",domain:"immigration.gov.example",review_status:"needs_review"}}={}) {
  const calls=[];
  return {
    calls,
    prepare(sql){
      return {
        bind(...args){return {
          async first(){calls.push({sql,args,kind:"first"});return sql.includes("legal_source_discovery_state")?state:candidate;},
          async run(){calls.push({sql,args,kind:"run"});return {meta:{changes:1}};},
          async all(){calls.push({sql,args,kind:"all"});return {results:[]};}
        };},
        async first(){calls.push({sql,kind:"first"});return state;},
        async all(){calls.push({sql,kind:"all"});return {results:[]};}
      };
    }
  };
}

test("worldwide source discovery safely stays disabled without the Brave key",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>{throw new Error("fetch must not run without a key");};
  try{
    const result=await runGlobalSourceDiscovery({DB:fakeDb()});
    assert.equal(result.configured,false);
    assert.equal(result.queried,false);
    assert.equal(result.added,0);
  }finally{globalThis.fetch=previous;}
});

test("source discovery sweeps every region, stores HTTPS candidates and triages one per region",async()=>{
  const previous=globalThis.fetch;
  const requested=[];
  globalThis.fetch=async(url,options)=>{
    requested.push(String(url));
    assert.equal(options.headers["X-Subscription-Token"],"test-key");
    return new Response(JSON.stringify({web:{results:[
      {title:"Official immigration authority",url:"https://immigration.gov.example/visa",description:"Government visa portal"},
      {title:"Unsafe candidate",url:"http://example.com/visa",description:"Not HTTPS"}
    ]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  const db=fakeDb();
  const env={DB:db,BRAVE_SEARCH_API_KEY:"test-key",AI:{async run(){return {response:JSON.stringify({official_likelihood:"high",authority_name:"Example Immigration",country_code:"EX",topic:"visa",reason:"The snippet identifies a government authority."})};}}};
  try{
    const result=await runGlobalSourceDiscovery(env);
    assert.equal(result.configured,true);
    assert.equal(result.region,"Global");
    assert.equal(result.regions.length,5);
    assert.deepEqual(result.regions.map(x=>x.name),["Africa","Americas","Asia-Pacific","Europe","Middle East"]);
    assert.equal(result.results,10);
    assert.equal(result.added,5);
    assert.equal(result.aiTriage.length,5);
    assert.ok(result.aiTriage.every(x=>x.status==="analyzed"));
    assert.equal(requested.length,5,"one Brave query must cover each world region in the same six-hour sweep");
    assert.ok(requested.every(url=>new URL(url).searchParams.get("country")==="ALL"));
    assert.ok(db.calls.some(c=>c.sql.includes("INSERT OR IGNORE INTO legal_source_discovery_candidates")));
    assert.ok(db.calls.some(c=>c.sql.includes("UPDATE legal_source_discovery_state")));
  }finally{globalThis.fetch=previous;}
});

test("source discovery enforces a six-hour cooldown to control search cost",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>{throw new Error("fetch must not run during cooldown");};
  const db=fakeDb({state:{last_region_index:0,last_success_at:new Date().toISOString()}});
  try{
    const result=await runGlobalSourceDiscovery({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.queried,false);
    assert.match(result.reason,/cooldown/);
  }finally{globalThis.fetch=previous;}
});

test("source discovery records exponential retry state after provider failure without advancing region",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>new Response("provider unavailable",{status:503});
  const db=fakeDb({state:{last_region_index:2,consecutive_failures:1}});
  try{
    const result=await runGlobalSourceDiscovery({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.queried,true);
    assert.equal(result.status,503);
    assert.equal(result.consecutiveFailures,2);
    assert.ok(result.retryAt);
    const failure=db.calls.find(c=>c.kind==="run"&&c.sql.includes("consecutive_failures")&&c.sql.includes("next_attempt_at"));
    assert.ok(failure,"retry metadata must be persisted in D1");
    assert.equal(failure.args[3],2);
    assert.equal(failure.args[1],503);
  }finally{globalThis.fetch=previous;}
});

test("manual source discovery can bypass the six-hour success cooldown",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({web:{results:[]}}),{status:200,headers:{"content-type":"application/json"}});
  const db=fakeDb({state:{last_region_index:0,last_success_at:new Date().toISOString()}});
  try{
    const result=await runGlobalSourceDiscovery({DB:db,BRAVE_SEARCH_API_KEY:"test-key"},{force:true});
    assert.equal(result.queried,true);
    assert.equal(result.region,"Global");
    assert.equal(result.regions.length,5);
  }finally{globalThis.fetch=previous;}
});

test("a failed manual search can retry before the prior successful six-hour window ends",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({web:{results:[]}}),{status:200,headers:{"content-type":"application/json"}});
  const db=fakeDb({state:{last_region_index:0,last_success_at:new Date(Date.now()-60*60*1000).toISOString(),consecutive_failures:1,next_attempt_at:new Date(Date.now()-1000).toISOString()}});
  try{
    const result=await runGlobalSourceDiscovery({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.queried,true);
    assert.equal(result.region,"Global");
    assert.equal(result.regions.length,5);
  }finally{globalThis.fetch=previous;}
});

test("source candidate approval requires human confirmation and a separate government verification URL",async()=>{
  const db=fakeDb();
  const env={DB:db};
  const admin={id:"admin-1"};
  const invalid=await reviewLegalSourceCandidate(env,admin,{candidateId:"candidate-1",decision:"approve",countryCode:"EX",agency:"Example Immigration",jurisdiction:"EX-NATIONAL",topic:"visa",confirmed:true});
  assert.equal(invalid.ok,false);
  assert.equal(invalid.status,400);
  const sameUrl=await reviewLegalSourceCandidate(env,admin,{candidateId:"candidate-1",decision:"approve",countryCode:"EX",agency:"Example Immigration",jurisdiction:"EX-NATIONAL",topic:"visa",confirmed:true,verificationUrl:"https://immigration.gov.example/visa",checkIntervalHours:24});
  assert.equal(sameUrl.ok,false);
  assert.equal(sameUrl.status,400);
  const approved=await reviewLegalSourceCandidate(env,admin,{candidateId:"candidate-1",decision:"approve",countryCode:"EX",agency:"Example Immigration",jurisdiction:"EX-NATIONAL",topic:"visa",confirmed:true,verificationUrl:"https://gov.example/official-visa-source",checkIntervalHours:24});
  assert.equal(approved.ok,true);
  assert.equal(approved.decision,"approved");
  const insertedSource=db.calls.find(c=>c.sql.includes("INSERT INTO legal_sources"));
  assert.ok(insertedSource);
  assert.equal(insertedSource.args[6],"https://gov.example/official-visa-source");
  assert.ok(db.calls.some(c=>c.sql.includes("verification_source_url")));
});
