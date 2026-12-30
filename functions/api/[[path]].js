/**
 * Cloudflare Pages Functions API bridge.
 * Preview deployments use the isolated staging Worker; production uses the
 * production Worker. The response marker proves this route actually ran.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const isPagesPreview =
    requestUrl.hostname !== PRODUCTION_HOST &&
    requestUrl.hostname.endsWith("." + PRODUCTION_HOST);
  const environment = isPagesPreview ? "staging" : "production";
  const upstreamOrigin = isPagesPreview ? STAGING_API_ORIGIN : PRODUCTION_API_ORIGIN;
  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, upstreamOrigin);

  try {
    const upstreamRequest = new Request(upstreamUrl, context.request);
    const upstreamResponse = await fetch(upstreamRequest);
    const headers = new Headers(upstreamResponse.headers);
    headers.set("x-fsg-api-bridge", environment + "-pages-function");
    headers.set("cache-control", "no-store");
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers
    });
  } catch {
    return Response.json(
      { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable.", code: "API_UPSTREAM_UNAVAILABLE" },
      {
        status: 502,
        headers: {
          "cache-control": "no-store",
          "x-fsg-api-bridge": environment + "-pages-function"
        }
      }
    );
  }
}
