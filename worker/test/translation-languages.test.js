import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const ORIGIN="https://flysmartglobal.pages.dev";
function request(path,method="GET",payload){
  return new Request(ORIGIN+path,{method,headers:{Origin:ORIGIN,Accept:"application/json",...(payload?{"Content-Type":"application/json"}:{})},body:payload?JSON.stringify(payload):undefined});
}
function env(key="translation-test-key"){
  return {SITE_ORIGIN:ORIGIN,SESSION_SECRET:"translation-test-session-secret-with-more-than-32-characters",GOOGLE_TRANSLATE_API_KEY:key,DB:{prepare(sql){return {sql,bind(){return this},async first(){return {n:0}},async run(){return {success:true,meta:{changes:1}}}}}}};
}
const languagePayload={data:{languages:[{language:"en",name:"English"},{language:"es",name:"Spanish"},{language:"vi",name:"Vietnamese"},{language:"ja",name:"Japanese"},{language:"ko",name:"Korean"}]}};

test("language catalogue is fetched server-side and never returns the API key",async()=>{
  const original=globalThis.fetch;let calls=0;
  globalThis.fetch=async url=>{calls++;assert.match(String(url),/translation\.googleapis\.com\/language\/translate\/v2\/languages/);assert.match(String(url),/target=en/);assert.match(String(url),/key=translation-test-key/);return new Response(JSON.stringify(languagePayload),{status:200,headers:{"content-type":"application/json"}})};
  try{
    const response=await worker.fetch(request("/api/translate/languages"),env());
    const data=await response.json();
    assert.equal(response.status,200);assert.equal(data.ok,true);assert.equal(data.count,5);
    assert.ok(data.languages.some(x=>x.code==="ja"&&x.name==="Japanese"));
    assert.equal(JSON.stringify(data).includes("translation-test-key"),false);
    assert.match(response.headers.get("cache-control"),/max-age=3600/);
    assert.equal(calls,1);
  }finally{globalThis.fetch=original;}
});

test("translation accepts live catalogue languages and rejects unsupported language codes",async()=>{
  const original=globalThis.fetch;let translateCalls=0;
  globalThis.fetch=async(url,init)=>{
    if(String(url).includes("/languages"))return new Response(JSON.stringify(languagePayload),{status:200,headers:{"content-type":"application/json"}});
    translateCalls++;
    const payload=JSON.parse(init.body);
    assert.equal(payload.target,"ja");assert.equal(payload.source,"en");
    return new Response(JSON.stringify({data:{translations:[{translatedText:"こんにちは",detectedSourceLanguage:"en"}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const translated=await worker.fetch(request("/api/translate","POST",{texts:["Hello"],sourceLanguage:"en",targetLanguage:"ja"}),env("translation-post-key"));
    const data=await translated.json();
    assert.equal(translated.status,200);assert.equal(data.translations[0].text,"こんにちは");assert.equal(translateCalls,1);
    const unsupported=await worker.fetch(request("/api/translate","POST",{texts:["Hello"],sourceLanguage:"en",targetLanguage:"xx"}),env("translation-post-key"));
    const rejected=await unsupported.json();
    assert.equal(unsupported.status,400);assert.equal(rejected.ok,false);assert.equal(translateCalls,1);
  }finally{globalThis.fetch=original;}
});

test("language catalogue fails closed when the Google API key is absent",async()=>{
  const response=await worker.fetch(request("/api/translate/languages"),env(""));
  const data=await response.json();
  assert.equal(response.status,503);assert.equal(data.ok,false);
});
