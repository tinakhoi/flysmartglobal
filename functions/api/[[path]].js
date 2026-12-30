/**
 * Cloudflare Pages Functions API bridge.
 * This catch-all route handles /api/* on Pages deployments that publish the
 * Functions directory. Keep its behavior aligned with the advanced-mode
 * _worker.js bridge so API callers never receive a Pages HTML fallback.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, PRODUCTION_API_ORIGIN);

  try {
    const upstreamRequest = new Request(upstreamUrl, context.request);
    // Pages hostname must never be forwarded to the API Worker.
    upstreamRequest.headers.delete("Host");
    upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
    upstreamRequest.headers.set("Accept", "application/json");

    const upstreamResponse = await fetch(upstreamRequest, { redirect: "manual" });
    const contentType = upstreamResponse.headers.get("content-type") || "";

    if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
      return Response.json(
        { ok: false, error: "The API bridge received an unexpected upstream redirect.", code: "API_UPSTREAM_REDIRECT" },
        { status: 502, headers: { "Cache-Control": "no-store", "X-FSG-API-BRIDGE": "redirect-blocked" } }
      );
    }
    if (/text\/html/i.test(contentType)) {
      console.error("FLYSMARTGLOBAL Pages Functions API bridge received HTML:", requestUrl.pathname);
      return Response.json(
        { ok: false, error: "The API upstream returned HTML instead of JSON.", code: "API_UPSTREAM_HTML" },
        { status: 502, headers: { "Cache-Control": "no-store", "X-FSG-API-BRIDGE": "invalid-upstream-content" } }
      );
    }

    const headers = new Headers(upstreamResponse.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-FSG-API-BRIDGE", "proxied");
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers
    });
  } catch (error) {
    console.error("FLYSMARTGLOBAL Pages Functions API bridge failed:", String(error?.message || error).slice(0, 180));
    return Response.json(
      { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable.", code: "API_BRIDGE_FETCH_FAILED" },
      { status: 502, headers: { "Cache-Control": "no-store", "X-FSG-API-BRIDGE": "fetch-failed" } }
    );
  }
}
