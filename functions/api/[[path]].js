/**
 * Single Cloudflare Pages Functions API entrypoint.
 * The project uses the standard /functions router; do not pair this with an
 * Advanced Mode _worker.js, which previously was not activated by the Pages
 * deployment and caused API paths to fall through to static assets.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

const json = (data, status = 200, extraHeaders = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  }
});

async function handleGeminiChat(request, env) {
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed.", code: "CHAT_METHOD_NOT_ALLOWED" }, 405, {
      "X-FSG-GEMINI-HANDLER": "pages-functions"
    });
  }

  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("FLYSMARTGLOBAL Gemini chat is missing the GEMINI_API_KEY Pages binding.");
    return json({
      ok: false,
      error: "Gemini is not configured for this Pages deployment.",
      code: "GEMINI_KEY_NOT_BOUND"
    }, 503, { "X-FSG-GEMINI-HANDLER": "pages-functions" });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request body.", code: "CHAT_INVALID_JSON" }, 400, {
      "X-FSG-GEMINI-HANDLER": "pages-functions"
    });
  }

  const message = String(input?.message || "").trim();
  const languages = { en: "English", es: "Spanish", vi: "Vietnamese" };
  const language = languages[input?.language] || "English";
  if (!message) return json({ ok: false, error: "Please enter a message." }, 400, {
    "X-FSG-GEMINI-HANDLER": "pages-functions"
  });
  if (message.length > 4000) return json({ ok: false, error: "Message is too long." }, 413, {
    "X-FSG-GEMINI-HANDLER": "pages-functions"
  });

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

      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (reply) {
        return json({
          ok: true,
          reply,
          sources: [],
          aiStatus: "generated",
          aiModel: model,
          provider: "Gemini"
        }, 200, { "X-FSG-GEMINI-HANDLER": "pages-functions" });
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
  }, 502, { "X-FSG-GEMINI-HANDLER": "pages-functions" });
}

async function proxyApi(request) {
  const incoming = new URL(request.url);
  const upstreamUrl = new URL(incoming.pathname + incoming.search, PRODUCTION_API_ORIGIN);

  try {
    const upstreamRequest = new Request(upstreamUrl, request);
    upstreamRequest.headers.delete("Host");
    upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
    upstreamRequest.headers.set("Accept", "application/json");

    const upstream = await fetch(upstreamRequest, { redirect: "manual" });
    const contentType = upstream.headers.get("content-type") || "";

    if (upstream.status >= 300 && upstream.status < 400) {
      return json({ ok: false, error: "The API bridge received an unexpected upstream redirect.", code: "API_UPSTREAM_REDIRECT" }, 502, {
        "X-FSG-API-BRIDGE": "redirect-blocked"
      });
    }
    if (/text\/html/i.test(contentType)) {
      return json({ ok: false, error: "The API upstream returned HTML instead of JSON.", code: "API_UPSTREAM_HTML" }, 502, {
        "X-FSG-API-BRIDGE": "invalid-upstream-content"
      });
    }

    const headers = new Headers(upstream.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-FSG-API-BRIDGE", "proxied");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers
    });
  } catch (error) {
    console.error("FLYSMARTGLOBAL API bridge failed:", String(error?.message || error).slice(0, 180));
    return json({ ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable.", code: "API_BRIDGE_FETCH_FAILED" }, 502, {
      "X-FSG-API-BRIDGE": "fetch-failed"
    });
  }
}

export async function onRequest(context) {
  const pathname = new URL(context.request.url).pathname;
  if (pathname === "/api/chat") return handleGeminiChat(context.request, context.env);
  return proxyApi(context.request);
}
