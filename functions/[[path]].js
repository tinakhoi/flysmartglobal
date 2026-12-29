import { handleDefaultPageRequest, handleLocaleRequest, localeRoute } from "./_shared/locale-middleware.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return context.next();
  const route = localeRoute(url.pathname);
  if (route) return handleLocaleRequest(context, route.locale);
  return handleDefaultPageRequest(context);
}
