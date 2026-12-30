const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

async function handleGeminiChat(request, apiKey) {
  const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
  const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers});
  let input;
  try { input = await request.json(); }
  catch { return json({ok:false,error:"Invalid request body."},400); }

  const message = String(input?.message || "").trim();
  const languages = {en:"English",es:"Spanish",vi:"Vietnamese"};
  const language = languages[input?.language] || "English";
  if (!message) return json({ok:false,error:"Please enter a message."},400);
  if (message.length > 4000) return json({ok:false,error:"Message is too long."},400);

  const systemPrompt = `
You are FLYSMARTGLOBAL AI Travel Assistant.
Reply in ${language}.
Be friendly, fast, concise and practical.
Normally answer in 3-6 short sentences.
Answer directly.
Ask only one follow-up question when essential.
Help with flights, hotels, destinations, transport,
insurance, tours and eSIM.
Never invent live prices, availability or bookings.
Users must book directly with travel providers.
`;

  let lastError = null;
  for (const model of ["gemini-3.8-flash","gemini-3.5-flash-lite"]) {
    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        {
          method:"POST",
          headers:{"content-type":"application/json","x-goog-api-key":apiKey},
          signal:AbortSignal.timeout(20000),
          body:JSON.stringify({
            systemInstruction:{parts:[{text:systemPrompt}]},
            contents:[{role:"user",parts:[{text:message}]}],
            generationConfig:{temperature:0.5,maxOutputTokens:1800}
          })
        }
      );
      const raw = await response.text();
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; }
      catch {
        console.error("Gemini returned non-JSON:",model,response.status);
        lastError = 502;
        continue;
      }
      if (!data || typeof data !== "object") {
        console.error("Gemini returned an empty body:",model,response.status);
        lastError = 502;
        continue;
      }
      if (!response.ok) {
        console.error("Gemini API error:",model,response.status,data.error?.message);
        lastError = response.status;
        if ([429,500,502,503,504].includes(response.status)) continue;
        return json({ok:false,error:"AI provider request failed."},502);
      }
      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part=>part.text||"").join("").trim();
      if (reply) return json({ok:true,reply,sources:[],aiStatus:"generated",aiModel:model,provider:"Gemini"});
      console.error("Gemini returned an empty reply:",model);
      lastError = 502;
    } catch (error) {
      console.error("Gemini request error:",model,error);
      lastError = 500;
    }
  }
  return json({
    ok:false,
    error:lastError===503||lastError===429
      ?"AI is temporarily busy. Please try again shortly."
      :"AI provider request failed. Please try again."
  },502);
}

export async function onRequest(context) {
  const request = context.request;
  const requestUrl = new URL(request.url);

  // One canonical Pages API gateway owns /api/chat and proxies every other API route.
  if (requestUrl.pathname === "/api/chat") {
    if (request.method !== "POST") {
      return Response.json({ok:false,error:"Method not allowed."},{status:405,headers:{"Cache-Control":"no-store"}});
    }
    if (!context.env?.GEMINI_API_KEY) {
      return Response.json({ok:false,error:"Gemini is not configured for this Pages deployment."},{status:503,headers:{"Cache-Control":"no-store"}});
    }
    try {
      return await handleGeminiChat(request,context.env.GEMINI_API_KEY);
    } catch (error) {
      console.error("FLYSMARTGLOBAL Gemini chat bridge failed:",String(error?.message||error).slice(0,180));
      return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store"}});
    }
  }

  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search,PRODUCTION_API_ORIGIN);
  try {
    const upstreamRequest = new Request(upstreamUrl,request);
    upstreamRequest.headers.delete("Host");
    upstreamRequest.headers.set("Origin","https://"+PRODUCTION_HOST);
    return await fetch(upstreamRequest);
  } catch {
    return Response.json({ok:false,error:"The FLYSMARTGLOBAL API is temporarily unavailable."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
