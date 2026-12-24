import { handlePartnerHub } from "../../../worker/src/partner-hub.js";
export async function onRequest(context) {
  return handlePartnerHub(context.request, context.env);
}
