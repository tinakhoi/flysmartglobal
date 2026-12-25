/**
 * FLYSMARTGLOBAL Pages API bridge.
 *
 * Production Pages runs the API handler with its production DB binding.
 * Preview deployments proxy to an isolated staging Worker and D1 database,
 * so preview registrations never touch production customer data.
 */
import api from "../../worker/src/index.js";

const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const STAGING_API = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const isPagesPreview =
    requestUrl.hostname !== PRODUCTION_HOST &&
    requestUrl.hostname.endsWith("." + PRODUCTION_HOST);

  if (isPagesPreview) {
    requestUrl.hostname = new URL(STAGING_API).hostname;
    return fetch(new Request(requestUrl.toString(), context.request));
  }

  return api.fetch(context.request, context.env);
}
