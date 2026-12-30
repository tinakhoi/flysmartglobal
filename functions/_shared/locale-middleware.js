/**
 * Shared locale middleware for Cloudflare Pages Functions.
 * Keep Pages Functions routing as the single routing mode: the API catch-all
 * under functions/api and these locale handlers must run in the same runtime.
 */
export const LOCALES = Object.freeze(["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);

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
    "/fsg-i18n.js",
    "/universal-website-language-bridge.js",
    "/fsg-language-switcher.js",
    "/fsg-global-dom-localizer.js"
  ].filter(src => !html.includes('src="' + src) && !html.includes("src='" + src))
   .map(src => '<script src="' + src + '" defer></script>').join("");
  const runtime = bootstrap + scripts;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, runtime + "</head>") : runtime + html;
}

function injectSeo(html, requestUrl, locale, assetPath) {
  const url = new URL(requestUrl);
  const canonicalOrigin = url.hostname.endsWith(".flysmartglobal.pages.dev") && url.hostname !== "flysmartglobal.pages.dev"
    ? "https://flysmartglobal.pages.dev"
    : url.origin;
  const pathFor = code => code === "en" ? assetPath : "/" + code + (assetPath === "/" ? "/" : assetPath);
  const languageTag = code => ({"zh-cn":"zh-CN","zh-tw":"zh-TW"}[code] || code);
  const escapeAttr = value => String(value).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
  const links = [
    '<link rel="canonical" href="' + escapeAttr(canonicalOrigin + pathFor(locale)) + '">',
    ...LOCALES.map(code => '<link rel="alternate" hreflang="' + languageTag(code) + '" href="' + escapeAttr(canonicalOrigin + pathFor(code)) + '">'),
    '<link rel="alternate" hreflang="x-default" href="' + escapeAttr(canonicalOrigin + assetPath) + '">'
  ].join("");
  let result = String(html).replace(/<link\b(?=[^>]*\brel\s*=\s*["'](?:canonical|alternate)["'])[^>]*>/gi,"");
  result = result.replace(/<html\b([^>]*)>/i, (tag, attrs) => {
    const clean = attrs.replace(/\s(?:lang|dir)\s*=\s*(["'])[^"']*\1/gi,"");
    return '<html' + clean + ' lang="' + locale + '" dir="' + (locale === "ar" ? "rtl" : "ltr") + '">';
  });
  return /<\/head>/i.test(result) ? result.replace(/<\/head>/i, links + "</head>") : links + result;
}

export function localeRoute(pathname) {
  const match = String(pathname || "/").match(/^\/([^/]+)(\/.*)?$/);
  if (!match || !LOCALES.includes(match[1].toLowerCase())) return null;
  return { locale: match[1].toLowerCase(), assetPath: match[2] || "/" };
}

export async function handleLocaleRequest(context, locale) {
  const originalUrl = new URL(context.request.url);
  const prefix = "/" + locale;
  if (originalUrl.pathname !== prefix && !originalUrl.pathname.startsWith(prefix + "/")) return context.next();

  const assetPath = originalUrl.pathname.slice(prefix.length) || "/";
  let response = await context.next();
  let fallback = false;

  if (response.status === 404) {
    const fallbackUrl = new URL(originalUrl);
    fallbackUrl.pathname = assetPath;
    response = await context.next(new Request(fallbackUrl, context.request));
    fallback = response.status !== 404;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || !/text\/html/i.test(contentType)) {
    const headers = new Headers(response.headers);
    headers.set("x-fsg-route-locale", locale);
    headers.set("x-fsg-locale-fallback", fallback ? "true" : "false");
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }

  const originalHtml = await response.text();
  const contentLanguage = pageLanguage(originalHtml);
  if (contentLanguage !== locale) fallback = true;
  const html = injectLocaleRuntime(injectSeo(originalHtml, originalUrl, locale, assetPath), locale, contentLanguage, fallback);
  const headers = new Headers(response.headers);
  headers.set("content-type","text/html; charset=utf-8");
  headers.set("content-language",contentLanguage);
  headers.set("x-fsg-route-locale",locale);
  headers.set("x-fsg-locale-fallback",fallback ? "true" : "false");
  return new Response(html,{status:response.status,statusText:response.statusText,headers});
}

export async function handleDefaultPageRequest(context) {
  const url = new URL(context.request.url);
  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || !/text\/html/i.test(contentType)) return response;

  const originalHtml = await response.text();
  const contentLanguage = pageLanguage(originalHtml);
  const html = injectLocaleRuntime(injectSeo(originalHtml, url, "en", url.pathname), "en", contentLanguage, false);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-language", contentLanguage);
  headers.set("x-fsg-route-locale", "en");
  headers.set("x-fsg-locale-fallback", "false");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}
