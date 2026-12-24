#!/usr/bin/env node
/**
 * Manual staging-only browser acceptance. Uses Chromium viewport emulation;
 * it does not replace physical Android/iPhone/tablet testing.
 */
import { chromium } from "playwright";

const raw = process.env.STAGING_BASE_URL || "";
if (!raw) throw new Error("Set STAGING_BASE_URL to the dedicated HTTPS staging origin.");
const base = new URL(raw);
if (base.protocol !== "https:" || base.pathname !== "/" || base.search || base.hash) {
  throw new Error("STAGING_BASE_URL must be an HTTPS origin without a path, query or fragment.");
}
if (["flysmartglobal.pages.dev", "smartglobal.pages.dev"].includes(base.hostname)) {
  throw new Error("Refusing to run browser acceptance against a production hostname.");
}
const viewports = [
  { name: "small Android viewport", width: 360, height: 800 },
  { name: "large phone viewport", width: 412, height: 915 },
  { name: "tablet viewport", width: 768, height: 1024 },
  { name: "desktop viewport", width: 1440, height: 900 }
];
const failures = [];
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const response = await page.goto(base.origin, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!response || !response.ok()) failures.push(viewport.name + ": homepage returned HTTP " + (response?.status() || "no response"));
    const title = await page.title();
    if (!title.includes("FLYSMARTGLOBAL")) failures.push(viewport.name + ": page title does not identify FLYSMARTGLOBAL");
    const language = page.locator("#language");
    if (!(await language.count())) failures.push(viewport.name + ": EN/ES/VI language selector is missing");
    else {
      for (const code of ["en", "es", "vi"]) {
        await language.selectOption(code);
        const selected = await language.inputValue();
        if (selected !== code) failures.push(viewport.name + ": language selector did not retain " + code);
      }
    }
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0)
    }));
    if (dimensions.document > dimensions.viewport + 2) {
      failures.push(viewport.name + ": horizontal overflow (" + dimensions.document + "px content / " + dimensions.viewport + "px viewport)");
    }
    if (pageErrors.length) failures.push(viewport.name + ": JavaScript errors: " + pageErrors.slice(0, 3).join(" | "));
    console.log((response?.ok() && dimensions.document <= dimensions.viewport + 2 && !pageErrors.length ? "PASS " : "CHECK ") + viewport.name);
    await page.close();
  }

  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const response = await browser.newPage().then(async page => {
      const result = await page.goto(new URL(path, base.origin), { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.close();
      return result;
    });
    if (!response || !response.ok()) failures.push(path + ": expected HTTP 200, received " + (response?.status() || "no response"));
    else console.log("PASS", path, response.status());
  }

  const optionalSlug = process.env.STAGING_BUSINESS_PROFILE_SLUG || "";
  if (optionalSlug) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const response = await page.goto(new URL("/business/" + encodeURIComponent(optionalSlug), base.origin), { waitUntil: "domcontentloaded", timeout: 30000 });
    if (!response || response.status() !== 200) failures.push("business profile: expected HTTP 200 for configured staging fixture");
    else {
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      if (!canonical?.includes("/business/")) failures.push("business profile: unique canonical URL is missing");
      if (!robots?.includes("index")) failures.push("business profile: verified public fixture is not indexable");
      console.log("PASS business profile SSR metadata");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error("\nSTAGING BROWSER ACCEPTANCE FAILED");
  for (const failure of failures) console.error("- " + failure);
  process.exit(1);
}
console.log("\nSTAGING BROWSER ACCEPTANCE PASSED. Chromium viewport emulation is not physical-device certification.");
