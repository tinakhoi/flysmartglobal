import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workerSource = await readFile(new URL("../_worker.js", import.meta.url), "utf8");
const homepage = await readFile(new URL("../index.html", import.meta.url), "utf8");
const routes = JSON.parse(await readFile(new URL("../_routes.json", import.meta.url), "utf8"));
const wrangler = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(workerSource).toString("base64"));

test("Advanced Worker owns Gemini chat and retries the existing fallback model", async () => {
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
    const response = await worker.fetch(request,{GEMINI_API_KEY:"test-only",ASSETS:{fetch:async()=>new Response("assets")}});
    const body = await response.json();
    assert.equal(response.status,200);
    assert.equal(body.ok,true);
    assert.equal(body.aiStatus,"generated");
    assert.equal(body.provider,"Gemini");
    assert.match(body.reply,/Hola/);
    assert.match(calls[0].url,/gemini-3\.8-flash:generateContent$/);
    assert.match(calls[1].url,/gemini-3\.5-flash-lite:generateContent$/);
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
    const response = await worker.fetch(request,{GEMINI_API_KEY:"test-only",ASSETS:{fetch:async()=>new Response("assets")}});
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
      const response = await worker.fetch(request,{GEMINI_API_KEY:"test-only",ASSETS:{fetch:async()=>new Response("assets")}});
      const body = await response.json();
      assert.equal(response.status,200);
      assert.equal(body.provider,"Gemini");
      assert.match(prompts.at(-1),new RegExp("Reply in "+expected));
    }
    assert.equal(prompts.length,3);
  } finally { globalThis.fetch = originalFetch; }
});

test("Production/Preview chat returns controlled JSON when the existing Pages secret is absent", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => { providerCalls++; return Response.json({}); };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/chat",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({message:"Hello",language:"en"})
    });
    const response = await worker.fetch(request,{ASSETS:{fetch:async()=>new Response("assets")}});
    const body = await response.json();
    assert.equal(response.status,503);
    assert.equal(body.ok,false);
    assert.match(body.error,/Gemini is not configured/);
    assert.equal(providerCalls,0);
  } finally { globalThis.fetch = originalFetch; }
});

test("Chat route rejects unsupported methods with JSON before proxying", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded=true; return new Response(""); };
  try {
    const request = new Request("https://flysmartglobal.pages.dev/api/chat",{method:"GET",headers:{accept:"application/json"}});
    const response = await worker.fetch(request,{GEMINI_API_KEY:"test-only",ASSETS:{fetch:async()=>new Response("assets")}});
    assert.equal(response.status,405);
    assert.equal(response.headers.get("content-type"),"application/json");
    assert.deepEqual(await response.json(),{ok:false,error:"Method not allowed."});
    assert.equal(forwarded,false);
  } finally { globalThis.fetch = originalFetch; }
});

test("Advanced Worker API bridge forwards non-chat paths to the canonical API Worker", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded;
  globalThis.fetch = async request => {
    forwarded=request;
    return Response.json({ok:true,coverage:{monitoredSources:12}});
  };
  try {
    const request = new Request("https://preview-123.flysmartglobal.pages.dev/api/legal/coverage?fresh=1",{
      headers:{origin:"https://preview-123.flysmartglobal.pages.dev","x-fsg-test":"preserved"}
    });
    const response = await worker.fetch(request,{ASSETS:{fetch:async()=>new Response("assets")}});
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

test("Homepage AI chat uses the same-origin Advanced Worker API", () => {
  assert.match(homepage,/fetch\('\/api\/chat', chatRequest\)/);
  assert.doesNotMatch(homepage,/flysmartglobal-api\.tinakhoi0303\.workers\.dev\/api\/chat/);
});

test("Advanced Worker runs before static assets and is the sole Pages router", () => {
  assert.match(workerSource,/export default\s*\{/);
  assert.equal(wrangler.pages_build_output_dir,"./dist");
  assert.equal(wrangler.assets.run_worker_first,true);
  assert.ok(routes.include.includes("/*"));
  assert.equal(routes.exclude.length,0);
});
