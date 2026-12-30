import { handleDefaultPageRequest, handleLocaleRequest, localeRoute } from "./_shared/locale-middleware.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const route = localeRoute(url.pathname);
  if (route) return handleLocaleRequest(context, route.locale);
  return handleDefaultPageRequest(context);
}
