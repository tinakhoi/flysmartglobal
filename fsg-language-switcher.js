/* Shared 15-locale website language selector and route persistence. */
(function (window, document) {
  "use strict";
  if (window.__FSG_LANGUAGE_SWITCHER__) return;
  window.__FSG_LANGUAGE_SWITCHER__ = true;
  const FALLBACK = "en";
  const STORAGE = "fsg_language";
  const FALLBACK_MESSAGE = "This page is not yet fully translated. The original English content is shown while localization is being completed.";
  let manifest = null;

  function normalize(code) {
    const value = String(code || "").trim().toLowerCase().replace(/_/g, "-");
    if (value === "zh" || value === "zh-hans" || value === "zh-sg") return "zh-cn";
    if (value === "zh-hant" || value === "zh-hk" || value === "zh-mo") return "zh-tw";
    const base = value.split("-")[0];
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    return supported.includes(value) ? value : (supported.includes(base) ? base : FALLBACK);
  }
  function routeLocale() {
    if (window.FSG_ROUTE_LOCALE) return normalize(window.FSG_ROUTE_LOCALE);
    const first = window.location.pathname.split("/").filter(Boolean)[0] || "";
    return normalize(first);
  }
  function explicitRouteLocale() {
    const first = window.location.pathname.split("/").filter(Boolean)[0] || "";
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    return supported.includes(first.toLowerCase()) ? normalize(first) : "";
  }
  function applyInPageLocale(locale, select) {
    const code = normalize(locale);
    const nativeSetter = typeof window.setLanguage === "function" ? window.setLanguage : null;
    if (select) select.value = code;
    // Legacy page dictionaries are optional. Modules such as Destination
    // Discovery subscribe to this event and own their EN/ES/VI translations.
    // Requiring window.setLanguage here silently forced a full navigation on
    // pages that do not load that legacy dictionary, so their active search
    // results never received the locale-change event.
    if (nativeSetter) nativeSetter(code, false);
    window.FSG_ROUTE_LOCALE = code;
    window.FSG_CONTENT_LANGUAGE = code;
    document.documentElement.lang = code;
    document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
    if (window.FSGI18N && typeof window.FSGI18N.apply === "function") window.FSGI18N.apply(document);
    if (!nativeSetter) window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { locale: code } }));
    return true;
  }
  function current() {
    const explicit = explicitRouteLocale();
    if (explicit) return explicit;
    if (window.FSG_ROUTE_LOCALE) return normalize(window.FSG_ROUTE_LOCALE);
    const select = document.getElementById("language");
    if (select && select.value) return normalize(select.value);
    const route = routeLocale();
    if (route !== FALLBACK || /^\/en(?:\/|$)/i.test(window.location.pathname)) return route;
    try { return normalize(window.localStorage.getItem(STORAGE) || route); } catch (_) { return route; }
  }
  function routePath(locale) {
    const url = new URL(window.location.href);
    const parts = url.pathname.split("/").filter(Boolean);
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    if (parts.length && supported.includes(parts[0].toLowerCase())) parts.shift();
    const suffix = parts.length ? "/" + parts.join("/") + "/" : "/";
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
    if (select.dataset.fsgLocaleBound !== "true") {
      select.dataset.fsgLocaleBound = "true";
      select.addEventListener("change", function () {
        if (select.dataset.fsgSkipNavigation === "true") return;
        const locale = normalize(select.value);
        try { window.localStorage.setItem(STORAGE, locale); } catch (_) {}
        // EN/ES/VI have page-level dictionaries and must switch in place on
        // unprefixed pages. Sending these users to /es/ or /vi/ served the
        // English fallback asset and made the whole site appear English-only.
        if (!explicitRouteLocale() && ["en", "es", "vi"].includes(locale)) {
          if (applyInPageLocale(locale, select)) return;
        }
        window.location.assign(routePath(locale));
      });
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
    if ((options && options.navigate === false) || (!explicitRouteLocale() && ["en", "es", "vi"].includes(locale))) {
      select.dataset.fsgSkipNavigation = "true";
      select.value = locale;
      const applied = applyInPageLocale(locale, select);
      delete select.dataset.fsgSkipNavigation;
      if (applied) return true;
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
      if (target.origin !== window.location.origin || target.pathname.startsWith("/api/") || target.pathname.includes(".")) return;
      const selected = current();
      const first = target.pathname.split("/").filter(Boolean)[0] || "";
      const supported = manifest.languages.map(x => x.code);
      if (supported.includes(first.toLowerCase())) return;
      event.preventDefault();
      const parts = target.pathname.split("/").filter(Boolean);
      const suffix = parts.length ? "/" + parts.join("/") + "/" : "/";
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
