import { handleLocaleRequest, handleDefaultPageRequest, localeRoute, pageLanguage, injectLocaleRuntime } from "../../functions/_shared/locale-middleware.js";

export { localeRoute, pageLanguage, injectLocaleRuntime, handleDefaultPageRequest };

export default {
  async fetch(request, env) {
    const route = localeRoute(new URL(request.url).pathname);
    if (!route) return handleDefaultPageRequest({
      request,
      next: nextRequest => env.ASSETS.fetch(nextRequest || request)
    });
    return handleLocaleRequest({
      request,
      next: nextRequest => env.ASSETS.fetch(nextRequest || request)
    }, route.locale);
  }
};
