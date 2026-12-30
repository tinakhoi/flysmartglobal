/**
 * Pages middleware is the single API dispatch point. Keep API handling out of
 * the wildcard page router so API requests cannot fall through to HTML assets.
 */
import { onRequest as handleApiRequest } from "./api/[[path]].js";

export async function onRequest(context) {
  const pathname = new URL(context.request.url).pathname;
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return handleApiRequest(context);
  }
  return context.next();
}
