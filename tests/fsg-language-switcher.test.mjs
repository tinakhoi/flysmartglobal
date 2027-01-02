import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../fsg-language-switcher.js", import.meta.url), "utf8");
const languages = ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]
  .map(code => ({ code, nativeName: code.toUpperCase() }));

async function bootSwitcher({ href = "https://flysmartglobal.pages.dev/", saved = "en", selectorValue = saved } = {}) {
  const url = new URL(href);
  const navigations = [];
  const storage = new Map([["fsg_language", saved]]);
  const documentListeners = {};
  const selectListeners = [];
  const select = {
    id: "language", value: selectorValue, dataset: {}, options: [], attributes: new Map(),
    setAttribute(name, value) { this.attributes.set(name, String(value)); },
    replaceChildren() { this.options = []; },
    appendChild(option) { this.options.push(option); },
    addEventListener(type, callback, options) {
      if (type === "change") selectListeners.push({ callback, capture: options === true || options?.capture === true });
    },
    dispatchEvent(event) {
      event.target = this;
      const ordered = [...selectListeners].sort((a,b) => Number(b.capture) - Number(a.capture));
      for (const listener of ordered) {
        listener.callback(event);
        if (event.immediateStopped) break;
      }
      return !event.defaultPrevented;
    }
  };
  const document = {
    documentElement: { lang: "en", dir: "ltr" },
    head: { appendChild() {} },
    body: { appendChild() {}, insertBefore() {} },
    getElementById(id) { return id === "language" ? select : null; },
    createElement(tag) {
      if (tag === "option") return {};
      return { setAttribute() {}, appendChild() {}, style: {}, dataset: {} };
    },
    querySelector() { return null; },
    addEventListener(type, callback) { documentListeners[type] = callback; }
  };
  let nativeLanguage = null;
  // The homepage's existing native EN/ES/VI handler is registered before
  // the deferred shared switcher script executes.
  select.addEventListener("change", () => {
    if (["en","es","vi"].includes(select.value)) {
      nativeLanguage = select.value;
      storage.set("fsg_language", select.value);
    }
  });
  const window = {
    __FSG_LANGUAGE_SWITCHER__: false,
    location: {
      get href() { return url.toString(); },
      get pathname() { return url.pathname; },
      get origin() { return url.origin; },
      assign(value) { navigations.push(String(value)); }
    },
    localStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    setLanguage() {},
    FSGI18N: { apply() {}, register() {}, subscribe() {} },
    dispatchEvent() {}
  };
  class FakeEvent {
    constructor(type, options = {}) { this.type = type; this.bubbles = !!options.bubbles; this.defaultPrevented = false; }
    preventDefault() { this.defaultPrevented = true; }
    stopImmediatePropagation() { this.immediateStopped = true; }
  }
  class FakeCustomEvent extends FakeEvent {
    constructor(type, options = {}) { super(type, options); this.detail = options.detail; }
  }
  const fetch = async path => ({
    ok: true,
    async json() { return String(path).includes("manifest") ? { languages } : { en: {}, es: {}, vi: {} }; }
  });
  runInNewContext(source, { window, document, fetch, URL, Event: FakeEvent, CustomEvent: FakeCustomEvent, console });
  await new Promise(resolve => setTimeout(resolve, 0));
  return { select, document, documentListeners, navigations, nativeLanguage: () => nativeLanguage, storage };
}

test("homepage EN/ES/VI selection stays on the native dictionary path without duplicate navigation", async () => {
  const app = await bootSwitcher({ saved: "en" });
  for (const locale of ["es", "vi", "en"]) {
    app.select.value = locale;
    app.select.dispatchEvent(new (class {
      constructor() { this.type = "change"; this.bubbles = true; }
      stopImmediatePropagation() { this.immediateStopped = true; }
    })());
    assert.equal(app.nativeLanguage(), locale, "native homepage dictionary must receive " + locale);
    assert.equal(app.select.attributes.get("aria-label"), ({en:"Language",es:"Idioma",vi:"Ngôn ngữ"})[locale]);
    assert.equal(app.select.attributes.get("data-fsg-manual-locales"), "en,es,vi");
    assert.equal(app.navigations.length, 0, "native EN/ES/VI changes must not navigate to a fallback route");
  }
});

test("internal .html documents receive the selected locale prefix without a trailing slash", async () => {
  const app = await bootSwitcher({ href: "https://flysmartglobal.pages.dev/", saved: "vi" });
  const link = {
    href: "https://flysmartglobal.pages.dev/visa-guide.html",
    target: "",
    dataset: {},
    hasAttribute() { return false; }
  };
  const event = {
    button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    target: { closest(selector) { return selector === "a[href]" ? link : null; } },
    preventDefault() { this.defaultPrevented = true; }
  };
  app.documentListeners.click(event);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(app.navigations, ["https://flysmartglobal.pages.dev/vi/visa-guide.html"]);
});

test("non-HTML static assets are not rewritten as localized pages", async () => {
  const app = await bootSwitcher({ saved: "es" });
  const link = {
    href: "https://flysmartglobal.pages.dev/assets/logo.svg",
    target: "",
    dataset: {},
    hasAttribute() { return false; }
  };
  const event = {
    button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    target: { closest() { return link; } },
    preventDefault() { this.defaultPrevented = true; }
  };
  app.documentListeners.click(event);
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(app.navigations, []);
});

test("switching locale on an .html page preserves its filename exactly", async () => {
  const app = await bootSwitcher({ href: "https://flysmartglobal.pages.dev/vi/visa-guide.html", saved: "vi" });
  app.select.value = "de";
  app.select.dispatchEvent(new (class {
    constructor() { this.type = "change"; }
    stopImmediatePropagation() { this.immediateStopped = true; }
  })());
  assert.deepEqual(app.navigations, ["/de/visa-guide.html"]);
});

test("unprefixed pages restore the saved locale ahead of the static English selector default", async () => {
  const app = await bootSwitcher({ saved: "vi", selectorValue: "en" });
  assert.equal(app.select.value, "vi", "The saved Vietnamese preference must override the HTML selector default.");
  assert.deepEqual(app.navigations, [], "Restoring a preference must not trigger an unnecessary navigation.");
});
