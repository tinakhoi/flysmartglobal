/**
 * Single AI chat bridge.
 * All Pages chat requests use the same Cloudflare Worker AI runtime as
 * Global Travel Intelligence. Preview requests remain isolated to staging.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const isPagesPreview =
    requestUrl.hostname !== PRODUCTION_HOST &&
    requestUrl.hostname.endsWith("." + PRODUCTION_HOST);
  const upstreamOrigin = isPagesPreview ? STAGING_API_ORIGIN : PRODUCTION_API_ORIGIN;
  const upstreamUrl = new URL("/api/chat" + requestUrl.search, upstreamOrigin);
  const upstreamResponse = await fetch(new Request(upstreamUrl, context.request));
  const headers = new Headers(upstreamResponse.headers);
  headers.set("x-fsg-api-bridge", (isPagesPreview ? "staging" : "production") + "-pages-function");
  headers.set("cache-control", "no-store");
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers
  });
}
