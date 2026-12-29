import { LOCALES, handleDefaultPageRequest, localeRoute } from "./_shared/locale-middleware.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return context.next();
  if (localeRoute(url.pathname)) return context.next();
  return handleDefaultPageRequest(context);
}
