import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const locales=["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
function makeEnv({brave=false}={}){
  const writes=[];
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"travel-locale-regression-secret-at-least-32",
    AI:{async run(model,input){return {response:"Localized travel answer"};}},
    DB:{prepare(sql){return {params:[],bind(...params){this.params=params;return this;},async first(){return {n:0};},async all(){return {results:[]};},async run(){writes.push({sql,params:this.params});return {success:true,meta:{changes:1}};}};}}
  };
  if(brave)env.BRAVE_SEARCH_API_KEY="test-brave-key-not-real";
  return {env,writes};
}
test("travel AI accepts and responds in all 15 FLYSMARTGLOBAL locales",async()=>{
  const originalFetch=globalThis.fetch,seenHosts=[];
  globalThis.fetch=async input=>{const url=new URL(String(input));seenHosts.push(url.hostname);return new Response(JSON.stringify({query:{pages:{}},results:[]}),{status:200,headers:{"Content-Type":"application/json"}});};
  try{
    for(const language of locales){
      const {env}=makeEnv();
      let prompt="";
      env.AI.run=async(model,input)=>{prompt=input.messages?.[1]?.content||"";return {response:"Localized travel answer"};};
      const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/chat",{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.40"},body:JSON.stringify({message:"What should I see in Berlin?",language})}),env);
      const data=await response.json();
      assert.equal(response.status,200,language);
      assert.equal(data.language,language);
      assert.ok(prompt.includes("Answer in "),language+" prompt must specify its response language");
    }
    assert.ok(seenHosts.includes("de.wikipedia.org"),"German locale should query German-language reference evidence");
    assert.ok(seenHosts.includes("zh.wikipedia.org"),"Chinese variants should use the supported Chinese Wikipedia host");
  }finally{globalThis.fetch=originalFetch;}
});
test("global search accepts and records all 15 locales with provider-compatible Chinese language tags",async()=>{
  const originalFetch=globalThis.fetch,searchLanguages=[];
  globalThis.fetch=async input=>{const url=new URL(String(input));searchLanguages.push(url.searchParams.get("search_lang"));return new Response(JSON.stringify({web:{results:[]}}),{status:200,headers:{"Content-Type":"application/json"}});};
  try{
    for(const language of locales){
      const {env,writes}=makeEnv({brave:true});
      const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/global-search",{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.41"},body:JSON.stringify({query:"official travel entry requirements",topic:"all",profile:"visitor",language})}),env);
      const data=await response.json();
      assert.equal(response.status,200,language);
      assert.equal(data.ok,true,language);
      const insert=writes.find(x=>x.sql.includes("INSERT INTO global_search_queries"));
      assert.ok(insert,language);
      assert.equal(insert.params[6],language);
    }
    assert.equal(searchLanguages.length,locales.length);
    assert.equal(searchLanguages[locales.indexOf("zh-cn")],"zh-hans");
    assert.equal(searchLanguages[locales.indexOf("zh-tw")],"zh-hant");
    assert.equal(searchLanguages[locales.indexOf("vi")],"en");
  }finally{globalThis.fetch=originalFetch;}
});
