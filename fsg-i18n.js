/* FLYSMARTGLOBAL shared localization runtime.
 * New modules should register complete 15-locale dictionaries here and listen
 * through subscribe(). Existing modules remain compatible with the site event.
 */
(function (window, document) {
  "use strict";
  if (window.FSGI18N) return;

  const SUPPORTED_LANGUAGES = Object.freeze(["en", "vi", "de", "fr", "es", "zh-cn", "zh-tw", "ja", "ko", "it", "pt", "ru", "ar", "th", "id"]);
  const dictionaries = new Map();
  const listeners = new Set();

  function normalizeLanguage(value) {
    const code = String(value || "").trim().toLowerCase().replace(/_/g, "-");
    if (code === "zh" || code === "zh-hans" || code === "zh-sg") return "zh-cn";
    if (code === "zh-hant" || code === "zh-hk" || code === "zh-mo") return "zh-tw";
    if (SUPPORTED_LANGUAGES.includes(code)) return code;
    const base = code.split("-")[0];
    return SUPPORTED_LANGUAGES.includes(base) ? base : "en";
  }

  function language() {
    const first = window.location.pathname.split("/").filter(Boolean)[0] || "";
    if (SUPPORTED_LANGUAGES.includes(first.toLowerCase())) return normalizeLanguage(first);
    const select = document.getElementById("language");
    const selected = select && select.value;
    if (selected) return normalizeLanguage(selected);
    try { return normalizeLanguage(window.localStorage.getItem("fsg_language") || window.FSG_ROUTE_LOCALE || "en"); }
    catch (_) { return normalizeLanguage(window.FSG_ROUTE_LOCALE || "en"); }
  }

  function direction(value) { return normalizeLanguage(value) === "ar" ? "rtl" : "ltr"; }

  function interpolate(value, variables) {
    return String(value).replace(/\{\{\s*([\w.-]+)\s*\}\}/g, function (_, key) {
      return Object.prototype.hasOwnProperty.call(variables || {}, key)
        ? String(variables[key])
        : "";
    });
  }

  function register(namespace, translations) {
    if (!namespace || !translations || typeof translations !== "object") {
      throw new TypeError("FSGI18N.register requires a namespace and translation object.");
    }
    const english = translations.en || {};
    const missing = [];
    SUPPORTED_LANGUAGES.forEach(function (lang) {
      if (!translations[lang]) return;
      const dictionary = translations[lang];
      Object.keys(english).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(dictionary, key)) missing.push(lang + "." + key);
      });
    });
    dictionaries.set(namespace, translations);
    if (missing.length && window.console && console.warn) {
      console.warn("[FSGI18N] Missing translations in " + namespace + ": " + missing.join(", "));
    }
    return { namespace: namespace, missing: missing };
  }

  function t(namespace, key, variables, requestedLanguage) {
    const translations = dictionaries.get(namespace);
    if (!translations) return key;
    const lang = requestedLanguage ? normalizeLanguage(requestedLanguage) : language();
    const value = (translations[lang] && translations[lang][key]) ??
      (translations.en && translations.en[key]) ?? key;
    return interpolate(value, variables);
  }

  function apply(root) {
    const scope = root || document;
    const lang = language();
    const nodes = [];
    if (scope.nodeType === 1 && scope.matches("[data-fsg-i18n], [data-fsg-i18n-placeholder], [data-fsg-i18n-title], [data-fsg-i18n-aria-label]")) nodes.push(scope);
    if (scope.querySelectorAll) {
      scope.querySelectorAll("[data-fsg-i18n], [data-fsg-i18n-placeholder], [data-fsg-i18n-title], [data-fsg-i18n-aria-label]").forEach(function (node) { nodes.push(node); });
    }
    nodes.forEach(function (node) {
      const namespace = node.getAttribute("data-fsg-i18n-namespace") || "common";
      const textKey = node.getAttribute("data-fsg-i18n");
      if (textKey) node.textContent = t(namespace, textKey, {}, lang);
      [["placeholder", "data-fsg-i18n-placeholder"], ["title", "data-fsg-i18n-title"], ["aria-label", "data-fsg-i18n-aria-label"]].forEach(function (pair) {
        const key = node.getAttribute(pair[1]);
        if (key) node.setAttribute(pair[0], t(namespace, key, {}, lang));
      });
    });
  }

  function notify() {
    apply(document);
    listeners.forEach(function (listener) {
      try { listener(language()); }
      catch (error) { if (window.console && console.error) console.error("[FSGI18N] Listener failed", error); }
    });
  }

  function subscribe(listener) {
    if (typeof listener !== "function") throw new TypeError("FSGI18N.subscribe requires a function.");
    listeners.add(listener);
    listener(language());
    return function () { listeners.delete(listener); };
  }

  const api = Object.freeze({
    supportedLanguages: SUPPORTED_LANGUAGES,
    language: language,
    direction: direction,
    normalizeLanguage: normalizeLanguage,
    register: register,
    t: t,
    apply: apply,
    subscribe: subscribe
  });
  window.FSGI18N = api;

  const select = document.getElementById("language");
  if (select) select.addEventListener("change", notify);
  window.addEventListener("fsg:language-changed", notify);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", notify, { once: true });
  else notify();
})(window, document);
