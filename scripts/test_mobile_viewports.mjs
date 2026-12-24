import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const artifactDir = resolve(root, "artifacts/mobile-viewports");
await mkdir(artifactDir, { recursive: true });
const server = spawn("python3", ["-m", "http.server", "4173", "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" });
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { const response = await fetch("http://127.0.0.1:4173/"); ready = response.ok; if (ready) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, "local static test server did not start");
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ isMobile: true, hasTouch: true, deviceScaleFactor: 1, viewport: { width: 375, height: 844 } });
  const page = await context.newPage();
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    return route.abort();
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("http://127.0.0.1:4173/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".fsg-traveler-nav__mobile-dock", { timeout: 20000 });
  await page.waitForSelector(".fsg-global-search-home", { timeout: 10000 });
  await page.waitForTimeout(500);
  const essentialOnly = page.locator("#fsg-consent-reject");
  if (await essentialOnly.isVisible()) await essentialOnly.click();

  for (const width of [320, 360, 375, 390, 414, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(100);
    const metrics = await page.evaluate(() => {
      const rect = element => {
        const r = element.getBoundingClientRect();
        return { left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height };
      };
      const dock = document.querySelector(".fsg-traveler-nav__mobile-dock");
      const ai = document.getElementById("fsg-ai-button");
      const search = document.querySelector(".fsg-global-search-home");
      const grid = document.querySelector(".fsg-service-discovery-grid");
      return {
        viewport:window.innerWidth,
        documentWidth:document.documentElement.scrollWidth,
        bodyWidth:document.body.scrollWidth,
        dockItems:dock ? dock.querySelectorAll(".fsg-traveler-nav__item").length : 0,
        dock:dock ? rect(dock) : null,
        ai:ai ? { ...rect(ai),display:getComputedStyle(ai).display } : null,
        search:search ? rect(search) : null,
        columns:grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
        tiles:[...document.querySelectorAll(".fsg-service-tile")].map(rect)
      };
    });
    assert.equal(metrics.viewport, width);
    assert.ok(metrics.documentWidth <= width + 1, width + "px document horizontal overflow: " + metrics.documentWidth);
    assert.ok(metrics.bodyWidth <= width + 1, width + "px body horizontal overflow: " + metrics.bodyWidth);
    assert.equal(metrics.dockItems, 5, width + "px dock must have five primary items");
    assert.ok(metrics.dock.left >= 0 && metrics.dock.right <= width + 1 && metrics.dock.bottom <= 844 + 1, width + "px dock is clipped");
    assert.ok(metrics.ai.display !== "none" && metrics.ai.width >= 44 && metrics.ai.height >= 44, width + "px AI launcher is not touch-friendly");
    assert.ok(metrics.ai.bottom < metrics.dock.top - 4, width + "px AI launcher overlaps bottom dock");
    assert.ok(metrics.search.left >= 0 && metrics.search.right <= width + 1, width + "px global search is clipped");
    assert.equal(metrics.columns, 2, width + "px service category grid should remain two columns");
    assert.equal(metrics.tiles.length, 12, "homepage should render twelve service categories");
    for (const tile of metrics.tiles) assert.ok(tile.left >= 0 && tile.right <= width + 1, width + "px service card is clipped");
    await page.screenshot({ path: resolve(artifactDir, "mobile-" + width + ".png") });
    await page.locator("#fsg-service-discovery-title").scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(artifactDir, "services-" + width + ".png") });
  }

  for (const width of [768, 820, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    const metrics = await page.evaluate(() => ({
      viewport:window.innerWidth,
      documentWidth:document.documentElement.scrollWidth,
      bodyWidth:document.body.scrollWidth,
      mobileDockDisplay:getComputedStyle(document.querySelector(".fsg-traveler-nav__mobile-dock")).display,
      desktopNavDisplay:getComputedStyle(document.querySelector(".fsg-traveler-nav__bar")).display,
      globalSearchPanelDisplay:getComputedStyle(document.querySelector(".fsg-global-search-home")).display,
      serviceTiles:document.querySelectorAll(".fsg-service-tile").length
    }));
    assert.equal(metrics.viewport,width);
    assert.ok(metrics.documentWidth<=width+1,width+"px desktop/tablet document overflow: "+metrics.documentWidth);
    assert.ok(metrics.bodyWidth<=width+1,width+"px desktop/tablet body overflow: "+metrics.bodyWidth);
    assert.equal(metrics.mobileDockDisplay,"none",width+"px should use desktop/tablet navigation, not the mobile dock");
    assert.notEqual(metrics.desktopNavDisplay,"none",width+"px desktop navigation should remain visible");
    assert.notEqual(metrics.globalSearchPanelDisplay,"none",width+"px global search panel should remain available");
    assert.equal(metrics.serviceTiles,12);
    await page.screenshot({path:resolve(artifactDir,"desktop-"+width+".png")});
  }

  await page.setViewportSize({ width: 375, height: 844 });
  await page.waitForTimeout(100);
  await page.selectOption("#language", "es");
  assert.equal((await page.locator("#fsg-service-flights-title").textContent()).trim(), "Vuelos");
  assert.equal(await page.locator("#fsg-global-search-home-lang").inputValue(), "es");
  assert.ok((await page.locator("#liveTrackerTitle").textContent()).includes("Mapa de aeronaves en vivo (proveedor externo)"));
  await page.waitForFunction(() => document.getElementById("liveGuideTitle")?.textContent.includes("Cómo usar el mapa de aeronaves de terceros"));
  assert.equal((await page.locator("#liveGuideTitle").textContent()).trim(), "Cómo usar el mapa de aeronaves de terceros");
  await page.selectOption("#language", "vi");
  assert.equal((await page.locator("#fsg-service-flights-title").textContent()).trim(), "Chuyến bay");
  assert.equal(await page.locator("#fsg-global-search-home-lang").inputValue(), "vi");
  assert.ok((await page.locator("#liveTrackerTitle").textContent()).includes("Bản đồ máy bay trực tiếp từ nhà cung cấp bên thứ ba"));
  await page.waitForFunction(() => document.getElementById("liveGuideTitle")?.textContent.includes("Cách sử dụng bản đồ máy bay của bên thứ ba"));
  assert.equal((await page.locator("#liveGuideTitle").textContent()).trim(), "Cách sử dụng bản đồ máy bay của bên thứ ba");
  await page.selectOption("#language", "en");
  assert.ok((await page.locator("#liveTrackerTitle").textContent()).includes("Third-Party Live Aircraft Map"));
  await page.waitForFunction(() => document.getElementById("liveGuideTitle")?.textContent.includes("How to use the third-party aircraft map"));

  const moreTrigger = page.locator("#fsg-traveler-nav-more-trigger-mobile");
  await moreTrigger.click();
  const categoryMenu = page.locator("#fsg-traveler-nav-more-menu-mobile");
  assert.ok(await categoryMenu.isVisible(), "mobile category menu must open");
  assert.equal(await categoryMenu.locator(".fsg-nav-menu-group").count(), 9, "all nine primary travel categories must be present");
  assert.equal((await categoryMenu.locator(".fsg-nav-menu-group").nth(5).locator("h3").textContent()).trim().replace(/^💳/, ""), "Money & Payments");
  assert.equal((await categoryMenu.locator('[data-nav-key="flexible"] small').textContent()).trim(), "Integration in progress");
  await page.selectOption("#language", "es");
  assert.equal((await categoryMenu.locator(".fsg-nav-menu-group").nth(5).locator("h3").textContent()).trim().replace(/^💳/, ""), "Dinero y pagos");
  assert.equal((await categoryMenu.locator('[data-nav-key="flexible"] small').textContent()).trim(), "Integración en curso");
  await categoryMenu.locator('a[href="#fsg-destination-discovery"]').first().click();
  assert.ok(!(await page.locator(".fsg-traveler-nav__mobile-more").evaluate(el => el.classList.contains("is-open"))), "following a category link must close the menu");
  await page.selectOption("#language", "en");

  await page.locator("#fsg-open-my-world-discovery").click();
  assert.equal(await page.locator("#fsg-my-world").getAttribute("aria-hidden"), "false");
  assert.ok(await page.locator("body").evaluate(el => el.classList.contains("fsg-modal-open")));
  await page.locator("#fsg-my-world-close").focus();
  const lastWorldControl = await page.locator('#fsg-my-world button:visible, #fsg-my-world input:visible, #fsg-my-world select:visible, #fsg-my-world textarea:visible, #fsg-my-world a[href]:visible').last().getAttribute("id");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), lastWorldControl, "My World must contain Shift+Tab within the dialog");
  await page.locator("#fsg-my-world-close").click();
  assert.equal(await page.locator("#fsg-my-world").getAttribute("aria-hidden"), "true");
  assert.ok(!(await page.locator("body").evaluate(el => el.classList.contains("fsg-modal-open"))));

  await page.locator('.fsg-traveler-nav__mobile-dock > .fsg-traveler-nav__item[data-nav-action="trips"]').click();
  assert.equal(await page.locator("#fsg-my-trips").getAttribute("aria-hidden"), "false");
  const tripFocusable = page.locator('#fsg-my-trips button:visible, #fsg-my-trips input:visible, #fsg-my-trips select:visible, #fsg-my-trips textarea:visible, #fsg-my-trips a[href]:visible');
  const firstTripControl = tripFocusable.first();
  const lastTripControl = await tripFocusable.last().getAttribute("id");
  await firstTripControl.focus();
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), lastTripControl, "My Trip must wrap Shift+Tab from its first control to its last control");
  await page.locator("#fsg-trip-origin").fill("Mexico City");
  await page.locator("#fsg-trip-destination").fill("Paris");
  await page.locator("#fsg-trip-booking-reference").fill("FSG-TEST-123");
  await page.locator("#fsg-trip-save").click();
  assert.ok((await page.locator(".fsg-trip-booking-reference").first().textContent()).includes("FSG-TEST-123"));
  await page.locator("#fsg-my-trips-close").click();
  assert.equal(await page.locator("#fsg-my-trips").getAttribute("aria-hidden"), "true");

  await page.locator("#fsg-ai-button").click();
  assert.equal(await page.locator("#fsg-ai-panel").getAttribute("aria-hidden"), "false");
  await page.locator("#fsg-ai-close").focus();
  const lastAiControl = await page.locator('#fsg-ai-panel button:visible, #fsg-ai-panel input:visible, #fsg-ai-panel select:visible, #fsg-ai-panel textarea:visible, #fsg-ai-panel a[href]:visible').last().getAttribute("id");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), lastAiControl, "AI Assistant must contain Shift+Tab within the dialog");
  await page.locator("#fsg-ai-close").click();
  assert.equal(await page.locator("#fsg-ai-panel").getAttribute("aria-hidden"), "true");

  const accountNav = page.locator('.fsg-traveler-nav__mobile-dock [data-nav-action="account"]');
  await accountNav.click();
  await page.waitForFunction(() => document.getElementById("fsg-account-panel")?.getAttribute("aria-hidden") === "false");
  assert.equal(await page.locator("#fsg-account-panel").getAttribute("role"), "dialog");
  assert.equal(await page.locator("#fsg-account-panel").getAttribute("aria-modal"), "true");
  assert.ok(await page.locator("body").evaluate(el => el.classList.contains("fsg-modal-open")));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("fsg-account-panel")?.getAttribute("aria-hidden") === "true");
  assert.ok(!(await page.locator("body").evaluate(el => el.classList.contains("fsg-modal-open"))));
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.navAction), "account", "closing Account must restore focus to the dock trigger");

  const safetyPlannerButton = page.locator("#fsg-rescue-button");
  await safetyPlannerButton.scrollIntoViewIfNeeded();
  await safetyPlannerButton.click();
  await page.waitForFunction(() => document.getElementById("fsg-rescue-panel")?.getAttribute("aria-hidden") === "false");
  assert.equal(await page.locator("#fsg-rescue-panel").getAttribute("role"), "dialog");
  assert.equal(await page.locator("#fsg-rescue-panel").getAttribute("aria-modal"), "true");
  const lastSafetyControl = await page.locator('#fsg-rescue-panel button:visible, #fsg-rescue-panel input:visible, #fsg-rescue-panel select:visible, #fsg-rescue-panel textarea:visible, #fsg-rescue-panel a[href]:visible').last().getAttribute("id");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), lastSafetyControl, "Safety Planner must wrap Shift+Tab to its last visible control");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("fsg-rescue-panel")?.getAttribute("aria-hidden") === "true");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "fsg-rescue-button", "closing Safety Planner must restore focus to its trigger");

  assert.deepEqual(pageErrors.filter(message => /fsg-world|fsg-trip|fsg-ai|fsg-account|fsg-rescue/.test(message)), [], "mobile interactions produced module errors");
  console.log("PASS: responsive browser checks at 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280 and 1440px; My World, My Trip, booking reference, language switching and AI dialog interactions.");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
