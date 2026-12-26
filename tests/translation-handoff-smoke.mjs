import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  assert.ok(response?.ok(), "FLYSMARTGLOBAL page did not load");
  await page.waitForFunction(() => Boolean(window.FSGExternalSourceTranslation && window.FSGTextTranslation));

  await page.evaluate(() => {
    const link = document.createElement("a");
    link.id = "fsg-translation-test-link";
    link.href = "https://example.com/immigration?ref=affiliate-test&country=GB";
    link.textContent = "Open external immigration source";
    document.body.append(link);
  });
  await page.waitForFunction(() => {
    const link = document.getElementById("fsg-translation-test-link");
    return link?.dataset.fsgTranslateReady === "1" && link.nextElementSibling?.dataset.fsgOriginalFallback === "true";
  });

  const originalHref = await page.locator("#fsg-translation-test-link").evaluate(node => node.nextElementSibling.href);
  await page.evaluate(() => { window.__fsgOpenedUrls = []; window.open = url => { window.__fsgOpenedUrls.push(url); return null; }; });
  assert.equal(originalHref, "https://example.com/immigration?ref=affiliate-test&country=GB", "Original source URL or query parameters changed");

  const language = page.locator("#language");
  if (await language.count()) {
    await language.selectOption("es");
    await page.locator("#fsg-translation-test-link").click();
    const esUrl = new URL(await page.evaluate(() => window.__fsgOpenedUrls.at(-1)));
    assert.equal(esUrl.hostname, "translate.google.com");
    assert.equal(esUrl.searchParams.get("tl"), "es");
    assert.equal(esUrl.searchParams.get("sl"), "auto");
    assert.equal(esUrl.searchParams.get("op"), "websites");
    assert.equal(esUrl.searchParams.get("url"), originalHref);
    await language.selectOption("vi");
    await page.locator("#fsg-translation-test-link").click();
    const viUrl = new URL(await page.evaluate(() => window.__fsgOpenedUrls.at(-1)));
    assert.equal(viUrl.searchParams.get("tl"), "vi");
  }

  const partnerHref = "https://partner.example.com/book?marker=825546&campaign=100";
  await page.evaluate(href => {
    const link = document.createElement("a");
    link.id = "fsg-translation-test-partner";
    link.href = href;
    link.rel = "sponsored nofollow";
    link.textContent = "Open partner booking";
    document.body.append(link);
  }, partnerHref);
  await page.locator("#fsg-translation-test-partner").click();
  await page.locator(".fsg-pl-translate").click();
  const partnerTranslatedUrl = new URL(await page.evaluate(() => window.__fsgOpenedUrls.at(-1)));
  assert.equal(partnerTranslatedUrl.searchParams.get("url"), partnerHref, "Partner translation must keep the exact affiliate URL and tracking parameters");
  assert.equal(partnerTranslatedUrl.searchParams.get("tl"), "vi");
  await page.locator("#fsg-translation-test-partner").click();
  await page.locator(".fsg-pl-continue").click();
  assert.equal(await page.evaluate(() => window.__fsgOpenedUrls.at(-1)), partnerHref, "Direct partner continuation must preserve the original affiliate URL");

  await page.route("**/api/translate", async route => {
    const body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, translations: body.texts.map(text => ({ text: "VI: " + text, detectedSourceLanguage: "en" })) })
    });
  });
  const translated = await page.evaluate(async () => {
    const node = document.createElement("p");
    node.textContent = "Visa application source summary";
    document.body.append(node);
    const result = await window.FSGTextTranslation.translateElements([node], "vi");
    return { text: node.textContent, original: node.dataset.fsgOriginalText, status: node.dataset.fsgTranslationStatus, result };
  });
  assert.ok(translated.text.startsWith("VI: Visa application source summary"), "Search text should be translated");
  assert.ok(translated.text.includes("Bản dịch máy của Google"), "Translated text must carry a visible machine-translation label");
  assert.equal(translated.original, "Visa application source summary");
  assert.equal(translated.status, "machine-translated");
  assert.equal(translated.result.status, "TRANSLATED");

  const restored = await page.evaluate(async () => {
    const node = document.querySelector("body p[title^='Google machine translation'], body p[title^='Traducción automática'], body p[title^='Bản dịch máy']");
    if (!node) return null;
    await window.FSGTextTranslation.translateElements([node], "en");
    return node.textContent;
  });
  assert.equal(restored, "Visa application source summary", "Switching to English must restore original source text");
  const retranslated = await page.evaluate(async () => {
    const node = document.querySelector("body p[title^='Bản dịch máy']");
    const result = await window.FSGTextTranslation.translateElements([node], "vi");
    return { text: node.textContent, status: result.status };
  });
  assert.ok(retranslated.text.startsWith("VI: Visa application source summary"));
  assert.equal(retranslated.status, "TRANSLATED", "Switching back to Vietnamese must translate again");
  assert.deepEqual(errors, [], "Browser JavaScript errors detected");
  console.log("External website translation, original fallback, EN/ES/VI target switching and Google text API client passed.");
  await context.close();
} finally {
  await browser.close();
}
