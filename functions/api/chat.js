import { handleGeminiChat } from "../lib/gemini-chat.js";

export async function onRequest(context) {
  try {
    return await handleGeminiChat(context.request,context.env);
  } catch (error) {
    console.error("FLYSMARTGLOBAL Gemini chat route failed:",String(error?.message||error).slice(0,180));
    return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
