import { handleGeminiChat } from "../lib/gemini-chat.js";

const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const request=context.request;
  const requestUrl=new URL(request.url);

  if(requestUrl.pathname==="/api/chat") {
    if(request.method!=="POST") {
      return new Response(JSON.stringify({ok:false,error:"Method not allowed."}),{
        status:405,
        headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}
      });
    }
    try {
      return await handleGeminiChat(request,context.env);
    } catch(error) {
      console.error("FLYSMARTGLOBAL Gemini chat route failed:",String(error?.message||error).slice(0,180));
      return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store"}});
    }
  }

  const upstreamUrl=new URL(requestUrl.pathname+requestUrl.search,PRODUCTION_API_ORIGIN);
  try {
    const upstreamRequest=new Request(upstreamUrl,request);
    upstreamRequest.headers.delete("Host");
    upstreamRequest.headers.set("Origin","https://"+PRODUCTION_HOST);
    return await fetch(upstreamRequest);
  } catch {
    return Response.json({ok:false,error:"The FLYSMARTGLOBAL API is temporarily unavailable."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
