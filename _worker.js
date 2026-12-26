/**
 * Cloudflare Pages advanced-mode API bridge.
 * Pages Functions were not being served by the current Pages deployment.
 * Route only /api/* through this Worker; all other assets are served directly
 * by the Pages asset layer. Production and branch-preview APIs stay isolated.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

export default {
  async fetch(request) {
    const requestUrl = new URL(request.url);
    if (!requestUrl.pathname.startsWith("/api/")) {
      return Response.json({ ok: false, error: "Not found." }, { status: 404 });
    }

    const isPagesPreview =
      requestUrl.hostname !== PRODUCTION_HOST &&
      requestUrl.hostname.endsWith("." + PRODUCTION_HOST);
    const upstreamOrigin = isPagesPreview ? STAGING_API_ORIGIN : PRODUCTION_API_ORIGIN;
    const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, upstreamOrigin);

    try {
      // Preserve method, body, cookies, CSRF and partner headers. The API Worker
      // performs its own origin, authentication, authorization and rate checks.
      const upstreamRequest = new Request(upstreamUrl, request);
      return await fetch(upstreamRequest);
    } catch {
      return Response.json(
        { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }
  }
};
