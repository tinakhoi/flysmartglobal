import test from "node:test";
import assert from "node:assert/strict";
import { runGlobalSourceDiscovery, reviewLegalSourceCandidate } from "../src/source-discovery.js";

function fakeDb({candidate={id:"candidate-1",title:"Official immigration authority",url:"https://immigration.gov.example/visa",domain:"immigration.gov.example",review_status:"needs_review"}}={}) {
  const calls=[];
  return {
    calls,
    prepare(sql){
      return {
        bind(...args){return {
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

test("paid search discovery stays disabled even when a legacy Brave key is present",async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>{throw new Error("paid search must never be called under the zero-cost visa-data policy");};
  try{
    const db=fakeDb();
    const result=await runGlobalSourceDiscovery({DB:db,BRAVE_SEARCH_API_KEY:"legacy-configured-key",AI:{run(){throw new Error("AI triage must not run on paid-search candidates");}}},{force:true});
    assert.equal(result.configured,false);
    assert.equal(result.queried,false);
    assert.equal(result.added,0);
    assert.equal(result.reason,"ZERO_COST_OFFICIAL_SOURCE_CATALOGUE_ONLY");
    assert.equal(db.calls.length,0,"disabled paid discovery must not consume D1 reads or writes");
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

test("admin source-discovery diagnostics never report paid search as configured", async () => {
  const { adminLegalSourceCandidates } = await import("../src/source-discovery.js");
  const db = fakeDb();
  db.prepare = () => ({ first: async () => null, all: async () => ({ results: [] }), bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }) });
  const result = await adminLegalSourceCandidates({ DB: db, BRAVE_SEARCH_API_KEY: "legacy-secret" });
  assert.equal(result.configured, false);
  assert.equal(result.paidSearchEnabled, false);
  assert.equal(result.discoveryMode, "FREE_OFFICIAL_SOURCE_CATALOGUE");
});
