/**
 * Cloudflare Pages advanced-mode API and locale router.
 * Locale-prefixed URLs reuse translated static assets when present. If a page
 * is not yet translated, the English asset is served with an explicit fallback
 * marker; no missing translation is silently presented as complete.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";
const LOCALES = Object.freeze(["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);

function localeRoute(pathname) {
  const match = String(pathname || "/").match(/^\/([^/]+)(\/.*)?$/);
  if (!match || !LOCALES.includes(match[1].toLowerCase())) return null;
  return { locale: match[1].toLowerCase(), assetPath: match[2] || "/" };
}

function pageLanguage(html) {
  const match = String(html).match(/<html[^>]*\blang\s*=\s*["']([a-z]{2}(?:-[a-z]{2})?)["']/i);
  const value = (match?.[1] || "en").toLowerCase();
  return LOCALES.includes(value) ? value : value.split("-")[0];
}

function injectLocaleRuntime(html, locale, contentLanguage, fallback) {
  const safe = value => JSON.stringify(value).replace(/</g, "\\u003c");
  const bootstrap = "<script>window.FSG_ROUTE_LOCALE=" + safe(locale) +
    ";window.FSG_CONTENT_LANGUAGE=" + safe(contentLanguage) +
    ";window.FSG_LOCALE_FALLBACK=" + (fallback ? "true" : "false") + ";</script>";
  const scripts = [
    ["/fsg-i18n.js", "fsg-i18n.js"],
    ["/universal-website-language-bridge.js", "universal-website-language-bridge.js"],
    ["/fsg-language-switcher.js", "fsg-language-switcher.js"],
    ["/fsg-global-dom-localizer.js", "fsg-global-dom-localizer.js"]
  ].filter(([src]) => !html.includes('src="' + src) && !html.includes("src='" + src))
   .map(([src]) => '<script src="' + src + '" defer></script>').join("");
  const runtime = bootstrap + scripts;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, runtime + "</head>") : runtime + html;
}

function injectLocaleSeo(html, requestUrl, locale, assetPath) {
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

async function fetchAsset(request, env, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return env.ASSETS.fetch(new Request(url.toString(), request));
}

async function servePage(request, env) {
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== "function") {
    return Response.json({ok:false,error:"Static asset binding is unavailable."},{status:503});
  }
  const url = new URL(request.url);
  const route = localeRoute(url.pathname);
  let response;
  const locale = route?.locale || "en";
  let fallback = false;

  if (route) {
    if (locale === "en") {
      response = await fetchAsset(request, env, route.assetPath);
    } else {
      response = await fetchAsset(request, env, url.pathname);
      if (response.status === 404) {
        response = await fetchAsset(request, env, route.assetPath);
        fallback = response.status !== 404;
      }
    }
  } else {
    response = await env.ASSETS.fetch(request);
  }

  const type = response.headers.get("content-type") || "";
  if (!/text\/html/i.test(type) || !response.ok) return response;
  const original = await response.text();
  const contentLanguage = pageLanguage(original);
  if (route && contentLanguage !== locale) fallback = true;
  const assetPath = route?.assetPath || url.pathname || "/";
  const html = injectLocaleRuntime(injectLocaleSeo(original, url, locale, assetPath), locale, contentLanguage, fallback);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-language", contentLanguage);
  headers.set("x-fsg-route-locale", locale);
  headers.set("x-fsg-locale-fallback", fallback ? "true" : "false");
  return new Response(html, {status:response.status,statusText:response.statusText,headers});
}

export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname.startsWith("/api/")) {
      const isPagesPreview =
        requestUrl.hostname !== PRODUCTION_HOST &&
        requestUrl.hostname.endsWith("." + PRODUCTION_HOST);
      const upstreamOrigin = isPagesPreview ? STAGING_API_ORIGIN : PRODUCTION_API_ORIGIN;
      const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, upstreamOrigin);
      try {
        const upstreamRequest = new Request(upstreamUrl, request);
        const upstreamResponse = await fetch(upstreamRequest);
        const responseHeaders = new Headers(upstreamResponse.headers);
        responseHeaders.set("x-fsg-api-bridge", (isPagesPreview ? "staging" : "production") + "-advanced-worker");
        responseHeaders.set("cache-control", "no-store");
        return new Response(upstreamResponse.body, {
          status: upstreamResponse.status,
          statusText: upstreamResponse.statusText,
          headers: responseHeaders
        });
      } catch {
        return Response.json(
          { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable." },
          { status: 502, headers: { "Cache-Control": "no-store", "x-fsg-api-bridge": (isPagesPreview ? "staging" : "production") + "-advanced-worker" } }
        );
      }
    }
    try {
      return await servePage(request, env);
    } catch (error) {
      console.error("FLYSMARTGLOBAL locale routing failed:", String(error?.message || error).slice(0,180));
      return Response.json({ok:false,error:"The requested page is temporarily unavailable."},{status:502});
    }
  }
};

export { localeRoute, pageLanguage, injectLocaleRuntime, servePage };
