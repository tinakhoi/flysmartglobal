import { servePage } from "../lib/locale-routing.js";

export async function onRequest(context) {
  return servePage(context.request,context.env,"zh-tw");
}
