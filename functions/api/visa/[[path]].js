/**
 * Cloudflare Pages API bridge.
 * Every Pages deployment proxies to the authoritative production Worker.
 * D1 and secrets remain isolated in the API Worker runtime.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  // Preview hostnames are immutable deployment IDs, not evidence that a
  // matching staging API Worker exists. Keep every API route on production.
  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, PRODUCTION_API_ORIGIN);
  const upstreamRequest = new Request(upstreamUrl, context.request);
  // Never forward the incoming Pages Host header to the API Worker.
  // It can cause the fetch to be routed back to Pages and return index.html.
  upstreamRequest.headers.delete("Host");
  upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
  return fetch(upstreamRequest);
}
