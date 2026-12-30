import test from "node:test";
import assert from "node:assert/strict";
import {extractReadableBlocks,safePublicHttps,translateWebsitePage} from "../src/website-translation.js";
function env({ai=true,rate=0}={}) {
  const calls=[];
  return {
    SESSION_SECRET:"website-reader-test-secret-with-at-least-32-characters",
    AI:ai?{async run(model,input){calls.push({model,input});return {translated_text:input.target_lang==="zh"?"简体中文":"Contenido traducido"};}}:undefined,
    DB:{prepare(sql){return {sql,bind(){return this},async first(){return {n:rate}},async run(){return {success:true,meta:{changes:rate>=3?0:1}}}}}},
    calls
  };
}
function req(url,lang="es"){return new Request("https://flysmartglobal.pages.dev/api/website-translation?url="+encodeURIComponent(url)+"&lang="+lang,{headers:{"CF-Connecting-IP":"203.0.113.10"}});}
test("public website URL validator rejects non-HTTPS, credentials and private destinations",()=>{
  for(const url of ["http://example.com","https://user:pass@example.com","https://localhost","https://127.0.0.1","https://10.0.0.1","https://192.168.1.5","https://169.254.169.254","https://[::1]","https://2130706433"])assert.equal(safePublicHttps(url),null,url);
  assert.equal(safePublicHttps("https://example.org/article").hostname,"example.org");
});
test("reader extracts readable text only and excludes scripts and form controls",()=>{
  const result=extractReadableBlocks('<title>Travel tips</title><h1>Welcome</h1><p>Read this <script>secret()</script> article.</p><form><input value="private"></form><a href="/about">About us</a>');
  assert.equal(result.title,"Travel tips");
  assert.ok(result.blocks.some(x=>x.text==="Welcome"));
  assert.ok(result.blocks.some(x=>x.text==="Read this article."));
  assert.ok(result.blocks.some(x=>x.type==="link"&&x.href==="/about"));
  assert.equal(result.blocks.some(x=>/secret|private/.test(x.text)),false);
});
test("reader detects Spanish page language from the HTML lang attribute",()=>{const result=extractReadableBlocks('<html lang="es"><h1>Hola</h1></html>');assert.equal(result.sourceLanguage,"es");assert.equal(result.sourceLanguageDetected,true);});

test("reader normalizes regional and script-tagged HTML language values",()=>{
  const regional=extractReadableBlocks('<html lang="es-MX"><h1>Hola</h1></html>');
  assert.equal(regional.sourceLanguage,"es");
  assert.equal(regional.sourceLanguageDetected,true);
  const traditional=extractReadableBlocks('<html lang="zh-Hant-TW"><h1>歡迎</h1></html>');
  assert.equal(traditional.sourceLanguage,"zh-tw");
  assert.equal(traditional.sourceLanguageDetected,true);
  const unsupported=extractReadableBlocks('<html lang="xx-YY"><h1>Hello</h1></html>');
  assert.equal(unsupported.sourceLanguage,"en");
  assert.equal(unsupported.sourceLanguageDetected,false);
});


test("website reader translates public HTML using ISO language codes and returns extracted text",async()=>{
  const original=globalThis.fetch,bindings=env();
  globalThis.fetch=async url=>{
    assert.equal(String(url),"https://example.org/article");
    return new Response('<html lang="en"><title>Travel tips</title><h1>Welcome</h1><p>Plan your trip.</p></html>',{status:200,headers:{"content-type":"text/html; charset=utf-8"}});
  };
  try{
    const response=await translateWebsitePage(req("https://example.org/article","es"),bindings);
    const data=await response.json();
    assert.equal(response.status,200);assert.equal(data.ok,true);assert.equal(data.provider,"Cloudflare Workers AI");assert.equal(data.title,"Contenido traducido");
    assert.ok(data.blocks.every(x=>x.text==="Contenido traducido"));
    assert.deepEqual(bindings.calls[0],{model:"@cf/meta/m2m100-1.2b",input:{text:"Travel tips",source_lang:"en",target_lang:"es"}});
  }finally{globalThis.fetch=original;}
});
test("reader blocks redirects to private addresses before fetching them",async()=>{
  const original=globalThis.fetch,bindings=env();let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response(null,{status:302,headers:{Location:"http://127.0.0.1/admin"}})};
  try{
    const response=await translateWebsitePage(req("https://example.org/"),bindings),data=await response.json();
    assert.equal(response.status,400);assert.equal(data.ok,false);assert.equal(calls,1);assert.equal(bindings.calls.length,0);
  }finally{globalThis.fetch=original;}
});
test("reader fails closed when AI is unavailable or the per-minute limit is reached",async()=>{
  assert.equal((await translateWebsitePage(req("https://example.org/"),env({ai:false}))).status,503);
  assert.equal((await translateWebsitePage(req("https://example.org/"),env({rate:3}))).status,429);
});

test("website reader recognizes Chinese locale tags and maps both variants to M2M100 Chinese",async()=>{
  const original=globalThis.fetch,bindings=env();
  globalThis.fetch=async()=>new Response('<html lang="zh-CN"><title>旅行指南</title><h1>欢迎</h1></html>',{status:200,headers:{"content-type":"text/html"}});
  try{
    const detected=extractReadableBlocks('<html lang="zh-TW"><h1>歡迎</h1></html>');
    assert.equal(detected.sourceLanguage,"zh-tw");
    const response=await translateWebsitePage(req("https://example.org/zh","zh-tw"),bindings);
    const data=await response.json();
    assert.equal(response.status,200);
    assert.equal(data.language,"zh-tw");
    assert.equal(bindings.calls[0].input.source_lang,"zh");
    assert.equal(bindings.calls[0].input.target_lang,"zh");
    assert.equal(data.title,"簡體中文","zh-TW page title must be converted to Traditional Chinese.");
    assert.ok(data.blocks.every(item=>item.text==="簡體中文"),"zh-TW readable blocks must be converted to Traditional Chinese.");
  }finally{globalThis.fetch=original;}
});

test("website reader reuses a cached public page before rate limiting or invoking Workers AI",async()=>{
  const original=globalThis.fetch,bindings=env(),entries=new Map();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"caches");
  Object.defineProperty(globalThis,"caches",{configurable:true,writable:true,value:{default:{
    async match(key){const value=entries.get(key.url);return value?new Response(value):undefined;},
    async put(key,response){entries.set(key.url,await response.text());}
  }}});
  let sourceFetches=0;
  globalThis.fetch=async()=>{sourceFetches++;return new Response('<html lang="en"><title>Travel tips</title><h1>Welcome</h1><p>Plan your trip.</p></html>',{status:200,headers:{"content-type":"text/html"}});};
  try{
    const first=await translateWebsitePage(req("https://example.org/public-article","es"),bindings);
    const firstData=await first.json();
    assert.equal(first.status,200);
    assert.equal(firstData.cacheHit,false);
    assert.equal(bindings.calls.length,3,"title and two readable blocks are translated once on cache miss");
    assert.equal(sourceFetches,1);
    const second=await translateWebsitePage(req("https://example.org/public-article","es"),bindings);
    const secondData=await second.json();
    assert.equal(second.status,200);
    assert.equal(secondData.cacheHit,true);
    assert.equal(bindings.calls.length,3,"cache hit must not invoke Workers AI again");
    assert.equal(sourceFetches,1,"cache hit must not refetch the public source page");
  }finally{
    globalThis.fetch=original;
    if(previous)Object.defineProperty(globalThis,"caches",previous);else delete globalThis.caches;
  }
});

test("website reader does not cache query-string URLs that may carry private or affiliate state",async()=>{
  const original=globalThis.fetch,bindings=env(),entries=new Map();
  const previous=Object.getOwnPropertyDescriptor(globalThis,"caches");
  Object.defineProperty(globalThis,"caches",{configurable:true,writable:true,value:{default:{
    async match(key){const value=entries.get(key.url);return value?new Response(value):undefined;},
    async put(key,response){entries.set(key.url,await response.text());}
  }}});
  globalThis.fetch=async()=>new Response('<html lang="en"><title>Travel tips</title><h1>Welcome</h1></html>',{status:200,headers:{"content-type":"text/html"}});
  try{
    const response=await translateWebsitePage(req("https://example.org/article?affiliate_id=abc","es"),bindings);
    const data=await response.json();
    assert.equal(response.status,200);
    assert.equal(data.cacheHit,false);
    assert.equal(entries.size,0,"query-string URLs must not enter the shared page cache");
  }finally{
    globalThis.fetch=original;
    if(previous)Object.defineProperty(globalThis,"caches",previous);else delete globalThis.caches;
  }
});
