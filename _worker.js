/**
 * Cloudflare Pages advanced-mode API and locale router.
 * Locale-prefixed URLs reuse translated static assets when present. If a page
 * is not yet translated, the English asset is served with an explicit fallback
 * marker; no missing translation is silently presented as complete.
 */
const PRODUCTION_HOST = "flysmartglobal.pages.dev";
const PRODUCTION_API_ORIGIN = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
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

async function fetchAsset(request, env, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return env.ASSETS.fetch(new Request(url.toString(), request));
}

async function fetchPageAsset(request, env, pathname) {
  const response = await fetchAsset(request, env, pathname);
  const accept = request.headers.get("accept") || "";
  const isHtmlNavigation = request.method === "GET" && /text\/html/i.test(accept);
  if (response.status !== 404 || !isHtmlNavigation) return response;

  // A top-level 404.html disables Pages' implicit SPA index.html fallback.
  // Re-create that fallback explicitly for browser page navigation only,
  // leaving /api/* and missing non-HTML assets available to the Worker router.
  const indexResponse = await fetchAsset(request, env, "/index.html");
  if (!indexResponse.ok) return response;
  const headers = new Headers(indexResponse.headers);
  headers.set("x-fsg-spa-fallback", "true");
  return new Response(indexResponse.body, {
    status: indexResponse.status,
    statusText: indexResponse.statusText,
    headers
  });
}

async function handleGeminiChat(request, apiKey) {
  const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
  const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers});
  let input;
  try { input = await request.json(); }
  catch { return json({ok:false,error:"Invalid request body."},400); }

  const message = String(input?.message || "").trim();
  const languages = {en:"English",es:"Spanish",vi:"Vietnamese"};
  const language = languages[input?.language] || "English";
  if (!message) return json({ok:false,error:"Please enter a message."},400);
  if (message.length > 4000) return json({ok:false,error:"Message is too long."},400);

  const systemPrompt = `
You are FLYSMARTGLOBAL AI Travel Assistant.
Reply in ${language}.
Be friendly, fast, concise and practical.
Normally answer in 3-6 short sentences.
Answer directly.
Ask only one follow-up question when essential.
Help with flights, hotels, destinations, transport,
insurance, tours and eSIM.
Never invent live prices, availability or bookings.
Users must book directly with travel providers.
`;

  const models = ["gemini-3.8-flash","gemini-3.5-flash-lite"];
  let lastError = null;
  for (const model of models) {
    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        {
          method:"POST",
          headers:{"content-type":"application/json","x-goog-api-key":apiKey},
          signal:AbortSignal.timeout(20000),
          body:JSON.stringify({
            systemInstruction:{parts:[{text:systemPrompt}]},
            contents:[{role:"user",parts:[{text:message}]}],
            generationConfig:{temperature:0.5,maxOutputTokens:1800}
          })
        }
      );

      const raw = await response.text();
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; }
      catch {
        console.error("Gemini returned non-JSON:",model,response.status);
        lastError = 502;
        continue;
      }
      if (!data || typeof data !== "object") {
        console.error("Gemini returned an empty body:",model,response.status);
        lastError = 502;
        continue;
      }
      if (!response.ok) {
        console.error("Gemini API error:",model,response.status,data.error?.message);
        lastError = response.status;
        if ([429,500,502,503,504].includes(response.status)) continue;
        return json({ok:false,error:"AI provider request failed."},502);
      }

      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part=>part.text||"").join("").trim();
      if (reply) return json({ok:true,reply,sources:[],aiStatus:"generated",aiModel:model,provider:"Gemini"});
      console.error("Gemini returned an empty reply:",model);
      lastError = 502;
    } catch (error) {
      console.error("Gemini request error:",model,error);
      lastError = 500;
    }
  }

  return json({
    ok:false,
    error:lastError===503||lastError===429
      ?"AI is temporarily busy. Please try again shortly."
      :"AI provider request failed. Please try again."
  },502);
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
      response = await fetchPageAsset(request, env, route.assetPath);
    } else {
      response = await fetchPageAsset(request, env, url.pathname);
      if (response.status === 404) {
        response = await fetchPageAsset(request, env, route.assetPath);
        fallback = response.status !== 404;
      }
    }
  } else {
    response = await fetchPageAsset(request, env, url.pathname);
  }

  if (response.headers.get("x-fsg-spa-fallback") === "true") fallback = true;
  if (response.headers.has("x-fsg-spa-fallback")) {
    const cleanHeaders = new Headers(response.headers);
    cleanHeaders.delete("x-fsg-spa-fallback");
    response = new Response(response.body, { status: response.status, statusText: response.statusText, headers: cleanHeaders });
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

export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    // Restore the existing Gemini chat provider directly on the Pages bridge.
    // This keeps chat independent of the API Worker's daily request cap while
    // reusing the already-configured Pages GEMINI_API_KEY; no new paid service.
    if (requestUrl.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return Response.json({ok:false,error:"Method not allowed."},{status:405,headers:{"Cache-Control":"no-store"}});
      }
      if (!env?.GEMINI_API_KEY) {
        return Response.json({ok:false,error:"Gemini is not configured for this Pages deployment."},{status:503,headers:{"Cache-Control":"no-store"}});
      }
      try { return await handleGeminiChat(request, env.GEMINI_API_KEY); }
      catch (error) {
        console.error("FLYSMARTGLOBAL Gemini chat bridge failed:",String(error?.message||error).slice(0,180));
        return Response.json({ok:false,error:"AI is temporarily unavailable. Please try again."},{status:502,headers:{"Cache-Control":"no-store"}});
      }
    }
    if (requestUrl.pathname.startsWith("/api/")) {
      // All Pages deployments (production and immutable preview URLs) use the
      // same production API/D1 authority. Preview hostnames are not a reliable
      // signal that a matching staging Worker exists; routing them to a missing
      // staging deployment caused HTML fallbacks instead of API JSON.
      const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, PRODUCTION_API_ORIGIN);
      try {
        const upstreamRequest = new Request(upstreamUrl, request);
        // The Pages bridge is the trusted same-origin boundary. Normalize the
        // forwarded Origin so the API Worker applies its production allowlist;
        // the browser still talks only to its own Pages hostname.
        // Never forward the incoming Pages Host header to the API Worker.
  // It can cause the fetch to be routed back to Pages and return index.html.
  upstreamRequest.headers.delete("Host");
  upstreamRequest.headers.set("Origin", "https://" + PRODUCTION_HOST);
        return await fetch(upstreamRequest);
      } catch {
        return Response.json(
          { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable." },
          { status: 502, headers: { "Cache-Control": "no-store" } }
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
