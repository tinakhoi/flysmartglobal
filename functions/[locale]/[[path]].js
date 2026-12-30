import { localeRoute, servePage } from "../../lib/locale-routing.js";

export async function onRequest(context) {
  const route=localeRoute(new URL(context.request.url).pathname);
  if(!route) return context.next();
  return servePage(context.request,context.env);
}
