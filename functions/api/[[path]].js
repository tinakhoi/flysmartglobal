/**
 * Cloudflare Pages catch-all API bridge.
 *
 * This runs the same API handler as the standalone Worker, but inside the
 * Pages Functions runtime so browser requests to /api/* stay same-origin.
 * Configure the Pages D1 binding named DB and the required secrets/vars
 * in the Cloudflare Pages project before enabling production features.
 */
import api from "../../worker/src/index.js";

export async function onRequest(context) {
  return api.fetch(context.request, context.env);
}
