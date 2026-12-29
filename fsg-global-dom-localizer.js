/* FLYSMARTGLOBAL global DOM localization runtime.
 * EN/ES/VI keep their established native dictionaries. The other 12 locales
 * use the shared translation API for static and dynamically rendered UI text.
 * Original strings are retained per text node so markup and values stay intact.
 */
(function (window, document) {
  "use strict";
  if (window.FSGGlobalLocalizer) return;

  const SUPPORTED = Object.freeze(["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]);
  const PRIMARY = new Set(["en","es","vi"]);
  const SOURCE_LANGUAGE = normalizeSourceLanguage();
  const originalText = new WeakMap();
  const originalAttributes = new WeakMap();
  const translatedText = new WeakMap();
  // Track the exact value written by this runtime so characterData observation
  // can distinguish our own translations from later framework/widget updates.
  const lastAppliedText = new WeakMap();
  const lastAppliedAttributes = new WeakMap();
  const cache = new Map();
  const CACHE_KEY = "fsg_locale_translation_cache_v1";
  try {
    const stored = JSON.parse(window.localStorage.getItem(CACHE_KEY) || "{}");
    Object.entries(stored).slice(-1000).forEach(([key, value]) => {
      if (typeof value === "string") cache.set(key, value);
    });
  } catch (_) {}
  function persistCache() {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(Array.from(cache.entries()).slice(-1000))));
    } catch (_) {}
  }
  let generation = 0;
  let observer = null;
  let running = false;
  let pendingRoot = null;

  function normalizeSourceLanguage() {
    const raw = String(window.FSG_CONTENT_LANGUAGE || document.documentElement.lang || "en").trim().toLowerCase().replace(/_/g, "-");
    if (SUPPORTED.includes(raw)) return raw;
    const base = raw.split("-")[0];
    return SUPPORTED.includes(base) ? base : "en";
  }

  function normalize(value) {
    const raw = String(value || "").trim().toLowerCase().replace(/_/g, "-");
    if (raw === "zh" || raw === "zh-hans" || raw === "zh-sg") return "zh-cn";
    if (raw === "zh-hant" || raw === "zh-hk" || raw === "zh-mo") return "zh-tw";
    if (SUPPORTED.includes(raw)) return raw;
    const base = raw.split("-")[0];
    return SUPPORTED.includes(base) ? base : "en";
  }

  function language() {
    const first = window.location.pathname.split("/").filter(Boolean)[0] || "";
    if (SUPPORTED.includes(first.toLowerCase())) return normalize(first);
    return normalize(document.getElementById("language")?.value ||
      window.FSGI18N?.language?.() ||
      window.localStorage.getItem("fsg_language") ||
      window.FSG_ROUTE_LOCALE || "en");
  }

  function shouldSkipElement(element) {
    if (!element || element.nodeType !== 1) return true;
    return !!element.closest("[data-fsg-no-translate], [data-fsg-i18n], [data-fsg-translation-status], script, style, noscript, code, pre, kbd, samp, svg, math, [contenteditable='true'], [aria-hidden='true'], #language");
  }

  function shouldSkipText(element) {
    return shouldSkipElement(element) || ["SCRIPT","STYLE","NOSCRIPT","CODE","PRE","KBD","SAMP","SVG","MATH","TEXTAREA","INPUT"].includes(element.tagName);
  }

  function isVisible(element) {
    for (let current = element; current && current !== document.documentElement; current = current.parentElement) {
      if (current.hidden || current.getAttribute("aria-hidden") === "true") return false;
      const style = window.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden" || style.contentVisibility === "hidden") return false;
    }
    return true;
  }

  function rememberText(node) {
    if (!originalText.has(node)) originalText.set(node, node.nodeValue || "");
    return originalText.get(node);
  }

  function rememberAttribute(element, name) {
    let values = originalAttributes.get(element);
    if (!values) { values = Object.create(null); originalAttributes.set(element, values); }
    if (!Object.prototype.hasOwnProperty.call(values, name)) values[name] = element.getAttribute(name);
    return values[name] || "";
  }

  function collect(root) {
    const scope = root || document.body || document.documentElement;
    const items = [];
    if (!scope) return items;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || shouldSkipText(parent) || !isVisible(parent)) continue;
      const source = rememberText(node);
      if (!source.trim() || source.trim().length < 2 || /^([\d\s.,:/%+-]+)$/.test(source) || /^[A-Z0-9][A-Z0-9&+._/-]{1,24}$/.test(source.trim()) || /^(https?:\/\/|www\.)/i.test(source.trim()) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(source.trim())) continue;
      items.push({ type: "text", node, source });
    }
    const attributeNames = ["placeholder","title","aria-label","aria-description","aria-placeholder","alt"];
    const elements = [];
    if (scope.nodeType === 1) elements.push(scope);
    if (scope.querySelectorAll) scope.querySelectorAll("*").forEach(el => elements.push(el));
    elements.forEach(element => {
      if (shouldSkipElement(element) || !isVisible(element)) return;
      attributeNames.forEach(name => {
        if (!element.hasAttribute(name)) return;
        const source = rememberAttribute(element, name);
        if (!source.trim() || source.trim().length < 2) return;
        items.push({ type: "attribute", element, name, source });
      });
      // Input controls do not expose their visible button text as text nodes.
      // Translate only fixed action labels, never user-entered values.
      if (element.matches("input[type='button'],input[type='submit'],input[type='reset']") && element.hasAttribute("value")) {
        const source = rememberAttribute(element, "value");
        if (source.trim().length >= 2) items.push({ type: "attribute", element, name: "value", source });
      }
    });
    return items;
  }

  function applyValue(item, value, locale) {
    if (item.type === "text") {
      item.node.nodeValue = value;
      lastAppliedText.set(item.node, value);
      translatedText.set(item.node, locale);
    } else {
      let applied = lastAppliedAttributes.get(item.element);
      if (!applied) { applied = Object.create(null); lastAppliedAttributes.set(item.element, applied); }
      applied[item.name] = value;
      item.element.setAttribute(item.name, value);
      item.element.dataset.fsgTranslatedAttributes = locale;
    }
  }

  async function requestBatch(items, locale, token) {
    const missing = [];
    items.forEach(item => {
      const key = locale + "\u0000" + SOURCE_LANGUAGE + "\u0000" + item.source;
      if (cache.has(key)) applyValue(item, cache.get(key), locale);
      else missing.push(item);
    });
    if (!missing.length) return { translated: items.length, failed: 0 };

    // Repeated labels and text nodes often appear across cards, menus and
    // responsive duplicates. Translate each exact source string once per
    // locale batch, then apply that result to every matching node. This keeps
    // the shared AI quota for genuinely distinct visible content.
    const missingBySource = new Map();
    missing.forEach(item => {
      const matches = missingBySource.get(item.source) || [];
      matches.push(item);
      missingBySource.set(item.source, matches);
    });
    const uniqueMissing = Array.from(missingBySource.keys(), source => missingBySource.get(source)[0]);

    const groups = [];
    let group = [], chars = 0;
    uniqueMissing.forEach(item => {
      const length = item.source.length;
      if (length > 3000) return;
      if (group.length >= 20 || chars + length > 12000) {
        groups.push(group); group = []; chars = 0;
      }
      group.push(item); chars += length;
    });
    if (group.length) groups.push(group);

    let translated = items.length - missing.length, failed = 0;
    for (const batch of groups) {
      if (token !== generation) return { translated, failed };
      try {
        let data = null;
        // The Worker limits translation requests to 12 per IP per minute.
        // Retry only HTTP 429 after the fixed window; AI quota/service errors
        // remain explicit failures and are never disguised as successful output.
        for (let attempt = 0; attempt < 2; attempt++) {
          if (token !== generation) break;
          const payload = {
            texts: batch.map(item => item.source),
            targetLanguage: locale,
            sourceLanguage: SOURCE_LANGUAGE,
            cacheScope: "public-ui"
          };
          const response = window.FSGTranslationTransport?.request
            ? await window.FSGTranslationTransport.request(payload)
            : await fetch("/api/translate", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                credentials: "same-origin",
                cache: "no-store",
                body: JSON.stringify(payload)
              });
          data = await response.json().catch(() => null);
          if (response.status === 429) {
            if (attempt === 1) throw new Error(data?.error || "Translation rate limit reached");
            const retrySeconds = Math.max(1, Math.min(300,
              Number(response.headers.get("Retry-After")) || Number(data?.retryAfterSeconds) || 60));
            await new Promise(resolve => window.setTimeout(resolve, retrySeconds * 1000));
            continue;
          }
          if (!response.ok || !data?.ok || !Array.isArray(data.translations) || data.translations.length !== batch.length) {
            throw new Error(data?.error || "Translation service unavailable");
          }
          break;
        }
        // Even if a later DOM mutation superseded this pass, keep the completed
        // translation in cache. The next pass can reuse it without another AI call.
        if (!Array.isArray(data?.translations) || data.translations.length !== batch.length) {
          throw new Error(data?.error || "Translation service unavailable");
        }
        batch.forEach((item, index) => {
          const value = data.translations[index]?.text;
          const matches = missingBySource.get(item.source) || [item];
          if (typeof value !== "string" || !value.trim()) { failed += matches.length; return; }
          cache.set(locale + "\u0000" + SOURCE_LANGUAGE + "\u0000" + item.source, value);
          if (token === generation) matches.forEach(match => applyValue(match, value, locale));
          translated += matches.length;
        });
      } catch (_) {
        failed += batch.reduce((sum, item) => sum + (missingBySource.get(item.source)?.length || 1), 0);
      }
      persistCache();
    }
    // Oversized strings are intentionally left unchanged and counted as failures.
    failed += missing.filter(item => item.source.length > 3000).length;
    return { translated, failed };
  }

  async function localize(root) {
    const locale = language();
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.fsgLocale = locale;

    // Keep the established native EN/ES/VI dictionaries on pages that
    // actually provide the legacy setLanguage() implementation (the homepage).
    // Locale-prefixed secondary pages may be English middleware fallbacks and
    // have no native dictionary handler; skipping them here left ES/VI pages
    // silently in English. In that case use the same first-party Worker
    // translation path as extended locales, with honest unavailable status.
    const hasNativePrimaryDictionary = PRIMARY.has(locale) &&
      typeof window.setLanguage === "function";
    if (locale === "en" || hasNativePrimaryDictionary) {
      document.documentElement.dataset.fsgLocalizationStatus =
        hasNativePrimaryDictionary ? "native" : "original";
      return {
        locale,
        status: hasNativePrimaryDictionary ? "native" : "original",
        translated: 0,
        failed: 0
      };
    }

    const token = ++generation;
    const items = collect(root);
    const result = await requestBatch(items, locale, token);
    if (token !== generation) return { locale, status: "superseded", ...result };
    const status = result.failed ? (result.translated ? "partial" : "unavailable") : "translated";
    document.documentElement.dataset.fsgLocalizationStatus = status;
    document.documentElement.dataset.fsgLocalizationCount = String(result.translated);
    window.dispatchEvent(new CustomEvent("fsg:localization-complete", {
      detail: { locale, status, translated: result.translated, failed: result.failed }
    }));
    return { locale, status, ...result };
  }

  function schedule(root) {
    pendingRoot = root || document.body;
    if (running) return;
    running = true;
    Promise.resolve().then(async function drain() {
      while (pendingRoot) {
        const currentRoot = pendingRoot;
        pendingRoot = null;
        await localize(currentRoot);
      }
      running = false;
    });
  }

  function installObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(records => {
      let needsRefresh = false;
      records.forEach(record => {
        if (record.type === "attributes") {
          const element = record.target;
          const name = record.attributeName;
          const applied = lastAppliedAttributes.get(element);
          const currentValue = element.getAttribute(name);
          // Ignore our own translated attribute write. A different value means
          // the application changed an existing control/label after first render.
          if (!applied || applied[name] !== currentValue) {
            let values = originalAttributes.get(element);
            if (!values) { values = Object.create(null); originalAttributes.set(element, values); }
            values[name] = currentValue;
            if (applied) delete applied[name];
            needsRefresh = true;
          }
        }
        if (record.type === "characterData" && record.target?.nodeType === 3) {
          const node = record.target;
          // Ignore this localizer's own nodeValue writes. If a framework reuses
          // the same text node for fresh source content, re-learn that source.
          if (lastAppliedText.get(node) !== node.nodeValue && node.parentElement && !shouldSkipText(node.parentElement)) {
            originalText.set(node, node.nodeValue || "");
            translatedText.delete(node);
            lastAppliedText.delete(node);
            needsRefresh = true;
          }
        }
        record.addedNodes.forEach(node => {
          if (node.nodeType === 1 && !shouldSkipElement(node)) needsRefresh = true;
          // Frameworks often update an existing widget by replacing only its text node.
          // Observe those insertions too; translated nodeValue writes do not create childList records.
          else if (node.nodeType === 3 && node.nodeValue && node.nodeValue.trim() &&
            node.parentElement && !shouldSkipText(node.parentElement)) needsRefresh = true;
        });
      });
      if (needsRefresh) schedule(document.body);
    });
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class","style","hidden","aria-hidden","placeholder","title","aria-label","aria-description","aria-placeholder","alt","value"]
    });
  }

  function refresh() {
    // A route change reloads the page; this also supports in-page locale changes
    // from modules that call FSGSetLanguage(..., { navigate:false }).
    schedule(document.body);
  }

  window.addEventListener("fsg:language-changed", refresh);
  document.getElementById("language")?.addEventListener("change", refresh);
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    installObserver();
    refresh();
  }
  document.addEventListener("DOMContentLoaded", boot, { once: true });
  if (document.readyState !== "loading") boot();

  window.FSGGlobalLocalizer = Object.freeze({
    supportedLanguages: SUPPORTED,
    language,
    refresh,
    status: () => document.documentElement.dataset.fsgLocalizationStatus || "pending",
    cacheSize: () => cache.size
  });
})(window, document);
