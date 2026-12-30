/**
 * Cloudflare Pages API bridge.
 * Production requests proxy to the production Worker; branch previews proxy
 * to the isolated staging Worker. This keeps D1/secrets in the Worker runtime
 * and avoids relying on Pages Functions bindings for the API.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  // Keep every Pages deployment on the authoritative production API.
  // Immutable preview hostnames do not imply that a staging Worker is deployed.
  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, PRODUCTION_API_ORIGIN);
  const upstreamRequest = new Request(upstreamUrl, context.request);
  // Never forward the incoming Pages Host header to the API Worker.
  // It can cause the fetch to be routed back to Pages and return index.html.
  upstreamRequest.headers.delete("Host");
  upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
  return fetch(upstreamRequest);
}
