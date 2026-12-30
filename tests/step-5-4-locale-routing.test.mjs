import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const helperSource=await readFile(new URL("../functions/lib/locale-routing.js",import.meta.url),"utf8");
const routeSource=await readFile(new URL("../functions/zh-cn/[[path]].js",import.meta.url),"utf8");
const helperUrl="data:text/javascript;base64,"+Buffer.from(helperSource).toString("base64");
const routeModuleSource=routeSource.replace('"../lib/locale-routing.js"',JSON.stringify(helperUrl));
const {localeRoute,pageLanguage,injectLocaleRuntime,servePage}=await import("data:text/javascript;base64,"+Buffer.from(helperSource).toString("base64"));
const {onRequest:zhCnRequest}=await import("data:text/javascript;base64,"+Buffer.from(routeModuleSource).toString("base64"));
const manifest=JSON.parse(await readFile(new URL("../locales/manifest.json",import.meta.url),"utf8"));
const common=JSON.parse(await readFile(new URL("../locales/common.json",import.meta.url),"utf8"));

function assetContext(files){
  const requested=[];
  const env={ASSETS:{async fetch(request){
    const url=new URL(request.url);
    requested.push(url.pathname);
    const value=files[url.pathname];
    if(value===undefined)return new Response("Not found",{status:404});
    if(typeof value==="string")return new Response(value,{status:200,headers:{"content-type":"text/html; charset=utf-8"}});
    return new Response(value.body,{status:value.status||200,headers:value.headers||{}});
  }}};
  return {env,requested};
}

test("canonical locale registry contains 15 languages and complete core labels",()=>{
  const codes=manifest.languages.map(item=>item.code);
  assert.equal(codes.length,15);
  assert.equal(new Set(codes).size,15);
  assert.deepEqual(codes,["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);
  for(const code of codes){
    assert.ok(common[code],"Missing common dictionary for "+code);
    for(const key of Object.keys(common.en))assert.ok(common[code][key],code+" missing "+key);
  }
  assert.equal(manifest.languages.find(item=>item.code==="ar").dir,"rtl");
});

test("explicit Chinese Pages route handles its locale and unknown prefixes do not collide",async()=>{
  assert.deepEqual(localeRoute("/zh-cn/visa-immigration/"),{locale:"zh-cn",assetPath:"/visa-immigration/"});
  assert.deepEqual(localeRoute("/zh-tw/visa-immigration/"),{locale:"zh-tw",assetPath:"/visa-immigration/"});
  assert.equal(localeRoute("/xx/visa-immigration/"),null);
  const html='<!doctype html><html lang="en"><head></head><body>English source</body></html>';
  const request=new Request("https://flysmartglobal.pages.dev/zh-cn/visa-immigration/",{headers:{accept:"text/html"}});
  const fixture=assetContext({"/visa-immigration/":html});
  const response=await zhCnRequest({request,env:fixture.env});
  assert.equal(response.status,200);
  assert.equal(response.headers.get("x-fsg-route-locale"),"zh-cn");
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"true");
  assert.deepEqual(fixture.requested,["/zh-cn/visa-immigration/","/visa-immigration/"]);
});

test("all 15 locale prefixes have explicit Pages route adapters",async()=>{
  const locales=["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
  for(const locale of locales){
    const source=await readFile(new URL("../functions/"+locale+"/[[path]].js",import.meta.url),"utf8");
    assert.match(source,new RegExp('servePage\\(context.request,context.env,"'+locale+'"\\)'));
  }
});

test("missing translated content falls back to English and is explicitly labelled",async()=>{
  const html='<!doctype html><html lang="en"><head><title>Visa</title></head><body>English source</body></html>';
  const request=new Request("https://flysmartglobal.pages.dev/de/visa-immigration/",{headers:{accept:"text/html"}});
  const fixture=assetContext({"/visa-immigration/":html});
  const response=await servePage(request,fixture.env);
  const body=await response.text();
  assert.equal(response.status,200);
  assert.deepEqual(fixture.requested,["/de/visa-immigration/","/visa-immigration/"]);
  assert.equal(response.headers.get("x-fsg-route-locale"),"de");
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"true");
  assert.match(body,/FSG_ROUTE_LOCALE="de"/);
  assert.match(body,/FSG_CONTENT_LANGUAGE="en"/);
  assert.match(body,/FSG_LOCALE_FALLBACK=true/);
  assert.match(body,/fsg-language-switcher\.js/);
});

test("existing Spanish pages remain native Spanish assets without fallback",async()=>{
  const html='<!doctype html><html lang="es"><head><title>Herramientas</title></head><body>Contenido español</body></html>';
  const request=new Request("https://flysmartglobal.pages.dev/es/travel-tools/",{headers:{accept:"text/html"}});
  const fixture=assetContext({"/es/travel-tools/":html});
  const response=await servePage(request,fixture.env);
  const body=await response.text();
  assert.equal(response.status,200);
  assert.deepEqual(fixture.requested,["/es/travel-tools/"]);
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"false");
  assert.match(body,/FSG_CONTENT_LANGUAGE="es"/);
  assert.match(body,/FSG_LOCALE_FALLBACK=false/);
});

test("Arabic fallback keeps the requested locale distinct from English content",async()=>{
  const request=new Request("https://flysmartglobal.pages.dev/ar/travel-tools/",{headers:{accept:"text/html"}});
  const fixture=assetContext({"/travel-tools/":'<html lang="en"><head></head><body>English</body></html>'});
  const response=await servePage(request,fixture.env);
  const body=await response.text();
  assert.equal(response.headers.get("x-fsg-route-locale"),"ar");
  assert.equal(response.headers.get("content-language"),"en");
  assert.match(body,/FSG_ROUTE_LOCALE="ar"/);
  assert.match(body,/FSG_LOCALE_FALLBACK=true/);
});

test("locale runtime injection avoids duplicate shared scripts",()=>{
  const html='<html lang="en"><head><script src="/fsg-i18n.js?v=1" defer></script></head><body></body></html>';
  const result=injectLocaleRuntime(html,"en","en",false);
  assert.equal((result.match(/fsg-i18n\.js/g)||[]).length,1);
  assert.match(result,/universal-website-language-bridge\.js/);
  assert.match(result,/fsg-language-switcher\.js/);
  assert.equal(pageLanguage(html),"en");
});

test("non-HTML static assets are returned without HTML runtime injection",async()=>{
  const request=new Request("https://flysmartglobal.pages.dev/fsg-language-switcher.js");
  const fixture=assetContext({"/fsg-language-switcher.js":{body:"window.FSG=true;",headers:{"content-type":"application/javascript"}}});
  const response=await servePage(request,fixture.env);
  assert.equal(await response.text(),"window.FSG=true;");
  assert.equal(response.headers.get("x-fsg-route-locale"),null);
});
