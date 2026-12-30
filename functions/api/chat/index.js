import { handleGeminiChat } from "../../lib/gemini-chat.js";

export async function onRequest(context) {
  if(context.request.method!=="POST") {
    return new Response(JSON.stringify({ok:false,error:"Method not allowed."}),{
      status:405,
      headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}
    });
  }
  try {
    return await handleGeminiChat(context.request,context.env);
  } catch(error) {
    console.error("FLYSMARTGLOBAL Gemini chat route failed:",String(error?.message||error).slice(0,180));
    return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
