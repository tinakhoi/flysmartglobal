/* Shared 15-locale website language selector and route persistence. */
(function (window, document) {
  "use strict";
  if (window.__FSG_LANGUAGE_SWITCHER__) return;
  window.__FSG_LANGUAGE_SWITCHER__ = true;
  const FALLBACK = "en";
  const PRIMARY = new Set(["en", "es", "vi"]);
  const STORAGE = "fsg_language";
  const FORM_STATE_STORAGE = "fsg_locale_form_state_v1";
  const FORM_STATE_TTL_MS = 5 * 60 * 1000;
  const FALLBACK_MESSAGE = "This page is not yet fully translated. The original English content is shown while localization is being completed.";
  let manifest = null;
  let lastNativeLocaleApplied = null;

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
  function routeLocale() {
    return explicitRouteLocale() || normalize(window.FSG_ROUTE_LOCALE || FALLBACK);
  }
  function current() {
    // A locale prefix in the URL is authoritative. On the unprefixed homepage,
    // however, the saved/user-selected language must win over the middleware's
    // default FSG_ROUTE_LOCALE="en" bootstrap value.
    const explicit = explicitRouteLocale();
    if (explicit) return explicit;
    const select = document.getElementById("language");
    if (select && select.value) return normalize(select.value);
    try { return normalize(window.localStorage.getItem(STORAGE) || window.FSG_ROUTE_LOCALE || FALLBACK); }
    catch (_) { return normalize(window.FSG_ROUTE_LOCALE || FALLBACK); }
  }
  function routeIdentity(pathname) {
    const parts = String(pathname || "/").split("/").filter(Boolean);
    const supported = manifest ? manifest.languages.map(x => x.code) : ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
    if (parts.length && supported.includes(parts[0].toLowerCase())) parts.shift();
    return "/" + parts.join("/") + (parts.length ? "/" : "");
  }
  function captureFormState() {
    try {
      const fields = Array.from(document.querySelectorAll("input,select,textarea"));
      const entries = fields.map((field, index) => {
        const type = String(field.type || field.tagName).toLowerCase();
        if (field.disabled || field.hasAttribute("data-fsg-no-locale-persist") ||
            ["password","file","hidden","submit","button","reset","image"].includes(type)) return null;
        const identity = {
          id: field.id || "",
          name: field.name || "",
          type,
          occurrence: fields.slice(0,index).filter(item =>
            (field.id ? item.id === field.id : item.name === field.name) &&
            String(item.type || item.tagName).toLowerCase() === type
          ).length
        };
        if (!identity.id && !identity.name) return null;
        if (field instanceof HTMLInputElement && (type === "checkbox" || type === "radio")) {
          return { ...identity, checked: field.checked, value: field.value };
        }
        if (field instanceof HTMLSelectElement && field.multiple) {
          return { ...identity, values: Array.from(field.selectedOptions).map(option => option.value) };
        }
        return { ...identity, value: field.value };
      }).filter(Boolean).slice(0,100);
      if (!entries.length) return;
      const state = { route: routeIdentity(window.location.pathname), savedAt: Date.now(), entries };
      sessionStorage.setItem(FORM_STATE_STORAGE, JSON.stringify(state));
    } catch (_) {
      // Private browsing or storage restrictions must never block language navigation.
    }
  }
  function restoreFormState() {
    try {
      const raw = sessionStorage.getItem(FORM_STATE_STORAGE);
      if (!raw) return;
      sessionStorage.removeItem(FORM_STATE_STORAGE);
      const state = JSON.parse(raw);
      if (!state || Date.now() - Number(state.savedAt || 0) > FORM_STATE_TTL_MS ||
          state.route !== routeIdentity(window.location.pathname) || !Array.isArray(state.entries)) return;
      const fields = Array.from(document.querySelectorAll("input,select,textarea"));
      for (const entry of state.entries) {
        const matches = fields.filter(field =>
          (entry.id ? field.id === entry.id : field.name === entry.name) &&
          String(field.type || field.tagName).toLowerCase() === entry.type
        );
        const field = matches[Number(entry.occurrence) || 0];
        if (!field || field.disabled) continue;
        if (field instanceof HTMLInputElement && (entry.type === "checkbox" || entry.type === "radio")) {
          field.checked = Boolean(entry.checked);
        } else if (field instanceof HTMLSelectElement && field.multiple) {
          const selected = new Set(Array.isArray(entry.values) ? entry.values : []);
          Array.from(field.options).forEach(option => { option.selected = selected.has(option.value); });
        } else if (typeof entry.value === "string") {
          field.value = entry.value;
        }
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } catch (_) {
      try { sessionStorage.removeItem(FORM_STATE_STORAGE); } catch (_) {}
    }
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
  function applyInPageLocale(locale, select) {
    const code = normalize(locale);
    if (select) select.value = code;
    // When a legacy page dictionary exists, its own handler owns the change.
    // On pages without that handler, notify shared widgets and the DOM localizer
    // directly so EN/ES/VI do not silently remain in English.
    window.FSG_ROUTE_LOCALE = code;
    window.FSG_CONTENT_LANGUAGE = code;
    document.documentElement.lang = code;
    document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
    if (window.FSGI18N && typeof window.FSGI18N.apply === "function") window.FSGI18N.apply(document);
    window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { locale: code } }));
    return true;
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
      // Handle a real user selection before the legacy homepage listener.
      // The legacy EN/ES/VI handler also refreshes widgets on change; allowing it
      // to run here causes duplicate work while this handler navigates to the locale route.
      select.addEventListener("change", function (event) {
        if (select.dataset.fsgSkipNavigation === "true") return;
        const locale = normalize(select.value);
        try { window.localStorage.setItem(STORAGE, locale); } catch (_) {}
        // Preserve the established native dictionary handler only on pages
        // that actually expose it (currently the homepage). On other pages,
        // route to the existing localized asset instead of silently doing nothing.
        if (PRIMARY.has(locale) && typeof window.setLanguage === "function") {
          // The default homepage has no locale URL prefix. Keep the middleware
          // bootstrap, native dictionaries and every shared module in sync.
          if (!explicitRouteLocale()) {
            window.FSG_ROUTE_LOCALE = locale;
            document.documentElement.lang = locale;
            document.documentElement.dir = "ltr";
            lastNativeLocaleApplied = locale;
            return;
          }
        }
        if (!explicitRouteLocale() && PRIMARY.has(locale) && applyInPageLocale(locale, select)) return;
        lastNativeLocaleApplied = null;
        event.stopImmediatePropagation();
        captureFormState();
        window.location.assign(routePath(locale));
      }, true);
    }
    // Restore the route-selected language after deferred initialization.
    // Legacy EN/ES/VI modules run before this switcher and need a change event
    // to render their existing dictionaries on the first page load.
    const legacyNotified = PRIMARY.has(selected) && typeof window.setLanguage === "function";
    if (legacyNotified) {
      // FSGI18N.subscribe invokes its listener immediately. Mark the locale
      // before calling the legacy handler so its language event cannot re-enter
      // this initialization path recursively.
      if (lastNativeLocaleApplied !== selected) {
        lastNativeLocaleApplied = selected;
        window.setLanguage(selected, false);
      }
    } else {
      lastNativeLocaleApplied = null;
      select.dataset.fsgSkipNavigation = "true";
      const syncEvent = new Event("change", { bubbles: true });
      syncEvent.fsgLocaleSync = true;
      select.dispatchEvent(syncEvent);
      delete select.dataset.fsgSkipNavigation;
      window.dispatchEvent(new CustomEvent("fsg:language-changed", { detail: { language: selected } }));
    }
    const fallback = window.FSG_LOCALE_FALLBACK === true;
    const contentLanguage = normalize(window.FSG_CONTENT_LANGUAGE || document.documentElement.lang || "en");
    document.documentElement.lang = contentLanguage;
    document.documentElement.dir = selected === "ar" ? "rtl" : "ltr";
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
      return true;
    }
    captureFormState();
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
    restoreFormState();
    ensureSelector();
    maintainLocaleLinks();
    if (window.FSGI18N && typeof window.FSGI18N.subscribe === "function") window.FSGI18N.subscribe(ensureSelector);
  }
  fetch("/locales/manifest.json", { credentials: "same-origin", cache: "force-cache" })
    .then(response => { if (!response.ok) throw new Error("Locale manifest unavailable"); return response.json(); })
    .then(data => fetch("/locales/common.json", { credentials: "same-origin", cache: "force-cache" }).then(response => response.ok ? response.json() : {}).then(common => { window.FSG_COMMON_TRANSLATIONS = common; boot(data); }))
    .catch(error => { if (window.console && console.warn) console.warn("[FSG] Locale registry could not load", error); });
})(window, document);
