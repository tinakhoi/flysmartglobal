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
    ["/fsg-language-switcher.js", "fsg-language-switcher.js"]
  ].filter(([src]) => !html.includes('src="' + src) && !html.includes("src='" + src))
   .map(([src]) => '<script src="' + src + '" defer></script>').join("");
  const runtime = bootstrap + scripts;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, runtime + "</head>") : runtime + html;
}

async function nextAsset(context, pathname) {
  const url = new URL(context.request.url);
  url.pathname = pathname;
  return context.next(new Request(url.toString(), context.request));
}

async function nextPageAsset(context, pathname) {
  const response = await nextAsset(context, pathname);
  const accept = context.request.headers.get("accept") || "";
  if (response.status !== 404 || context.request.method !== "GET" || !/text\/html/i.test(accept)) {
    return response;
  }
  const indexResponse = await nextAsset(context, "/index.html");
  if (!indexResponse.ok) return response;
  const headers = new Headers(indexResponse.headers);
  headers.set("x-fsg-spa-fallback", "true");
  return new Response(indexResponse.body, {
    status: indexResponse.status,
    statusText: indexResponse.statusText,
    headers
  });
}


async function servePage(context) {
  const request = context.request;
  const url = new URL(request.url);
  const route = localeRoute(url.pathname);
  const locale = route?.locale || "en";
  let response;
  let fallback = false;

  if (route) {
    if (locale === "en") {
      response = await nextPageAsset(context, route.assetPath);
    } else {
      response = await nextAsset(context, url.pathname);
      if (response.status === 404) {
        response = await nextPageAsset(context, route.assetPath);
        fallback = response.status !== 404;
      }
    }
  } else {
    response = await nextPageAsset(context, url.pathname);
  }

  if (response.headers.has("x-fsg-spa-fallback")) {
    const headers = new Headers(response.headers);
    headers.delete("x-fsg-spa-fallback");
    response = new Response(response.body, {status:response.status,statusText:response.statusText,headers});
  }
  const type = response.headers.get("content-type") || "";
  if (!/text\/html/i.test(type) || !response.ok) return response;
  const original = await response.text();
  const contentLanguage = pageLanguage(original);
  if (route && contentLanguage !== locale) fallback = true;
  const html = injectLocaleRuntime(original, locale, contentLanguage, fallback);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-language", contentLanguage);
  headers.set("x-fsg-route-locale", locale);
  headers.set("x-fsg-locale-fallback", fallback ? "true" : "false");
  return new Response(html, {status:response.status,statusText:response.statusText,headers});
}


export async function onRequest(context) {
  const request = context.request;
  const pathname = new URL(request.url).pathname;
  if (pathname === "/api" || pathname.startsWith("/api/")) return context.next();
  const accept = request.headers.get("accept") || "";
  if (request.method !== "GET" || !/text\\/html/i.test(accept)) return context.next();
  try {
    return await servePage(context);
  } catch (error) {
    console.error("FLYSMARTGLOBAL locale routing failed:",String(error?.message||error).slice(0,180));
    return new Response("The requested page is temporarily unavailable.",{status:502});
  }
}
