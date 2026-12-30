/**
 * Global Pages middleware for 15-locale URL routing.
 * _routes.json limits invocation to /api and locale-prefixed paths so ordinary
 * static assets continue to be served without invoking Functions.
 */
export const LOCALES = Object.freeze(["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);

export function localeRoute(pathname) {
  const match = String(pathname || "/").match(/^\/([^/]+)(\/.*)?$/);
  if (!match || !LOCALES.includes(match[1].toLowerCase())) return null;
  return { locale: match[1].toLowerCase(), assetPath: match[2] || "/" };
}

export function pageLanguage(html) {
  const match = String(html).match(/<html[^>]*\blang\s*=\s*["']([a-z]{2}(?:-[a-z]{2})?)["']/i);
  const value = (match?.[1] || "en").toLowerCase();
  return LOCALES.includes(value) ? value : value.split("-")[0];
}

export function injectLocaleRuntime(html, locale, contentLanguage, fallback) {
  const safe = value => JSON.stringify(value).replace(/</g, "\\u003c");
  const bootstrap = "<script>window.FSG_ROUTE_LOCALE=" + safe(locale) +
    ";window.FSG_CONTENT_LANGUAGE=" + safe(contentLanguage) +
    ";window.FSG_LOCALE_FALLBACK=" + (fallback ? "true" : "false") + ";</script>";
  const scripts = [
    ["/fsg-i18n.js", "fsg-i18n.js"],
    ["/universal-website-language-bridge.js", "universal-website-language-bridge.js"],
    ["/fsg-language-switcher.js", "fsg-language-switcher.js"]
  ].filter(([src]) => !html.includes('src="' + src) && !html.includes("src='" + src))
    .map(([src]) => '<script src="' + src + '" defer></script>').join("");
  const runtime = bootstrap + scripts;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, runtime + "</head>") : runtime + html;
}

function rewrittenRequest(request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return new Request(url.toString(), request);
}

export async function onRequest(context) {
  const request = context.request;
  const route = localeRoute(new URL(request.url).pathname);
  if (!route) return context.next();

  let response;
  let fallback = false;
  if (route.locale === "en") {
    response = await context.next(rewrittenRequest(request, route.assetPath));
  } else {
    response = await context.next();
    if (response.status === 404) {
      response = await context.next(rewrittenRequest(request, route.assetPath));
      fallback = response.status !== 404;
    }
  }

  const type = response.headers.get("content-type") || "";
  if (!response.ok || !/text\/html/i.test(type)) return response;

  const original = await response.text();
  const contentLanguage = pageLanguage(original);
  if (contentLanguage !== route.locale) fallback = true;
  const html = injectLocaleRuntime(original, route.locale, contentLanguage, fallback);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-language", contentLanguage);
  headers.set("x-fsg-route-locale", route.locale);
  headers.set("x-fsg-locale-fallback", fallback ? "true" : "false");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}
