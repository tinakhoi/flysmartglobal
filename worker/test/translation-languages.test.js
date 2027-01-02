import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { normalizeLanguageCode, modelLanguageCode } from "../src/translation-languages.js";

const ORIGIN="https://flysmartglobal.pages.dev";
function request(path,method="GET",payload){
  return new Request(ORIGIN+path,{method,headers:{Origin:ORIGIN,Accept:"application/json",...(payload?{"Content-Type":"application/json"}:{})},body:payload?JSON.stringify(payload):undefined});
}
function env({ai=true,rate=0}={}){
  const calls=[];
  return {
    SITE_ORIGIN:ORIGIN,
    SESSION_SECRET:"translation-test-session-secret-with-more-than-32-characters",
    AI:ai?{async run(model,input){calls.push({model,input});return {translated_text:input.target_lang==="ja"?"こんにちは":input.target_lang==="zh"?"简体中文":"Hola mundo"};}}:undefined,
    DB:{prepare(sql){return {sql,bind(){return this},async first(){return {n:rate}},async run(){return {success:true,meta:{changes:1}}}}}},
    __aiCalls:calls
  };
}

test("language list is served locally without Google credentials or leaking secrets",async()=>{
  const response=await worker.fetch(request("/api/translate/languages"),env());
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.provider,"Cloudflare Workers AI");
  assert.equal(data.model,"@cf/meta/m2m100-1.2b");
  assert.equal(new Set(data.languages.map(x=>x.code)).size,102);
  assert.ok(data.languages.some(x=>x.code==="ja"&&x.name==="Japanese"));
  assert.ok(data.languages.some(x=>x.code==="vi"&&x.name==="Vietnamese"));
  assert.ok(data.languages.some(x=>x.code==="zh-cn"&&x.name==="Simplified Chinese"));
  assert.ok(data.languages.some(x=>x.code==="zh-tw"&&x.name==="Traditional Chinese"));
  assert.equal(data.count,102);
  assert.equal(JSON.stringify(data).includes("GOOGLE_TRANSLATE_API_KEY"),false);
});

test("translation invokes Cloudflare Workers AI with ISO language codes",async()=>{
  const bindings=env();
  const response=await worker.fetch(request("/api/translate","POST",{texts:["Hello world"],sourceLanguage:"en",targetLanguage:"ja"}),bindings);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.provider,"Cloudflare Workers AI");
  assert.equal(data.translations[0].text,"こんにちは");
  assert.equal(bindings.__aiCalls.length,1);
  assert.deepEqual(bindings.__aiCalls[0],{model:"@cf/meta/m2m100-1.2b",input:{text:"Hello world",source_lang:"en",target_lang:"ja"}});
});

test("public UI translations use shared edge cache and skip repeated AI calls",async()=>{
  const bindings=env();
  const entries=new Map();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"caches");
  Object.defineProperty(globalThis,"caches",{configurable:true,writable:true,value:{default:{
    async match(key){const value=entries.get(key.url);return value?new Response(value):undefined;},
    async put(key,response){entries.set(key.url,await response.text());}
  }}});
  try{
    const payload={texts:["The traveler must present a valid passport."],sourceLanguage:"en",targetLanguage:"ja",cacheScope:"public-ui"};
    const first=await worker.fetch(request("/api/translate","POST",payload),bindings);
    const firstData=await first.json();
    assert.equal(first.status,200);
    assert.equal(firstData.translations[0].text,"こんにちは");
    assert.equal(firstData.cacheHits,0);
    assert.equal(bindings.__aiCalls.length,1);
    const second=await worker.fetch(request("/api/translate","POST",payload),bindings);
    const secondData=await second.json();
    assert.equal(second.status,200);
    assert.equal(secondData.translations[0].text,"こんにちは");
    assert.equal(secondData.translations[0].cacheHit,true);
    assert.equal(secondData.cacheHits,1);
    assert.equal(bindings.__aiCalls.length,1,"a shared cached UI string must not invoke Workers AI again");
  }finally{
    if(previous)Object.defineProperty(globalThis,"caches",previous);
    else delete globalThis.caches;
  }
});

test("automatic source mode documents its English fallback and still translates",async()=>{
  const bindings=env();
  const response=await worker.fetch(request("/api/translate","POST",{texts:["Good morning"],sourceLanguage:"auto",targetLanguage:"vi"}),bindings);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.sourceLanguage,"en");
  assert.match(data.sourceLanguageAssumption,/English fallback/);
  assert.equal(bindings.__aiCalls[0].input.source_lang,"en");
  assert.equal(bindings.__aiCalls[0].input.target_lang,"vi");
});

test("unsupported language codes are rejected before invoking the model",async()=>{
  const bindings=env();
  const response=await worker.fetch(request("/api/translate","POST",{texts:["Hello"],sourceLanguage:"en",targetLanguage:"xx"}),bindings);
  const data=await response.json();
  assert.equal(response.status,400);
  assert.equal(data.ok,false);
  assert.equal(bindings.__aiCalls.length,0);
});

test("translation fails closed when the Cloudflare AI binding is absent",async()=>{
  const response=await worker.fetch(request("/api/translate","POST",{texts:["Hello"],sourceLanguage:"en",targetLanguage:"es"}),env({ai:false}));
  const data=await response.json();
  assert.equal(response.status,503);
  assert.equal(data.ok,false);
});

test("Chinese locale variants use the supported M2M100 Chinese model code",async()=>{
  const bindings=env();
  const response=await worker.fetch(request("/api/translate","POST",{texts:["Hello world"],sourceLanguage:"en",targetLanguage:"zh-tw"}),bindings);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.targetLanguage,"zh-tw");
  assert.equal(bindings.__aiCalls[0].input.target_lang,"zh");
  assert.equal(data.translations[0].text,"簡體中文","zh-TW must convert model Chinese output to Traditional Chinese with phrase-aware OpenCC.");
});

test("zh-TW converts the live simplified passport phrase to Traditional Chinese",async()=>{
  const bindings=env();
  bindings.AI={async run(model,input){bindings.__aiCalls.push({model,input});return {translated_text:"需要护照。"};}};
  const response=await worker.fetch(request("/api/translate","POST",{
    texts:["A passport is required."],sourceLanguage:"en",targetLanguage:"zh-tw"
  }),bindings);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.translations[0].text,"需要護照。");
  assert.ok(!data.translations[0].text.includes("护照"));
});

test("Traditional Chinese bypasses stale v1 simplified edge-cache entries",async()=>{
  const bindings=env();
  bindings.AI={async run(model,input){bindings.__aiCalls.push({model,input});return {translated_text:"需要护照。"};}};
  const entries=new Map();
  const oldSource="The traveler must present a valid passport.";
  const oldDigest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(
    "fsg-public-ui-translation-v1\\0en\\0zh-tw\\0"+oldSource
  ));
  const oldHash=Array.from(new Uint8Array(oldDigest),value=>value.toString(16).padStart(2,"0")).join("");
  entries.set(new URL("/__fsg-translation-cache/"+oldHash,ORIGIN).toString(),JSON.stringify({text:"需要护照。"}));
  const previous=Object.getOwnPropertyDescriptor(globalThis,"caches");
  Object.defineProperty(globalThis,"caches",{configurable:true,writable:true,value:{default:{
    async match(key){const value=entries.get(key.url);return value?new Response(value):undefined;},
    async put(key,response){entries.set(key.url,await response.text());}
  }}});
  try{
    const response=await worker.fetch(request("/api/translate","POST",{
      texts:[oldSource],sourceLanguage:"en",targetLanguage:"zh-tw",cacheScope:"public-ui"
    }),bindings);
    const data=await response.json();
    assert.equal(response.status,200);
    assert.equal(data.translations[0].text,"需要護照。");
    assert.equal(data.translations[0].cacheHit,false,"legacy v1 Simplified Chinese cache must not be reused");
    assert.equal(bindings.__aiCalls.length,1,"a stale v1 cache entry must be bypassed and refreshed");
  }finally{
    if(previous)Object.defineProperty(globalThis,"caches",previous);
    else delete globalThis.caches;
  }
});

test("BCP-47 regional and Chinese script tags normalize without guessing unsupported languages",()=>{
  assert.equal(normalizeLanguageCode("es-MX"),"es");
  assert.equal(normalizeLanguageCode("pt_BR"),"pt");
  assert.equal(normalizeLanguageCode("ar-EG"),"ar");
  assert.equal(normalizeLanguageCode("zh-Hant-TW"),"zh-tw");
  assert.equal(normalizeLanguageCode("zh-Hans-CN"),"zh-cn");
  assert.equal(normalizeLanguageCode("xx-YY"),null);
  assert.equal(modelLanguageCode("zh-TW"),"zh");
});

test("translation accepts regional source and target locale tags and sends normalized model codes",async()=>{
  const bindings=env();
  const response=await worker.fetch(request("/api/translate","POST",{
    texts:["Hello world"],sourceLanguage:"en-US",targetLanguage:"es-MX"
  }),bindings);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.targetLanguage,"es");
  assert.deepEqual(bindings.__aiCalls[0].input,{text:"Hello world",source_lang:"en",target_lang:"es"});
});
