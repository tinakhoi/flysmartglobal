import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workerSource = readFileSync(new URL("../_worker.js", import.meta.url), "utf8");
const { localeRoute, pageLanguage, injectLocaleRuntime, servePage } = await import(
  "data:text/javascript;base64," + Buffer.from(workerSource).toString("base64")
);
const manifest = JSON.parse(readFileSync(new URL("../locales/manifest.json", import.meta.url), "utf8"));
const common = JSON.parse(readFileSync(new URL("../locales/common.json", import.meta.url), "utf8"));

function assetContext(request, files) {
  const requested = [];
  const env = {
    ASSETS: {
      async fetch(nextRequest) {
        const url = new URL(nextRequest.url);
        requested.push(url.pathname);
        const value = files[url.pathname];
        if (value === undefined) return new Response("Not found", {status:404});
        if (typeof value === "string") return new Response(value,{status:200,headers:{"content-type":"text/html; charset=utf-8"}});
        return new Response(value.body,{status:value.status||200,headers:value.headers||{}});
      }
    }
  };
  return {env,requested};
}

test("canonical locale registry contains the requested 15 languages and complete core labels", () => {
  const codes = manifest.languages.map(item => item.code);
  assert.equal(codes.length,15);
  assert.equal(new Set(codes).size,15);
  assert.deepEqual(codes,["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);
  for (const code of codes) {
    assert.ok(common[code],"Missing common dictionary for "+code);
    for (const key of Object.keys(common.en)) assert.ok(common[code][key],code+" missing "+key);
  }
  assert.equal(manifest.languages.find(item=>item.code==="ar").dir,"rtl");
});

test("Advanced Worker recognizes regional Chinese prefixes and passes unknown prefixes through", async () => {
  const html='<html lang="en"><head></head><body>English</body></html>';
  const zhRequest=new Request("https://flysmartglobal.pages.dev/zh-cn/visa-immigration/",{headers:{accept:"text/html"}});
  const zh=assetContext(zhRequest,{"/visa-immigration/":html});
  const zhResponse=await servePage(zhRequest,zh.env);
  assert.equal(zhResponse.headers.get("x-fsg-route-locale"),"zh-cn");
  assert.deepEqual(zh.requested,["/zh-cn/visa-immigration/","/visa-immigration/"]);
  assert.equal(localeRoute("/zh-tw/visa-immigration/").locale,"zh-tw");

  const unknownRequest=new Request("https://flysmartglobal.pages.dev/xx/visa-immigration/",{headers:{accept:"text/html"}});
  const unknown=assetContext(unknownRequest,{"/xx/visa-immigration/":html});
  const unknownResponse=await servePage(unknownRequest,unknown.env);
  assert.equal(unknownResponse.headers.get("x-fsg-route-locale"),"en");
  assert.deepEqual(unknown.requested,["/xx/visa-immigration/"]);
});

test("missing locale content falls back to the same English page and is explicitly labelled", async () => {
  const html='<!doctype html><html lang="en"><head><title>Visa</title></head><body>English source</body></html>';
  const request=new Request("https://flysmartglobal.pages.dev/de/visa-immigration/",{headers:{accept:"text/html"}});
  const fixture=assetContext(request,{"/visa-immigration/":html});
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

test("existing Spanish pages remain native Spanish assets without fallback", async () => {
  const html='<!doctype html><html lang="es"><head><title>Herramientas</title></head><body>Contenido español</body></html>';
  const request=new Request("https://flysmartglobal.pages.dev/es/travel-tools/",{headers:{accept:"text/html"}});
  const fixture=assetContext(request,{"/es/travel-tools/":html});
  const response=await servePage(request,fixture.env);
  const body=await response.text();
  assert.equal(response.status,200);
  assert.deepEqual(fixture.requested,["/es/travel-tools/"]);
  assert.equal(response.headers.get("x-fsg-locale-fallback"),"false");
  assert.match(body,/FSG_CONTENT_LANGUAGE="es"/);
  assert.match(body,/FSG_LOCALE_FALLBACK=false/);
});

test("Arabic fallback keeps the requested locale distinct from English content", async () => {
  const request=new Request("https://flysmartglobal.pages.dev/ar/travel-tools/",{headers:{accept:"text/html"}});
  const fixture=assetContext(request,{"/travel-tools/":'<html lang="en"><head></head><body>English</body></html>'});
  const response=await servePage(request,fixture.env);
  const body=await response.text();
  assert.equal(response.headers.get("x-fsg-route-locale"),"ar");
  assert.equal(response.headers.get("content-language"),"en");
  assert.match(body,/FSG_ROUTE_LOCALE="ar"/);
  assert.match(body,/FSG_LOCALE_FALLBACK=true/);
});

test("locale runtime injection avoids duplicate shared scripts", () => {
  const html='<html lang="en"><head><script src="/fsg-i18n.js?v=1" defer></script></head><body></body></html>';
  const result=injectLocaleRuntime(html,"en","en",false);
  assert.equal((result.match(/fsg-i18n\.js/g)||[]).length,1);
  assert.match(result,/universal-website-language-bridge\.js/);
  assert.match(result,/fsg-language-switcher\.js/);
  assert.equal(pageLanguage(html),"en");
});

test("non-HTML static assets are returned without HTML runtime injection", async () => {
  const request=new Request("https://flysmartglobal.pages.dev/fsg-language-switcher.js");
  const fixture=assetContext(request,{"/fsg-language-switcher.js":{body:"window.FSG=true;",headers:{"content-type":"application/javascript"}}});
  const response=await servePage(request,fixture.env);
  assert.equal(await response.text(),"window.FSG=true;");
  assert.equal(response.headers.get("x-fsg-route-locale"),null);
});
