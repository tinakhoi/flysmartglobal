import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function makeCache(){
  const entries=new Map();
  return {
    entries,
    async match(request){const response=entries.get(request.url);return response?response.clone():undefined;},
    async put(request,response){entries.set(request.url,response.clone());}
  };
}

function makeEnv({failReads=false}={}){
  let reads=0;
  const DB={prepare(sql){
    return {sql,values:[],bind(...values){this.values=values;return this;},async first(){
      reads++;
      if(failReads)throw new Error("D1_DAILY_ROW_READ_LIMIT");
      if(sql.includes("COUNT(DISTINCT country_code)"))return {n:12,countries:4};
      if(sql.includes("COUNT(DISTINCT ss.source_id)"))return {sourcesWithSnapshots:3,snapshots:8};
      if(sql.includes("visa_reference_sync_state"))return null;
      if(sql.includes("visa_reference_sync_failures"))return {total:0,open:0,latest:null};
      return {n:0};
    }};
  }};
  return {env:{DB,SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:"coverage-cache-test-secret"},get reads(){return reads;}};
}

test("public legal coverage caches successful aggregate response at the edge",async()=>{
  const previousCaches=globalThis.caches;
  const cache=makeCache();
  globalThis.caches={default:cache};
  const state=makeEnv();
  const request=()=>new Request("https://flysmartglobal.pages.dev/api/legal/coverage",{headers:{Origin:"https://flysmartglobal.pages.dev",Accept:"application/json"}});
  try{
    const first=await worker.fetch(request(),state.env);
    assert.equal(first.status,200);
    assert.match(first.headers.get("cache-control"),/max-age=60/);
    assert.ok((first.headers.get("vary")||"").includes("Origin"),"cached response must vary by request origin");
    const payload=await first.json();
    assert.equal(payload.ok,true);
    assert.equal(state.reads,11,"first request should execute the eleven aggregate reads");
    assert.equal(cache.entries.size,1);

    const second=await worker.fetch(request(),state.env);
    assert.equal(second.status,200);
    assert.deepEqual(await second.json(),payload);
    assert.equal(state.reads,11,"cached request must not consume additional D1 reads");
  }finally{
    if(previousCaches===undefined)delete globalThis.caches;else globalThis.caches=previousCaches;
  }
});

test("D1 quota failures are never cached as successful coverage",async()=>{
  const previousCaches=globalThis.caches;
  const cache=makeCache();
  globalThis.caches={default:cache};
  const state=makeEnv({failReads:true});
  const request=()=>new Request("https://flysmartglobal.pages.dev/api/legal/coverage",{headers:{Origin:"https://flysmartglobal.pages.dev"}});
  try{
    const response=await worker.fetch(request(),state.env);
    assert.equal(response.status,503);
    assert.equal((await response.json()).ok,false);
    assert.equal(cache.entries.size,0,"failed D1 responses must not poison the edge cache");
  }finally{
    if(previousCaches===undefined)delete globalThis.caches;else globalThis.caches=previousCaches;
  }
});
