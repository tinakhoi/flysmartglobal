import test from "node:test";
import assert from "node:assert/strict";
import { runGlobalNewsCollection } from "../src/global-news.js";

function fakeDb(state=null){
  const calls=[];
  return {calls,prepare(sql){return {bind(...args){return {
    async first(){calls.push({sql,args,kind:"first"});return state;},
    async run(){calls.push({sql,args,kind:"run"});return {meta:{changes:1}};},
    async all(){calls.push({sql,args,kind:"all"});return {results:[]};}
  };},async first(){calls.push({sql,kind:"first"});return state;},async all(){calls.push({sql,kind:"all"});return {results:[]};}};}};
}

test("scheduled global news collection stays disabled without a Brave key",async()=>{
  const previous=globalThis.fetch;globalThis.fetch=async()=>{throw new Error("unexpected fetch");};
  try{const result=await runGlobalNewsCollection({DB:fakeDb()});assert.equal(result.configured,false);assert.equal(result.queried,false);}
  finally{globalThis.fetch=previous;}
});

test("scheduled global news collection searches all five regions and stores original HTTPS links",async()=>{
  const previous=globalThis.fetch;let calls=0;
  globalThis.fetch=async(url)=>{calls++;assert.match(String(url),/news\/search/);return new Response(JSON.stringify({results:[{title:"Travel update",url:"https://news.example.com/travel",description:"Latest travel update",age:"2 hours ago"},{title:"Unsafe",url:"http://unsafe.example.com",description:"Skip"}]}),{status:200,headers:{"content-type":"application/json"}});};
  const db=fakeDb();
  try{
    const result=await runGlobalNewsCollection({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.queried,true);assert.equal(result.regions,5);assert.equal(result.added,5);assert.equal(calls,5);
    assert.equal(db.calls.filter(x=>x.sql.includes("INSERT INTO global_search_queries")).length,5);
    assert.equal(db.calls.filter(x=>x.sql.includes("INSERT OR IGNORE INTO global_search_results")).length,5);
    assert.ok(db.calls.some(x=>x.sql.includes("last_success_at")));
  }finally{globalThis.fetch=previous;}
});

test("scheduled global news collection falls back when the News Search product is not in the key's plan",async()=>{
  const previous=globalThis.fetch;let webFallbacks=0;
  globalThis.fetch=async(url)=>{
    if(String(url).includes("/news/search"))return new Response(JSON.stringify({error:{code:"OPTION_NOT_IN_PLAN"}}),{status:400});
    webFallbacks++;return new Response(JSON.stringify({web:{results:[{title:"Regional travel update",url:"https://news-fallback.example.com/update",description:"Travel update",age:"1 day ago"}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  const db=fakeDb();
  try{
    const result=await runGlobalNewsCollection({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.failed,0);assert.equal(result.added,5);assert.equal(webFallbacks,5);
    assert.ok(db.calls.some(x=>x.sql.includes("SET provider=?")&&x.args[0]==="Brave Web Search (news fallback)"));
    assert.ok(db.calls.some(x=>x.sql.includes("INSERT OR IGNORE INTO global_search_results")&&x.args[7]==="Brave Web Search (news fallback)"));
  }finally{globalThis.fetch=previous;}
});

test("scheduled global news collection enforces six-hour cadence after success",async()=>{
  const previous=globalThis.fetch;globalThis.fetch=async()=>{throw new Error("fetch must not run during cadence");};
  const db=fakeDb({last_success_at:new Date().toISOString(),consecutive_failures:0});
  try{const result=await runGlobalNewsCollection({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});assert.equal(result.queried,false);assert.match(result.reason,/six-hour/);}
  finally{globalThis.fetch=previous;}
});

test("scheduled global news collection persists retry state when a provider fails",async()=>{
  const previous=globalThis.fetch;globalThis.fetch=async()=>new Response("unavailable",{status:503});
  const db=fakeDb({consecutive_failures:1});
  try{
    const result=await runGlobalNewsCollection({DB:db,BRAVE_SEARCH_API_KEY:"test-key"});
    assert.equal(result.queried,true);assert.equal(result.failed,5);assert.equal(result.consecutiveFailures,2);assert.ok(result.retryAt);
    assert.ok(db.calls.some(x=>x.sql.includes("global_news_discovery_state SET")&&x.sql.includes("next_attempt_at")));
  }finally{globalThis.fetch=previous;}
});
