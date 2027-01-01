import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.FSG_PROTOTYPE_URL || "http://127.0.0.1:4173/prototypes/ai-travel-intelligence/";
test("AI Travel Intelligence prototype conditional fields, multi-stop and responsive layout", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    assert.equal(await page.locator("#visaFields").isVisible(), false);
    await page.getByLabel("Yes", { exact: true }).first().check();
    assert.equal(await page.locator("#visaFields").isVisible(), true);
    await page.getByLabel("Yes", { exact: true }).nth(1).check();
    assert.equal(await page.locator("#residenceFields").isVisible(), true);
    await page.getByRole("button", { name: /Add transit stop/ }).click();
    assert.equal(await page.locator(".stop").count(), 2);
    await page.locator(".stop").nth(1).getByRole("button", { name: "Remove" }).click();
    assert.equal(await page.locator(".stop").count(), 1);
    await page.locator("#nationality").fill("Vietnam");
    await page.locator("#passportType").selectOption({ label: "Ordinary" });
    await page.locator("#destination").fill("Japan");
    await page.locator("#departureDate").fill("2027-04-01");
    await page.locator("#stayDays").fill("14");
    await page.locator("#purpose").selectOption({ label: "Tourism" });
    await page.locator(".stop [data-key=country]").fill("South Korea");
    await page.locator(".stop [data-key=airport]").fill("ICN");
    await page.getByRole("button", { name: /SEARCH/ }).click();
    assert.equal(await page.locator("#report").isVisible(), true);
    assert.match(await page.locator("#report").innerText(), /NO LIVE CHECK/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, "mobile prototype must not overflow horizontally");
    await page.setViewportSize({ width: 1280, height: 900 });
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(desktopOverflow, false, "desktop prototype must not overflow horizontally");
  } finally {
    await browser.close();
  }
});
