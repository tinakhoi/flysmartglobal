
export async function onRequestPost(context) {
  const corsHeaders = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: corsHeaders
    });

  try {
    const apiKey = context.env.GEMINI_API_KEY;

    if (!apiKey) {
      return json({ error: "AI API key is not configured." }, 500);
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
      return json({ error: "Please enter a message." }, 400);
    }

    if (message.length > 4000) {
      return json({ error: "Message is too long." }, 400);
    }

    const systemPrompt = `
You are FLYSMARTGLOBAL AI Travel Assistant.
Reply in ${language}.
Be fast, friendly, concise and practical.
Normally answer in 3-6 short sentences.
Answer the user's question directly.
Ask only one follow-up question when essential.
Use bullet points only when helpful.
Give detailed explanations only when requested.
Help with flights, hotels, destinations, transport,
insurance, tours and eSIM.
Never invent live prices, availability or bookings.
Users must book directly with the travel provider.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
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
  maxOutputTokens: 400
}
        })
      }
    );

    const result = await response.json();

        if (!response.ok) {
      console.error("Gemini API error:", response.status, result.error?.message);

      return json({
        error: "AI provider request failed.",
        details: result.error?.message || "Please try again."
      }, 502);
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return json({ error: "AI returned an empty response." }, 502);
    }

    return json({ reply });

  } catch (error) {
    return json({
      error: "Unable to process your request."
    }, 500);
  }
}

