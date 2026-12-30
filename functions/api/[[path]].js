/**
 * Catch-all Pages Function for the existing API Worker.
 * /api/chat is handled by the more-specific functions/api/chat.js route.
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

export async function onRequest(context) {
  const incoming = new URL(context.request.url);
  const upstreamUrl = new URL(incoming.pathname + incoming.search, PRODUCTION_API_ORIGIN);

  try {
    const upstreamRequest = new Request(upstreamUrl, context.request);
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
