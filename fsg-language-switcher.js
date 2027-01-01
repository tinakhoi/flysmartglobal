/* Shared 15-locale website language selector and route persistence. */
(function (window, document) {
  "use strict";
  if (window.__FSG_LANGUAGE_SWITCHER__) return;
  window.__FSG_LANGUAGE_SWITCHER__ = true;
  const FALLBACK = "en";
  const STORAGE = "fsg_language";
  const FALLBACK_MESSAGE = "This page is not yet fully translated. The original English content is shown while localization is being completed.";
  const STATIC_ASSET_PATH = /\.(?:css|js|mjs|cjs|map|json|xml|txt|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|pdf|zip|webmanifest)$/i;
  let manifest = null;

  function normalize(code) {
    const value = String(code || "").trim().toLowerCase().replace(/_/g, "-");
    if (value === "zh" || value === "zh-hans" || value === "zh-sg") return "zh-cn";
    if (value === "zh-hant" || value === "zh-hk" || value === "zh-mo") return "zh-tw";
    const base = value.split("-")[0];
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    return supported.includes(value) ? value : (supported.includes(base) ? base : FALLBACK);
  }
  function explicitRouteLocale() {
    const first = window.location.pathname.split("/").filter(Boolean)[0] || "";
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    return supported.includes(first.toLowerCase()) ? normalize(first) : null;
  }
  function current() {
    // A deliberate EN/ES/VI selection on the current page must override its
    // original locale prefix; otherwise the selector snaps back to that prefix.
    const manual = window.__FSG_MANUAL_LANGUAGE_OVERRIDE;
    if (manual && ["en", "es", "vi"].includes(normalize(manual))) return normalize(manual);
    // Without a manual in-page selection, an explicit locale URL wins.
    const explicit = explicitRouteLocale();
    if (explicit) return explicit;
    // On an unprefixed page, the saved user choice outranks the selector's
    // static HTML default and the middleware's default EN bootstrap value.
    try {
      const saved = window.localStorage.getItem(STORAGE);
      if (saved) return normalize(saved);
    } catch (_) {}
    const select = document.getElementById("language");
    if (select && select.value) return normalize(select.value);
    return normalize(window.FSG_ROUTE_LOCALE || FALLBACK);
  }
  function routeSuffix(parts, hadTrailingSlash) {
    if (!parts.length) return "/";
    const path = "/" + parts.join("/");
    // Document filenames are exact. Directory URLs retain the caller's
    // trailing-slash choice instead of being silently rewritten.
    if (/\.(?:html?|php|aspx?)$/i.test(parts[parts.length - 1])) return path;
    return hadTrailingSlash ? path + "/" : path;
  }

  function routePath(locale) {
    const url = new URL(window.location.href);
    const parts = url.pathname.split("/").filter(Boolean);
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    if (parts.length && supported.includes(parts[0].toLowerCase())) parts.shift();
    const suffix = routeSuffix(parts, url.pathname.endsWith("/"));
    url.pathname = "/" + locale + suffix;
    return url.pathname + url.search + url.hash;
  }
  function addStyles() {
    if (document.getElementById("fsg-language-switcher-style")) return;
    const style = document.createElement("style");
    style.id = "fsg-language-switcher-style";
    style.textContent = ".fsg-language-control{display:inline-flex;align-items:center;gap:7px;z-index:20}.fsg-language-control select{max-width:190px;min-width:120px;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#17243a;font:inherit}.fsg-language-fallback{margin:8px auto;padding:9px 14px;max-width:1160px;border:1px solid #e2e8f0;border-radius:9px;background:#f8fafc;color:#475569;font-size:13px;line-height:1.5}.fsg-language-fallback[dir=rtl]{text-align:right}";
    document.head.appendChild(style);
  }
  function nativeLanguageLabel(locale) { return ({ en: "Language", es: "Idioma", vi: "Ngôn ngữ" })[normalize(locale)] || "Language"; }

  function ensureSelector() {
    if (!manifest) return;
    addStyles();
    let select = document.getElementById("language");
    if (!select) {
      const wrap = document.createElement("label");
      wrap.className = "fsg-language-control";
      wrap.setAttribute("aria-label", "Language");
      select = document.createElement("select");
      select.id = "language";
      select.setAttribute("aria-label", "Language");
      wrap.appendChild(select);
      const nav = document.querySelector("header nav, nav");
      if (nav) nav.appendChild(wrap);
      else {
        wrap.style.position = "fixed";
        wrap.style.top = "10px";
        wrap.style.right = "10px";
        document.body.appendChild(wrap);
      }
    }
    const previous = normalize(select.value || FALLBACK);
    const selected = current();
    select.replaceChildren();
    manifest.languages.forEach(language => {
      const option = document.createElement("option");
      option.value = language.code;
      option.textContent = language.nativeName;
      option.lang = language.code;
      select.appendChild(option);
    });
    select.value = selected;
    select.setAttribute("aria-label", nativeLanguageLabel(selected));
    select.setAttribute("data-fsg-manual-locales","en,es,vi");
    const control=select.closest?.(".fsg-language-control");if(control){control.setAttribute("aria-label",nativeLanguageLabel(selected));control.setAttribute("data-fsg-manual-locales","en,es,vi");}
    if (previous !== selected) window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { language: selected } }));
    if (select.dataset.fsgLocaleBound !== "true") {
      select.dataset.fsgLocaleBound = "true";
      select.addEventListener("change", function (event) {
        if (select.dataset.fsgSkipNavigation === "true" || (event && event.fsgLocaleSync)) return;
        const locale = normalize(select.value);
        select.setAttribute("aria-label", nativeLanguageLabel(locale));
        select.setAttribute("data-fsg-manual-locales","en,es,vi");
        const control=select.closest?.(".fsg-language-control");if(control){control.setAttribute("aria-label",nativeLanguageLabel(locale));control.setAttribute("data-fsg-manual-locales","en,es,vi");}
        try { window.localStorage.setItem(STORAGE, locale); } catch (_) {}
        // Keep the existing native EN/ES/VI homepage dictionaries active.
        if (["en", "es", "vi"].includes(locale) && typeof window.setLanguage === "function") {
          window.__FSG_MANUAL_LANGUAGE_OVERRIDE = locale;
          window.FSG_ROUTE_LOCALE = locale;
          document.documentElement.lang = locale;
          document.documentElement.dir = "ltr";
          if (window.FSGI18N && typeof window.FSGI18N.apply === "function") window.FSGI18N.apply(document);
          window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { language: locale } }));
          return;
        }
        if (event && typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
        window.location.assign(routePath(locale));
      }, true);
    }
    const fallback = window.FSG_LOCALE_FALLBACK === true;
    const contentLanguage = normalize(window.FSG_CONTENT_LANGUAGE || document.documentElement.lang || "en");
    document.documentElement.lang = contentLanguage;
    document.documentElement.dir = (selected === "ar" && !fallback) ? "rtl" : "ltr";
    if (fallback && selected !== "en" && !document.getElementById("fsg-language-fallback")) {
      const note = document.createElement("div");
      note.id = "fsg-language-fallback";
      note.className = "fsg-language-fallback";
      note.textContent = (commonFor(selected) || {}).translationPending || FALLBACK_MESSAGE;
      const header = document.querySelector("header");
      if (header && header.parentNode) header.parentNode.insertBefore(note, header.nextSibling);
      else document.body.insertBefore(note, document.body.firstChild);
    }
    if (window.FSGI18N && typeof window.FSGI18N.apply === "function") window.FSGI18N.apply(document);
  }
  function commonFor(code) {
    return window.FSG_COMMON_TRANSLATIONS && (window.FSG_COMMON_TRANSLATIONS[code] || window.FSG_COMMON_TRANSLATIONS.en);
  }
  function setLanguage(value, options) {
    if (!manifest) return false;
    const locale = normalize(value);
    const select = document.getElementById("language");
    if (!select) return false;
    try { window.localStorage.setItem(STORAGE, locale); } catch (_) {}
    if (options && options.navigate === false) {
      window.FSG_ROUTE_LOCALE = locale;
      select.dataset.fsgSkipNavigation = "true";
      select.value = locale;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      delete select.dataset.fsgSkipNavigation;
      if (window.FSGI18N && typeof window.FSGI18N.apply === "function") window.FSGI18N.apply(document);
      window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { language: locale } }));
      return true;
    }
    window.location.assign(routePath(locale));
    return true;
  }

  function maintainLocaleLinks() {
    document.addEventListener("click", function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.dataset.fsgLocaleSkip === "true") return;
      let target;
      try { target = new URL(link.href, window.location.href); } catch (_) { return; }
      if (target.origin !== window.location.origin || target.pathname.startsWith("/api/") || STATIC_ASSET_PATH.test(target.pathname)) return;
      const selected = current();
      const first = target.pathname.split("/").filter(Boolean)[0] || "";
      const supported = manifest.languages.map(x => x.code);
      if (supported.includes(first.toLowerCase())) return;
      event.preventDefault();
      const parts = target.pathname.split("/").filter(Boolean);
      const suffix = routeSuffix(parts, target.pathname.endsWith("/"));
      target.pathname = "/" + selected + suffix;
      window.location.assign(target.href);
    }, true);
  }
  function boot(data) {
    manifest = data;
    window.FSG_LOCALES = Object.freeze(data.languages.map(x => Object.freeze(x)));
    window.FSG_LOCALE_MANIFEST = data;
    window.FSGSetLanguage = setLanguage;
    window.FSG_COMMON_TRANSLATIONS = window.FSG_COMMON_TRANSLATIONS || {};
    if (window.FSGI18N && typeof window.FSGI18N.register === "function") {
      window.FSGI18N.register("common", window.FSG_COMMON_TRANSLATIONS);
    }
    ensureSelector();
    maintainLocaleLinks();
    if (window.FSGI18N && typeof window.FSGI18N.subscribe === "function") window.FSGI18N.subscribe(ensureSelector);
  }
  fetch("/locales/manifest.json", { credentials: "same-origin", cache: "force-cache" })
    .then(response => { if (!response.ok) throw new Error("Locale manifest unavailable"); return response.json(); })
    .then(data => fetch("/locales/common.json", { credentials: "same-origin", cache: "force-cache" }).then(response => response.ok ? response.json() : {}).then(common => { window.FSG_COMMON_TRANSLATIONS = common; boot(data); }))
    .catch(error => { if (window.console && console.warn) console.warn("[FSG] Locale registry could not load", error); });
})(window, document);
