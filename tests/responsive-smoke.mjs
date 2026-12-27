import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const viewports = [
  { name: "small-phone", width: 320, height: 740 },
  { name: "phone", width: 360, height: 800 },
  { name: "large-phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1365, height: 900 },
];

const browser = await chromium.launch({ headless: true });
const failures = [];
const pageErrors = [];
const browserDiagnostics = [];
try {
  const page = await browser.newPage({ viewport: viewports[0] });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(20000);
  // This is a deterministic local layout smoke, not a third-party integration test.
  // Block remote analytics/widgets/fonts so external hosts cannot stall Chromium.
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") return route.abort();
    return route.continue();
  });
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" || message.type() === "warning") {
      browserDiagnostics.push("console:" + message.type() + ":" + message.text());
    }
  });
  page.on("requestfailed", request => {
    browserDiagnostics.push("requestfailed:" + request.url() + ":" + (request.failure()?.errorText || "unknown"));
  });
  page.on("response", response => {
    if (response.status() >= 400) browserDiagnostics.push("http:" + response.status() + ":" + response.url());
  });

  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 20000 });
  assert.ok(response && response.ok(), "Initial responsive smoke page request failed");
  // The local static server does not execute the Cloudflare Pages _worker.js
  // HTML transform. Bootstrap the exact shared selector script explicitly so
  // this layout test exercises the same 15-locale control without pretending
  // the local server performs Worker runtime injection.
  const hasSelectorRuntime = await page.evaluate(() => Boolean(window.__FSG_LANGUAGE_SWITCHER__));
  if (!hasSelectorRuntime) await page.addScriptTag({ url: new URL("fsg-language-switcher.js", baseURL).href });
  await page.waitForFunction(() =>
    document.querySelector("#language")?.options.length === 15 &&
    document.querySelector("#language")?.dataset.fsgLocaleBound === "true",
    null,
    { timeout: 10000 }
  );

  const languageCodes = await page.locator("#language option").evaluateAll(options => options.map(option => option.value));
  assert.deepEqual(languageCodes, ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"],
    "responsive language selector must expose all 15 canonical locales");

  for (const viewport of viewports) {
    pageErrors.length = 0;
    browserDiagnostics.length = 0;
    console.log("Starting responsive viewport:", viewport.name, viewport.width + "x" + viewport.height);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(150);

    const languageBounds = await page.locator("#language").boundingBox();
    assert.ok(languageBounds && languageBounds.x >= 0 &&
      languageBounds.x + languageBounds.width <= viewport.width + 2,
      "15-language selector must fit the " + viewport.name + " viewport");

    if (viewport.width <= 390) {
      const lawSearch = page.locator("#fsg-global-law-search #gls-search");
      await lawSearch.waitFor({ state: "visible", timeout: 8000 });
      await lawSearch.fill("visa application requirements");
      assert.equal(await lawSearch.inputValue(), "visa application requirements",
        "mobile global-law search input must accept text");
      await lawSearch.focus();
      assert.equal(await lawSearch.evaluate(el => document.activeElement === el), true,
        "mobile global-law search input must receive focus");
    }

    const layout = await page.evaluate(() => {
      const root = document.documentElement;
      const body = document.body;
      const documentWidth = root.scrollWidth;
      const bodyWidth = body.scrollWidth;
      const hasOverflow = documentWidth > innerWidth + 1 || bodyWidth > innerWidth + 1;
      // Only pay for per-element geometry reads when the document actually overflows.
      const offenders = hasOverflow ? [...document.querySelectorAll("body *")]
        .filter(el => {
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.right <= innerWidth + 2) return false;
          const style = getComputedStyle(el);
          return style.position !== "fixed" && style.position !== "absolute" && style.visibility !== "hidden";
        })
        .slice(0, 8)
        .map(el => ({
          tag: el.tagName,
          id: el.id,
          className: String(el.className).slice(0, 90),
          right: Math.round(el.getBoundingClientRect().right)
        })) : [];
      return {
        viewport: innerWidth,
        documentWidth,
        bodyWidth,
        offenders,
        hasMain: Boolean(document.querySelector("main")),
        hasLanguage: Boolean(document.querySelector("#language"))
      };
    });
    if (layout.documentWidth > viewport.width + 1 || layout.bodyWidth > viewport.width + 1) {
      failures.push(viewport.name + ": horizontal overflow " + JSON.stringify(layout));
    }
    if (!layout.hasMain || !layout.hasLanguage) failures.push(viewport.name + ": core page controls missing");
    if (pageErrors.length) failures.push(viewport.name + ": browser errors " + pageErrors.join(" | "));
    console.log(JSON.stringify({ name: viewport.name, ...layout, pageErrors, browserDiagnostics }));
    console.log("Completed responsive viewport:", viewport.name);
  }

  await page.close({ runBeforeUnload: false });
} finally {
  await browser.close();
}
assert.deepEqual(failures, [], failures.join("\n"));
