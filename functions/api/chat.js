
export async function onRequestPost(context) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers
    });

  try {
    const apiKey = context.env.GEMINI_API_KEY;

    if (!apiKey) {
      return json({
        error: "AI API key is not configured."
      }, 500);
    }

    const body = await context.request.json();
    const message = String(body.message || "").trim();

    const languages = {
      en: "English",
      es: "Spanish",
      vi: "Vietnamese"
    };

    const language = languages[body.language] || "English";

    if (!message) {
      return json({
        error: "Please enter a message."
      }, 400);
    }

    if (message.length > 4000) {
      return json({
        error: "Message is too long."
      }, 400);
    }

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

    const models = [
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite"
    ];

    let lastError = null;

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            signal: AbortSignal.timeout(20000),
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemPrompt }]
              },
              contents: [{
                role: "user",
                parts: [{ text: message }]
              }],
              generationConfig: {
                temperature: 0.5,
                maxOutputTokens: 1800
              }
            })
          }
        );

        // Read once as text: upstream gateways can occasionally return an empty
        // or non-JSON body. Never let that parsing failure escape as an empty Pages response.
        const rawResponse = await response.text();
        let result = null;
        try {
          result = rawResponse ? JSON.parse(rawResponse) : null;
        } catch {
          console.error("Gemini returned a non-JSON response:", model, response.status,
            response.headers.get("content-type") || "unknown content type",
            rawResponse.slice(0, 240));
          lastError = response.status || 502;
          continue;
        }

        if (!result || typeof result !== "object") {
          console.error("Gemini returned an empty response body:", model, response.status);
          lastError = response.status || 502;
          continue;
        }

        if (!response.ok) {
          console.error(
            "Gemini API error:",
            model,
            response.status,
            result.error?.message
          );

          lastError = response.status;

          // A model-specific 404 or transient gateway/rate-limit response must
          // not stop the configured fallback model from being tried.
          if ([404, 408, 429, 500, 502, 503, 504].includes(response.status)) {
            continue;
          }

          // Authentication and request-validation errors are not helped by
          // switching models; stop without exposing provider internals.
          return json({
            error: response.status === 401 || response.status === 403
              ? "AI service authentication is unavailable. Please contact support."
              : "AI provider request failed."
          }, 502);
        }

        const reply = result.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("")
          .trim();

        if (reply) {
          return json({ reply });
        }

        console.error("Gemini returned an empty response:", model);
        lastError = 502;

      } catch (error) {
        console.error("Gemini request error:", model, error);
        lastError = 500;
      }
    }

    return json({
      error: [408, 429, 500, 502, 503, 504].includes(lastError)
        ? "AI is temporarily unavailable. Please try again shortly."
        : "AI provider request failed. Please try again."
    }, 502);

  } catch (error) {
    console.error("AI function error:", error);

    return json({
      error: "Unable to process your request."
    }, 500);
  }
}
