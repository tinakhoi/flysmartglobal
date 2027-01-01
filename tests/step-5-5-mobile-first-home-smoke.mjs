import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 320, height: 800 }, deviceScaleFactor: 1 });
try {
  await page.goto("http://127.0.0.1:4173/prototypes/mobile-first-home/", { waitUntil: "networkidle" });
  assert.match(await page.title(), /mobile-first home prototype/i);
  assert.equal(await page.locator("h1").innerText(), "Where Do You Want to Go?");
  assert.equal(await page.locator("nav.bottom a, nav.bottom button").count(), 5, "bottom navigation must contain exactly five destinations");
  assert.deepEqual(await page.locator("nav.bottom").innerText().then(x => x.split("\n").filter(Boolean)), ["⌂", "HOME", "⌕", "EXPLORE", "▣", "MY TRIP", "♡", "SAFETY", "♙", "ACCOUNT"]);
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const metrics = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
      search: document.querySelector(".search").getBoundingClientRect().toJSON(),
      nav: document.querySelector(".bottom").getBoundingClientRect().toJSON()
    }));
    assert.ok(metrics.page <= metrics.viewport, `horizontal overflow at ${width}px: ${metrics.page}px > ${metrics.viewport}px`);
    assert.ok(metrics.search.width > 0 && metrics.search.left >= 0 && metrics.search.right <= metrics.viewport, `search card clipped at ${width}px`);
    assert.ok(metrics.nav.width > 0 && metrics.nav.left >= 0 && metrics.nav.right <= metrics.viewport, `bottom nav clipped at ${width}px`);
    if (width === 320) assert.ok(metrics.search.top < 700, "primary search must appear near the top on small screens");
  }
  const search = page.locator("#global-search");
  await search.fill("flights");
  await page.waitForTimeout(50);
  const flight = page.locator("#search-results a").filter({ hasText: "Flights" }).first();
  assert.equal(await flight.getAttribute("href"), "/#flights");
  assert.match(await flight.innerText(), /ACTIVE/);
  await search.fill("hotels");
  const hotel = page.locator("#search-results a").filter({ hasText: "Hotels" }).first();
  assert.equal(await hotel.getAttribute("href"), "/#hotels");
  assert.match(await hotel.innerText(), /IN PROGRESS/, "inactive hotel booking must never appear live");
  await search.fill("no-such-module");
  assert.match(await page.locator("#search-results").innerText(), /No matching module/);
  await page.locator("#search-clear").click();
  assert.equal(await search.inputValue(), "");
  await page.locator("#bottom-account").click();
  assert.match(await page.locator("#account-notice").innerText(), /does not invent a new account route/);
  console.log("Step 5.5 mobile-first prototype passed 320/360/390/tablet/desktop layout, five-item navigation, real-route search mapping and inactive-service disclosure.");
} finally {
  await browser.close();
}
