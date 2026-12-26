/**
 * Cloudflare Pages API bridge.
 * Production requests proxy to the production Worker; branch previews proxy
 * to the isolated staging Worker. This keeps D1/secrets in the Worker runtime
 * and avoids relying on Pages Functions bindings for the API.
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
  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, upstreamOrigin);
  const upstreamRequest = new Request(upstreamUrl, context.request);
  return fetch(upstreamRequest);
}
