import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const apiSource = await readFile(new URL("../functions/api/[[path]].js", import.meta.url), "utf8");
const chatSource = await readFile(new URL("../functions/api/chat.js", import.meta.url), "utf8");
const geminiSource = await readFile(new URL("../functions/lib/gemini-chat.js", import.meta.url), "utf8");
const helperUrl = "data:text/javascript;base64," + Buffer.from(geminiSource).toString("base64");
const chatModuleSource = chatSource.replace('"../lib/gemini-chat.js"', JSON.stringify(helperUrl));
const apiModuleSource = apiSource.replace('"../lib/gemini-chat.js"', JSON.stringify(helperUrl));
const homepage = await readFile(new URL("../index.html", import.meta.url), "utf8");
const routes = JSON.parse(await readFile(new URL("../_routes.json", import.meta.url), "utf8"));
const { onRequest: apiRequest } = await import("data:text/javascript;base64," + Buffer.from(apiModuleSource).toString("base64"));
const { onRequestPost: chatRequest, onRequestGet: chatGetRequest } = await import("data:text/javascript;base64," + Buffer.from(chatModuleSource).toString("base64"));

test("Pages API catch-all proxies non-chat paths once to the canonical API Worker", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = request;
    return Response.json({ok:true,coverage:{monitoredSources:12}});
  };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/legal/coverage?fresh=1", {
      headers:{origin:"https://preview-123.flysmartglobal.pages.dev","x-fsg-test":"preserved"}
    });
    const response = await apiRequest({request,env:{}});
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{ok:true,coverage:{monitoredSources:12}});
    assert.equal(new URL(forwarded.url).origin,"https://flysmartglobal-api.tinakhoi0303.workers.dev");
    assert.equal(new URL(forwarded.url).pathname,"/api/legal/coverage");
    assert.equal(new URL(forwarded.url).search,"?fresh=1");
    assert.equal(forwarded.headers.get("origin"),"https://flysmartglobal.pages.dev");
    assert.equal(forwarded.headers.get("x-fsg-test"),"preserved");
    assert.equal(forwarded.headers.get("host"),null);
  } finally { globalThis.fetch = originalFetch; }
});

test("Explicit Pages chat route runs Gemini and retries the configured fallback model", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url,options) => {
    calls.push({url:String(url),body:JSON.parse(options.body)});
    if (calls.length===1) return Response.json({error:{message:"temporary provider error"}},{status:503});
    return Response.json({candidates:[{content:{parts:[{text:"Hola, puedo ayudarte con tu viaje."}]}}]});
  };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/chat",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({message:"Ayúdame a planear un viaje.",language:"es"})
    });
    const response = await chatRequest({request,env:{GEMINI_API_KEY:"test-only"}});
    const body = await response.json();
    assert.equal(response.status,200);
    assert.equal(body.ok,true);
    assert.equal(body.aiStatus,"generated");
    assert.equal(body.provider,"Gemini");
    assert.match(body.reply,/Hola/);
    assert.match(calls[0].url,/gemini-3\.8-flash:generateContent$/);
    assert.match(calls[1].url,/gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(calls[1].body.generationConfig.temperature,0.5);
    assert.equal(calls[1].body.generationConfig.maxOutputTokens,1800);
    assert.match(calls[1].body.systemInstruction.parts[0].text,/Spanish/);
  } finally { globalThis.fetch = originalFetch; }
});

test("Gemini fallback is attempted after an empty primary model response", async () => {
  const originalFetch = globalThis.fetch;
  const attempted = [];
  globalThis.fetch = async url => {
    attempted.push(String(url));
    if (attempted.length===1) return new Response("",{status:200});
    return Response.json({candidates:[{content:{parts:[{text:"Recovered response."}]}}]});
  };
  try {
    const request = new Request("https://flysmartglobal.pages.dev/api/chat",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({message:"Hello",language:"en"})
    });
    const response = await chatRequest({request,env:{GEMINI_API_KEY:"test-only"}});
    const body = await response.json();
    assert.equal(response.status,200);
    assert.equal(body.reply,"Recovered response.");
    assert.equal(attempted.length,2);
  } finally { globalThis.fetch = originalFetch; }
});

test("Gemini EN, ES and VI language mapping is preserved", async () => {
  const originalFetch = globalThis.fetch;
  const prompts = [];
  globalThis.fetch = async (_url,options) => {
    prompts.push(JSON.parse(options.body).systemInstruction.parts[0].text);
    return Response.json({candidates:[{content:{parts:[{text:"Generated test reply."}]}}]});
  };
  try {
    for (const [language,expected] of [["en","English"],["es","Spanish"],["vi","Vietnamese"]]) {
      const request = new Request("https://flysmartglobal.pages.dev/api/chat",{
        method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({message:"Help me plan a trip.",language})
      });
      const response = await chatRequest({request,env:{GEMINI_API_KEY:"test-only"}});
      const body = await response.json();
      assert.equal(response.status,200);
      assert.equal(body.provider,"Gemini");
      assert.match(prompts.at(-1),new RegExp("Reply in "+expected));
    }
    assert.equal(prompts.length,3);
  } finally { globalThis.fetch = originalFetch; }
});

test("Gemini returns a controlled JSON error when its existing secret is missing", async () => {
  const request = new Request("https://flysmartglobal.pages.dev/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({message:"Hello",language:"en"})
  });
  const response = await chatRequest({request,env:{}});
  const body = await response.json();
  assert.equal(response.status,503);
  assert.equal(body.ok,false);
  assert.match(body.error,/Gemini is not configured/);
});

test("Explicit Pages chat route returns JSON for unsupported methods", async () => {
  const request = new Request("https://flysmartglobal.pages.dev/api/chat",{method:"GET"});
  const response = await chatGetRequest({request,env:{GEMINI_API_KEY:"test-only"}});
  assert.equal(response.status,405);
  assert.equal(response.headers.get("content-type"),"application/json; charset=utf-8");
  assert.deepEqual(await response.json(),{ok:false,error:"Method not allowed."});
});

test("Homepage AI chat uses only the canonical Pages API route", () => {
  assert.match(homepage,/fetch\('\/api\/chat', chatRequest\)/);
  assert.doesNotMatch(homepage,/flysmartglobal-api\.tinakhoi0303\.workers\.dev\/api\/chat/);
});

test("Pages route manifest includes API and locale paths without overlapping global rules", () => {
  assert.ok(routes.include.includes("/"));
  assert.ok(routes.include.includes("/api/*"));
  assert.equal(routes.include.includes("/*"), false);
  assert.equal(routes.exclude.includes("/api/*"), false);
  for (const locale of ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]) {
    assert.ok(routes.include.includes("/" + locale + "/*"), "missing locale route " + locale);
  }
});
