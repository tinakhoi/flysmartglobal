
export async function onRequestPost(context) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });

  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return json({ error: "AI API key is not configured." }, 500);
    }

    let body;
    try {
      body = await context.request.json();
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }

    const message = String(body.message || "").trim();
    const languages = { en: "English", es: "Spanish", vi: "Vietnamese" };
    const language = languages[body.language] || "English";

    if (!message) return json({ error: "Please enter a message." }, 400);
    if (message.length > 4000) return json({ error: "Message is too long." }, 400);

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

    // Preserve the production model order, timeout and response budget.
    // A malformed/empty provider response is treated as a failed attempt,
    // allowing the configured fallback model to run.
    const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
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
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: message }] }],
              generationConfig: { temperature: 0.5, maxOutputTokens: 1800 }
            })
          }
        );

        const rawResponse = await response.text();
        let result = null;
        try {
          result = rawResponse ? JSON.parse(rawResponse) : null;
        } catch {
          console.error("Gemini returned non-JSON:", model, response.status);
          lastError = 502;
          continue;
        }

        if (!result || typeof result !== "object") {
          console.error("Gemini returned an empty body:", model, response.status);
          lastError = 502;
          continue;
        }

        if (!response.ok) {
          // A provider failure on the primary model must not prevent the
          // configured fallback model from being attempted.
          console.error("Gemini API error:", model, response.status, result.error?.message);
          lastError = response.status;
          continue;
        }

        const reply = result.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("")
          .trim();

        if (reply) return json({ reply });

        console.error("Gemini returned an empty reply:", model);
        lastError = 502;
      } catch (error) {
        console.error("Gemini request error:", model, error);
        lastError = 500;
      }
    }

    return json({
      error: lastError === 503 || lastError === 429
        ? "AI is temporarily busy. Please try again shortly."
        : "AI provider request failed. Please try again."
    }, 502);
  } catch (error) {
    console.error("AI function error:", error);
    return json({ error: "Unable to process your request." }, 500);
  }
}
