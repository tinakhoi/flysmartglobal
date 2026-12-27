import test from "node:test";
import assert from "node:assert/strict";
import {extractReadableBlocks,safePublicHttps,translateWebsitePage} from "../src/website-translation.js";
function env({ai=true,rate=0}={}) {
  const calls=[];
  return {
    SESSION_SECRET:"website-reader-test-secret-with-at-least-32-characters",
    AI:ai?{async run(model,input){calls.push({model,input});return {translated_text:"Contenido traducido"};}}:undefined,
    DB:{prepare(sql){return {sql,bind(){return this},async first(){return {n:rate}},async run(){return {success:true,meta:{changes:1}}}}}},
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
  assert.equal((await translateWebsitePage(req("https://example.org/"),env({rate:12}))).status,429);
});

test("reader reports a clear access-denied reason when a source blocks automated retrieval",async()=>{
  const original=globalThis.fetch,bindings=env();
  globalThis.fetch=async()=>new Response("Forbidden",{status:403,headers:{"content-type":"text/plain"}});
  try{
    const response=await translateWebsitePage(req("https://example.org/contact/"),bindings),data=await response.json();
    assert.equal(response.status,502);
    assert.equal(data.ok,false);
    assert.equal(data.errorCode,"SOURCE_ACCESS_DENIED");
    assert.equal(data.sourceStatus,403);
    assert.match(data.error,/cannot bypass/i);
    assert.equal(bindings.calls.length,0);
  }finally{globalThis.fetch=original;}
});

test("reader prioritizes main article content over navigation and supports long pages",()=>{
  const navigation=Array.from({length:35},(_,i)=>'<a href="/menu-'+i+'">Navigation item '+i+'</a>').join("");
  const paragraphs=Array.from({length:32},(_,i)=>'<p>Embassy contact detail '+i+' includes useful visitor information.</p>').join("");
  const html='<html lang="en"><head><title>Contact us</title></head><body><nav>'+navigation+'</nav><main><h1>Contact the Embassy</h1>'+paragraphs+'</main><footer>Footer legal links</footer></body></html>';
  const result=extractReadableBlocks(html);
  assert.equal(result.title,"Contact us");
  assert.ok(result.blocks.length>20);
  assert.ok(result.blocks.some(x=>x.text==="Embassy contact detail 31 includes useful visitor information."));
  assert.equal(result.blocks.some(x=>/Navigation item|Footer legal links/.test(x.text)),false);
});
