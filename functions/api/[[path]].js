/**
 * Cloudflare Pages API bridge.
 *
 * Preview deployments use the isolated staging Worker and staging D1 database.
 * Production continues to execute the API locally with its Production bindings.
 */
import api from "../../worker/src/index.js";

const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const isPagesPreview =
    requestUrl.hostname !== PRODUCTION_HOST &&
    requestUrl.hostname.endsWith("." + PRODUCTION_HOST);

  if (isPagesPreview) {
    const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, STAGING_API_ORIGIN);
    const upstreamRequest = new Request(upstreamUrl, context.request);
    return fetch(upstreamRequest);
  }

  return api.fetch(context.request, context.env);
}
