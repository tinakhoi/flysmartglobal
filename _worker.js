/**
 * Cloudflare Pages Advanced Mode API and locale router.
 * Locale-prefixed URLs reuse translated static assets when present. If a page
 * is not yet translated, the English asset is served with an explicit fallback
 * marker; no missing translation is silently presented as complete.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_HOSTS = new Set([PRODUCTION_HOST, "flysmartglobalworld.com", "www.flysmartglobalworld.com"]);
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const STAGING_API_ORIGIN = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";
function apiOriginForHost(hostname) {
  return PRODUCTION_HOSTS.has(String(hostname || "").toLowerCase()) ? PRODUCTION_API_ORIGIN : STAGING_API_ORIGIN;
}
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

async function fetchAsset(request, env, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return env.ASSETS.fetch(new Request(url.toString(), request));
}

async function handleGeminiChat(request, apiKey) {
  const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-fsg-gemini-handler":"pages-advanced-worker","x-fsg-pages-worker":"pages-advanced-mode"};
  const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers});
  let input;
  try { input = await request.json(); } catch { return json({ok:false,error:"Invalid request body."},400); }
  const message = String(input?.message || "").trim();
  const languages = {en:"English",es:"Spanish",vi:"Vietnamese"};
  const language = languages[input?.language] || "English";
  if (!message) return json({ok:false,error:"Please enter a message."},400);
  if (message.length > 4000) return json({ok:false,error:"Message is too long."},413);
  const systemPrompt = "You are FLYSMARTGLOBAL AI Travel Assistant. Reply in " + language +
    ". Be friendly, fast, concise and practical. Normally answer in 3-6 short sentences. Answer directly. " +
    "Ask only one follow-up question when essential. Help with flights, hotels, destinations, transport, insurance, tours and eSIM. " +
    "Never invent live prices, availability, schedules or bookings. Users must book directly with travel providers.";
  let lastError = "AI provider request failed.";
  for (const model of ["gemini-3.8-flash","gemini-3.5-flash-lite"]) {
    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method:"POST",
        headers:{"content-type":"application/json","x-goog-api-key":apiKey},
        signal:AbortSignal.timeout(20000),
        body:JSON.stringify({
          systemInstruction:{parts:[{text:systemPrompt}]},
          contents:[{role:"user",parts:[{text:message}]}],
          generationConfig:{maxOutputTokens:1800}
        })
      });
      const raw = await response.text();
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; } catch { lastError = "AI provider returned an invalid response."; continue; }
      const reply = data?.candidates?.[0]?.content?.parts?.map(part=>part.text||"").join("").trim();
      if (response.ok && reply) return json({ok:true,reply,sources:[],aiStatus:"generated",aiModel:model,provider:"Gemini"});
      lastError = data?.error?.message || (response.ok ? "AI provider returned an empty reply." : "AI provider request failed.");
      console.warn("FLYSMARTGLOBAL Gemini chat attempt failed:",model,response.status);
    } catch (error) {
      lastError = String(error?.message || error).slice(0,240);
      console.warn("FLYSMARTGLOBAL Gemini chat request failed:",model,lastError);
    }
  }
  return json({ok:false,error:"AI is temporarily unavailable. " + lastError},502);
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
  let result = String(html).replace(/<link\\b(?=[^>]*\\brel\\s*=\\s*["'](?:canonical|alternate)["'])[^>]*>/gi,"");
  result = result.replace(/<html\\b([^>]*)>/i, (tag, attrs) => {
    const clean = attrs.replace(/\\s(?:lang|dir)\\s*=\\s*(["'])[^"']*\\1/gi,"");
    return '<html' + clean + ' lang="' + locale + '" dir="' + (locale === "ar" ? "rtl" : "ltr") + '">';
  });
  return /<\\/head>/i.test(result) ? result.replace(/<\\/head>/i, links + "</head>") : links + result;
}

async function servePage(request, env) {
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
  const assetPath = route?.assetPath || url.pathname;
  const seoHtml = injectSeo(original, request.url, locale, assetPath);
  const html = injectLocaleRuntime(seoHtml, locale, contentLanguage, fallback);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-language", contentLanguage);
  headers.set("x-fsg-route-locale", locale);
  headers.set("x-fsg-locale-fallback", fallback ? "true" : "false");
  headers.set("x-fsg-pages-worker", "pages-advanced-mode");
  return new Response(html, {status:response.status,statusText:response.statusText,headers});
}

async function handleRequest(request, env) {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname === "/api/runtime-probe" && request.method === "GET") {
      return Response.json({ ok: true, handler: "pages-advanced-worker", route: "runtime-probe" }, {
        headers: { "Cache-Control": "no-store", "X-FSG-PAGES-WORKER": "advanced-mode" }
      });
    }
    // Restore the existing Gemini chat provider directly on the Pages bridge.
    // This keeps chat independent of the API Worker's daily request cap while
    // reusing the already-configured Pages GEMINI_API_KEY; no new paid service.
    // Prefer the Pages Gemini binding when present. If Preview has no Gemini
    // secret, preserve the original API bridge fallback instead of hard-failing
    // every chat request with GEMINI_KEY_NOT_BOUND.
    if (requestUrl.pathname === "/api/chat" && request.method !== "POST") {
      return Response.json({ok:false,error:"Method not allowed.",code:"CHAT_METHOD_NOT_ALLOWED"},{status:405,headers:{"Cache-Control":"no-store","X-FSG-GEMINI-HANDLER":"pages-advanced-worker","X-FSG-PAGES-WORKER":"pages-advanced-mode"}});
    }
    if (requestUrl.pathname === "/api/chat" && env?.GEMINI_API_KEY) {
      try { return await handleGeminiChat(request, env.GEMINI_API_KEY); }
      catch (error) {
        console.error("FLYSMARTGLOBAL Gemini chat bridge failed:",String(error?.message||error).slice(0,180));
        return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store","X-FSG-GEMINI-HANDLER":"pages-advanced-worker"}});
      }
    }
    if (requestUrl.pathname === "/api" || requestUrl.pathname.startsWith("/api/")) {
      // Production hostnames use the production API/D1 authority. Pages preview
      // traffic normally uses shared staging, but Connect registration is routed
      // to its dedicated Worker/D1 so OTP drafts and test accounts are isolated.
      const isProductionHost = PRODUCTION_HOSTS.has(String(requestUrl.hostname || "").toLowerCase());
      const isConnectRegistration = /^\/api\/connect\/registration\/(start|verify)$/.test(requestUrl.pathname);
      const apiOrigin = !isProductionHost && isConnectRegistration
        ? "https://flysmartglobal-connect-preview.tinakhoi0303.workers.dev"
        : apiOriginForHost(requestUrl.hostname);
      const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, apiOrigin);
      try {
        const upstreamRequest = new Request(upstreamUrl, request);
        // The Pages bridge is the trusted same-origin boundary. Normalize the
        // forwarded Origin so the API Worker applies its production allowlist;
        // the browser still talks only to its own Pages hostname.
        // Never forward the incoming Pages Host header to the API Worker.
  // It can cause the fetch to be routed back to Pages and return index.html.
  upstreamRequest.headers.delete("Host");
  upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
        const upstream = await fetch(upstreamRequest, { redirect: "manual" });
        const headers = new Headers(upstream.headers);
        headers.set("Cache-Control", "no-store");
        headers.set("X-FSG-API-BRIDGE", "proxied");
        headers.set("X-FSG-PAGES-WORKER", "pages-advanced-mode");
        const contentType = headers.get("content-type") || "";
        if ((upstream.status >= 300 && upstream.status < 400) || /text\/html/i.test(contentType)) {
          return Response.json(
            { ok: false, error: "The upstream API returned a non-JSON response.", code: "API_UPSTREAM_NON_JSON" },
            { status: upstream.status >= 400 ? upstream.status : 502, headers: { "Cache-Control": "no-store", "X-FSG-API-BRIDGE": "upstream-non-json", "X-FSG-PAGES-WORKER": "pages-advanced-mode" } }
          );
        }
        return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
      } catch {
        return Response.json(
          { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable.", code: "API_BRIDGE_FETCH_FAILED" },
          { status: 502, headers: { "Cache-Control": "no-store", "X-FSG-API-BRIDGE": "fetch-failed", "X-FSG-PAGES-WORKER": "pages-advanced-mode" } }
        );
      }
    }
    try {
      return await servePage(request, env);
    } catch (error) {
      console.error("FLYSMARTGLOBAL locale routing failed:", String(error?.message || error).slice(0,180));
      return Response.json({ok:false,error:"The requested page is temporarily unavailable."},{status:502,headers:{"X-FSG-PAGES-WORKER":"pages-advanced-mode"}});
    }
}

export { localeRoute, pageLanguage, injectLocaleRuntime, injectSeo, servePage, apiOriginForHost };


export default {
  async fetch(request, env) {
    if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return Response.json({ok:false,error:"Static asset binding is unavailable."},{status:503});
    }
    return handleRequest(request, env);
  }
};
