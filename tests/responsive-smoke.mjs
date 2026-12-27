import { chromium } from "playwright";
import { readFileSync } from "node:fs";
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
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport });
    // Cloudflare Pages serves the shared homepage for locale-prefixed routes.
    // Mirror that rewrite in the local static-server smoke so /en/ is not a 404.
    const homepage = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    await page.route(/https?:\/\/127\.0\.0\.1:4173\/(?:en|es|vi|de|fr|zh-cn|zh-tw|ja|ko|it|pt|ru|ar|th|id)\/?$/, route =>
      route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: homepage })
    );
    const pageErrors = [];
    const browserDiagnostics = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    page.on("console", message => { if (message.type() === "error" || message.type() === "warning") browserDiagnostics.push("console:" + message.type() + ":" + message.text()); });
    page.on("requestfailed", request => browserDiagnostics.push("requestfailed:" + request.url() + ":" + (request.failure()?.errorText || "unknown")));
    page.on("response", response => { if (response.status() >= 400) browserDiagnostics.push("http:" + response.status() + ":" + response.url()); });
    const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.ok(response && response.ok(), `HTTP response failed at ${viewport.name}`);
    await page.waitForTimeout(1800);
    try {
      await page.waitForFunction(() => document.querySelector("#language")?.options.length === 15 && document.querySelector("#language")?.dataset.fsgLocaleBound === "true", null, { timeout: 10000 });
    } catch (error) {
      const selectorState = await page.evaluate(() => {
        const el = document.querySelector("#language");
        return {
          url: location.href,
          title: document.title,
          readyState: document.readyState,
          selector: el ? { options: el.options.length, bound: el.dataset.fsgLocaleBound || null, html: el.outerHTML.slice(0, 1200) } : null,
          bodyText: document.body?.innerText?.slice(0, 600) || "",
          htmlStart: document.documentElement?.outerHTML?.slice(0, 1800) || ""
        };
      });
      throw new Error("Language selector initialization failed: " + JSON.stringify({ selectorState, pageErrors, browserDiagnostics, cause: error.message }));
    }
    const languageCodes = await page.locator("#language option").evaluateAll(options => options.map(option => option.value));
    assert.deepEqual(languageCodes, ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"], "responsive language selector must expose all 15 canonical locales");
    const languageBounds = await page.locator("#language").boundingBox();
    assert.ok(languageBounds && languageBounds.x >= 0 && languageBounds.x + languageBounds.width <= viewport.width + 2, "15-language selector must fit the " + viewport.name + " viewport");
    if (viewport.width <= 390) {
      await page.waitForSelector("#fsg-global-law-search #gls-search", { timeout: 10000 });
      const lawSearch = page.locator("#fsg-global-law-search #gls-search");
      await lawSearch.fill("visa application requirements");
      assert.equal(await lawSearch.inputValue(), "visa application requirements", "mobile global-law search input must accept text");
      await lawSearch.focus();
      assert.equal(await lawSearch.evaluate(el => document.activeElement === el), true, "mobile global-law search input must receive focus");
    }

    const layout = await page.evaluate(() => {
      const root = document.documentElement;
      const body = document.body;
      const offenders = [...document.querySelectorAll("body *")]
        .filter(el => {
          const r = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return r.width > 0 && r.right > innerWidth + 2 &&
            style.position !== "fixed" && style.position !== "absolute" &&
            style.visibility !== "hidden";
        })
        .slice(0, 8)
        .map(el => ({ tag: el.tagName, id: el.id, className: String(el.className).slice(0, 90),
          right: Math.round(el.getBoundingClientRect().right) }));
      return {
        viewport: innerWidth,
        documentWidth: root.scrollWidth,
        bodyWidth: body.scrollWidth,
        offenders,
        hasMain: Boolean(document.querySelector("main")),
        hasLanguage: Boolean(document.querySelector("#language")),
      };
    });
    if (layout.documentWidth > viewport.width + 1 || layout.bodyWidth > viewport.width + 1) {
      failures.push(`${viewport.name}: horizontal overflow ${JSON.stringify(layout)}`);
    }
    if (!layout.hasMain || !layout.hasLanguage) failures.push(`${viewport.name}: core page controls missing`);
    if (pageErrors.length) failures.push(`${viewport.name}: browser errors ${pageErrors.join(" | ")}`);
    console.log(JSON.stringify({ name: viewport.name, ...layout, pageErrors }));
    await page.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, [], failures.join("\n"));
