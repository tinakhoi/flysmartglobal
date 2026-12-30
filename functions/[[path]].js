import { handleDefaultPageRequest, handleLocaleRequest, localeRoute } from "./_shared/locale-middleware.js";
import { onRequest as handleApiRequest } from "./api/[[path]].js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  // Pages wildcard routing must forward API requests explicitly to the
  // same-origin Worker bridge. Calling context.next() here can fall through
  // to the static asset layer on Preview and return HTML without the bridge
  // marker, which is unsafe to treat as an API response.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    return handleApiRequest(context);
  }
  const route = localeRoute(url.pathname);
  if (route) return handleLocaleRequest(context, route.locale);
  return handleDefaultPageRequest(context);
}
