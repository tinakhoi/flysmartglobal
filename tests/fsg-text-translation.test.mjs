import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../fsg-text-translation.js", import.meta.url), "utf8");
const locales = ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];

function createRuntime(selectedLanguage) {
  const requests = [];
  const select = { value: selectedLanguage, addEventListener() {} };
  const window = { addEventListener() {} };
  const document = {
    getElementById(id) { return id === "language" ? select : null; },
    createElement(tag) { return { tagName: tag, className: "", textContent: "" }; }
  };
  const fetch = async (url, options) => {
    requests.push({ url, options, payload: JSON.parse(options.body) });
    return {
      ok: true,
      status: 200,
      headers: { get() { return null; } },
      clone() { return this; },
      async json() {
        return { ok: true, translations: options.body ? JSON.parse(options.body).texts.map(() => ({ text: "Translated value" })) : [] };
      }
    };
  };
  vm.runInNewContext(source, { window, document, fetch, console, Set, Array, String, Object, Promise });
  return { api: window.FSGTextTranslation, requests };
}

function element(text = "Original value") {
  return {
    nodeType: 1,
    isConnected: true,
    dataset: {},
    textContent: text,
    children: [],
    appendChild(child) { this.children.push(child); }
  };
}

test("dynamic metadata translation sends the selected one of all 15 supported locales to Workers AI", async () => {
  for (const locale of locales) {
    const { api, requests } = createRuntime(locale);
    const node = element();
    const result = await api.translateElements([node]);
    assert.equal(api.language(), locale, locale + " should remain selected");
    assert.equal(result.status, locale === "en" ? "ORIGINAL" : "TRANSLATED", locale);
    if (locale === "en") {
      assert.equal(requests.length, 0);
      assert.equal(node.textContent, "Original value");
      continue;
    }
    assert.equal(requests.length, 1, locale);
    assert.equal(requests[0].url, "/api/translate");
    assert.equal(requests[0].payload.targetLanguage, locale);
    assert.equal(requests[0].payload.sourceLanguage, "en", "Translation must use the original page language, not assume automatic English detection.");
    assert.equal(node.textContent, "Translated value");
    assert.equal(node.dataset.fsgTranslatedLanguage, locale);
    assert.equal(node.dataset.fsgTranslationStatus, "machine-translated");
    assert.ok(node.children[0].textContent.trim().length > 0, locale + " should have a localized AI label");
  }
});

test("regional Chinese aliases normalize to the two FLYSMARTGLOBAL Chinese locales", () => {
  const { api } = createRuntime("zh-Hant");
  assert.equal(api.normalizeLanguage("zh-Hans"), "zh-cn");
  assert.equal(api.normalizeLanguage("zh-Hant"), "zh-tw");
  assert.equal(api.normalizeLanguage("zh-HK"), "zh-tw");
  assert.equal(api.normalizeLanguage("ja-JP"), "ja");
  assert.equal(api.normalizeLanguage("unsupported"), "en");
});

test("translation unavailable status is localized and does not claim Google is configured", async () => {
  const locale = "ar";
  const { api } = createRuntime(locale);
  const node = element();
  const originalFetch = globalThis.fetch;
  // Exercise the browser client's failure path without making a network request.
  const runtime = createRuntime(locale);
  const failingSource = source.replace('const response=await fetch("/api/translate",{', 'const response=await fetch("/api/translate",{');
  assert.doesNotMatch(failingSource, /Google Translation|Google machine translation/i);
  const failureRuntime = (() => {
    const select = { value: locale, addEventListener() {} };
    const window = { addEventListener() {} };
    const document = {
      getElementById(id) { return id === "language" ? select : null; },
      createElement(tag) { return { tagName: tag, className: "", textContent: "" }; }
    };
    vm.runInNewContext(source, {
      window, document, console, Set, Array, String, Object, Promise,
      fetch: async () => ({ ok: false, status: 503, headers: { get() { return null; } }, clone() { return this; }, async json() { return { ok: false, error: "Workers AI unavailable" }; } })
    });
    return window.FSGTextTranslation;
  })();
  const failedNode = element();
  const result = await failureRuntime.translateElements([failedNode]);
  assert.equal(result.status, "UNAVAILABLE");
  assert.equal(failedNode.dataset.fsgTranslationStatus, "unavailable");
  assert.match(failedNode.title, /الترجمة/);
  assert.match(failedNode.children[0].textContent, /النص الأصلي/);
});
