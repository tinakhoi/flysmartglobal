/**
 * Explicit Cloudflare Pages Function route for /api/chat.
 * Keep the existing Gemini provider and model fallback; no new provider.
 */
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-FSG-GEMINI-HANDLER": "pages-functions-chat"
  }
});

export async function onRequest(context) {
  const request = context.request;
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed.", code: "CHAT_METHOD_NOT_ALLOWED" }, 405);
  }

  const apiKey = context.env?.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("FLYSMARTGLOBAL Gemini chat is missing the GEMINI_API_KEY Pages binding.");
    return json({ ok: false, error: "Gemini is not configured for this Pages deployment.", code: "GEMINI_KEY_NOT_BOUND" }, 503);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request body.", code: "CHAT_INVALID_JSON" }, 400);
  }

  const message = String(input?.message || "").trim();
  const languages = { en: "English", es: "Spanish", vi: "Vietnamese" };
  const language = languages[input?.language] || "English";
  if (!message) return json({ ok: false, error: "Please enter a message." }, 400);
  if (message.length > 4000) return json({ ok: false, error: "Message is too long." }, 413);

  const systemPrompt = [
    "You are FLYSMARTGLOBAL AI Travel Assistant.",
    "Reply in " + language + ".",
    "Be friendly, fast, concise and practical. Normally answer in 3-6 short sentences.",
    "Answer directly and ask only one follow-up question when essential.",
    "Help with flights, hotels, destinations, transport, insurance, tours and eSIM.",
    "Never invent live prices, availability, schedules or bookings.",
    "Users must book directly with travel providers."
  ].join("\n");

  let lastError = "AI provider request failed.";
  for (const model of ["gemini-3.8-flash", "gemini-3.5-flash-lite"]) {
    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: message }] }],
            generationConfig: { maxOutputTokens: 1800 }
          })
        }
      );

      const raw = await response.text();
      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        lastError = "AI provider returned an invalid response.";
        console.error("Gemini returned non-JSON:", model, response.status);
        continue;
      }

      if (!data || typeof data !== "object") {
        lastError = "AI provider returned an empty response.";
        console.error("Gemini returned an empty body:", model, response.status);
        continue;
      }

      if (!response.ok) {
        lastError = data.error?.message || "AI provider request failed.";
        console.error("Gemini API error:", model, response.status);
        continue;
      }

      const reply = data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
      if (reply) {
        return json({
          ok: true,
          reply,
          sources: [],
          aiStatus: "generated",
          aiModel: model,
          provider: "Gemini"
        });
      }

      lastError = "AI provider returned an empty reply.";
      console.error("Gemini returned an empty reply:", model);
    } catch (error) {
      lastError = String(error?.message || error).slice(0, 240);
      console.error("Gemini request error:", model, lastError);
    }
  }

  return json({
    ok: false,
    error: "AI is temporarily unavailable. " + lastError,
    code: "GEMINI_PROVIDER_FAILED"
  }, 502);
}
