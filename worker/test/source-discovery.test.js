import test from "node:test";
import assert from "node:assert/strict";
import { runGlobalSourceDiscovery, reviewLegalSourceCandidate } from "../src/source-discovery.js";

function fakeDb({candidate={id:"candidate-1",title:"Official immigration authority",url:"https://immigration.gov.example/visa",domain:"immigration.gov.example",review_status:"needs_review"}}={}) {
  const calls=[];
  const batchCalls=[];
  return {
    calls,
    batchCalls,
    async batch(statements){
      batchCalls.push(statements);
      return Promise.all(statements.map(statement=>statement.run()));
    },
    prepare(sql){
      return {
        bind(...args){return {
          sql,args,
          async first(){calls.push({sql,args,kind:"first"});return candidate;},
          async run(){calls.push({sql,args,kind:"run"});return {meta:{changes:1}};},
          async all(){calls.push({sql,args,kind:"all"});return {results:[]};}
        };},
        async first(){calls.push({sql,kind:"first"});return candidate;},
        async all(){calls.push({sql,kind:"all"});return {results:[]};}
      };
    }
  };
}

test("zero-cost official source discovery captures a bounded batch from the public 120+ country catalogue",async()=>{
  const previous=globalThis.fetch;
  const codes=Array.from({length:120},(_,i)=>String.fromCharCode(65+Math.floor(i/26))+String.fromCharCode(65+i%26));
  const destinations=codes.map(code=>({iso2:code,name:"Country "+code,url:"https://travelrequirements.info/data/destinations/"+code+".json"}));
  const calls=[];
  globalThis.fetch=async url=>{
    const value=String(url);calls.push(value);
    if(value.endsWith("/data/index.json"))return Response.json({destinations});
    if(value.endsWith("/data/official-visa-sites.json"))return Response.json({destinations:[]});
    if(value.endsWith("/data/destinations/AA.json"))return Response.json({iso2:"AA",meta:{primarySources:[{type:"government",name:"AA Immigration Authority",url:"https://gov.example/immigration/visa"}]}});
    throw new Error("Unexpected catalogue URL "+value);
  };
  const dbCalls=[];
  const DB={prepare(sql){return {bind(...args){return {
    async first(){dbCalls.push({sql,args,kind:"first"});if(sql.includes("SELECT next_index"))return null;if(sql.includes("SELECT COUNT(*)"))return {total:0};return null;},
    async all(){dbCalls.push({sql,args,kind:"all"});return {results:[]};},
    async run(){dbCalls.push({sql,args,kind:"run"});return {meta:{changes:1}};}
  };},async first(){dbCalls.push({sql,kind:"first"});return null;},async all(){dbCalls.push({sql,kind:"all"});return {results:[]};}};}};
  try{
    const result=await runGlobalSourceDiscovery({DB,BRAVE_SEARCH_API_KEY:"legacy-secret",AI:{run(){throw new Error("AI must not be used for source capture");}}},{batchSize:1});
    assert.equal(result.configured,true);assert.equal(result.queried,true);
    assert.equal(result.totalDestinations,120);assert.equal(result.countriesProcessed,1);
    assert.equal(result.added,1);
    assert.equal(result.classification,"OFFICIAL_SOURCE_CANDIDATES_NEEDS_RECHECK_NOT_FSG_VERIFIED");
    assert.ok(calls.some(url=>url.endsWith("/data/index.json")));
    assert.ok(calls.some(url=>url.endsWith("/data/destinations/AA.json")));
    assert.ok(!calls.some(url=>url.includes("brave")||url.includes("search")));
    const insert=dbCalls.find(call=>call.sql.includes("INSERT OR IGNORE INTO legal_sources"));
    assert.ok(insert);assert.equal(insert.args[6],"https://gov.example/immigration/visa");
    assert.doesNotMatch(insert.sql,/verification_status\s*=\s*['"]verified['"]/i);
  }finally{globalThis.fetch=previous;}
});

test("free official source discovery skips safely on D1 daily quota exhaustion",async()=>{
  const previous=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:"A"+String.fromCharCode(65+i%26),name:"Country "+i,url:"https://travelrequirements.info/data/destinations/AA.json"}));
  globalThis.fetch=async url=>String(url).endsWith("/data/index.json")?Response.json({destinations}):Response.json({destinations:[]});
  const DB={prepare(){return {bind(){return {async first(){throw new Error("D1 daily row read limit exceeded [code:7500]");},async all(){throw new Error("D1 daily row read limit exceeded [code:7500]");},async run(){throw new Error("D1 daily row read limit exceeded [code:7500]");}};}};}};
  try{
    const result=await runGlobalSourceDiscovery({DB},{batchSize:1});
    assert.equal(result.skipped,true);assert.equal(result.queried,false);
    assert.equal(result.added,0);assert.equal(result.reason,"D1_DAILY_ROW_READ_LIMIT");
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
  assert.equal(db.batchCalls.length,1,"approval must use one transactional D1 batch");
  assert.equal(db.batchCalls[0].length,2,"source insert and candidate transition must commit together");
  const [insertStatement,updateStatement]=db.batchCalls[0];
  assert.match(insertStatement.sql,/WHERE EXISTS \(SELECT 1 FROM legal_source_discovery_candidates WHERE id=\? AND review_status='needs_review'\)/);
  assert.match(updateStatement.sql,/review_status='needs_review' AND EXISTS \(SELECT 1 FROM legal_sources WHERE id=\?\)/);
  const insertedSource=db.calls.find(c=>c.sql.includes("INSERT INTO legal_sources"));
  assert.ok(insertedSource);
  assert.equal(insertedSource.args[6],"https://gov.example/official-visa-source");
  assert.ok(db.calls.some(c=>c.sql.includes("verification_source_url")));
});

test("admin source-discovery diagnostics never report paid search as configured", async () => {
  const { adminLegalSourceCandidates } = await import("../src/source-discovery.js");
  const db = fakeDb();
  db.prepare = () => ({ first: async () => null, all: async () => ({ results: [] }), bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }) });
  const result = await adminLegalSourceCandidates({ DB: db, BRAVE_SEARCH_API_KEY: "legacy-secret" });
  assert.equal(result.configured, false);
  assert.equal(result.freeCatalogueAvailable, true);
  assert.equal(result.paidSearchEnabled, false);
  assert.equal(result.discoveryMode, "FREE_OFFICIAL_SOURCE_CATALOGUE");
});
