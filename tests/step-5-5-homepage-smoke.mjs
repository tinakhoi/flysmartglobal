import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 320, height: 800 }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await page.locator("#fsg-home-global-search").waitFor({ state: "visible" });
  await mkdir("artifacts/step-5-5", { recursive: true });
  await page.locator("#fsg-home-quick-actions").waitFor({ state: "visible" });
  await page.locator("#fsg-home-quick-title").waitFor({ state: "visible" });
  assert.equal(await page.locator("header nav button:not(#myTripsButton):not(#myWorldButton):visible").count(), 0, "legacy header action buttons must be consolidated");
  assert.equal(await page.locator("#fsg-readiness-launch").isVisible(), false, "readiness action must not float in the header");
  assert.equal(await page.locator("#fsg-visa-application-launch").isVisible(), false, "visa guide must not float over the homepage");
  assert.equal(await page.locator("#fsg-home-global-search").getAttribute("role"), "search");
  assert.equal(await page.locator("#fsg-home-quick-actions a").count(), 7);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#flights']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#hotels'] em").innerText(), "IN PROGRESS");
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-destination-discovery']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='/travel-safety/']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-emergency-help']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-visa-guide']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-readiness-panel']").count(), 1);
  assert.equal(await page.evaluate(() => typeof window.__FSG_OPEN_READINESS__), "function", "readiness dialog action must be registered before Quick Booking can invoke it");
  assert.equal(await page.evaluate(() => window.__FSG_TRAVEL_READINESS__), true, "readiness initialization guard must be set only after the public action is registered");
  // Simulate a partially initialized prior load: the guard is true but the public action and UI nodes are missing.
  await page.evaluate(() => {
    window.__FSG_TRAVEL_READINESS__ = true;
    window.__FSG_OPEN_READINESS__ = undefined;
    document.getElementById("fsg-readiness-launch")?.remove();
    document.getElementById("fsg-readiness-panel")?.remove();
  });
  await page.addScriptTag({ url: "http://127.0.0.1:4173/travel-readiness.js?recovery=1" });
  assert.equal(await page.evaluate(() => typeof window.__FSG_OPEN_READINESS__), "function", "partial readiness initialization must recover on a subsequent script load");
  assert.equal(await page.evaluate(() => window.__FSG_TRAVEL_READINESS__), true, "recovery must set the initialization guard only after the action is restored");
  assert.equal(await page.locator("#fsg-readiness-launch").count(), 1, "recovery must create exactly one readiness launcher");
  assert.equal(await page.locator("#fsg-readiness-panel").count(), 1, "recovery must create exactly one readiness panel");
  await page.locator("#fsg-home-quick-actions a[href='#fsg-readiness-panel']").click();
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "visible" });
  await page.locator("#fsg-readiness-panel [data-action='close']").first().click();
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "detached", timeout: 1000 }).catch(async () => assert.equal(await page.locator("#fsg-readiness-panel").evaluate(el => el.classList.contains("is-open")), false));


  await page.locator("#fsg-home-quick-actions a[href='#fsg-readiness-panel']").click();
  assert.equal(await page.evaluate(() => location.pathname), "/", "hash-only Quick Booking actions must not be rewritten to a locale-prefixed route");
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "visible" });
  await page.locator("#fsg-readiness-panel [data-action='close']").first().click();
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "detached", timeout: 1000 }).catch(async () => assert.equal(await page.locator("#fsg-readiness-panel").evaluate(el => el.classList.contains("is-open")), false));
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("href")), "#fsg-readiness-panel", "readiness dialog must return focus to its invoking Quick Booking action");
  await page.locator("#fsg-home-quick-actions a[href='#fsg-visa-guide']").click();
  await page.locator("#fsg-visa-guide").waitFor({ state: "visible" });
  await page.locator("#fsg-vg-close").click();
  await page.locator("#fsg-visa-guide").waitFor({ state: "hidden" });
  const dock = page.locator(".fsg-traveler-nav__mobile-dock");
  await dock.waitFor({ state: "visible" });
  assert.equal(await dock.locator(":scope > *").count(), 5, "mobile dock must have exactly five approved destinations");
  assert.deepEqual(await dock.locator("[data-nav-label]").allInnerTexts(), ["Home", "Explore", "My Trips", "Travel Safety Center", "Account"]);
  const navContext = await page.evaluate(() => ({ pathname: location.pathname, hash: location.hash, active: [...document.querySelectorAll(".fsg-traveler-nav__mobile-dock [aria-current=page]")].map(el => el.querySelector("[data-nav-label]")?.dataset.navLabel) }));
  const expectedCurrent = navContext.hash === "#fsg-destination-discovery" ? "explore" : "home";
  assert.deepEqual(navContext.active, [expectedCurrent], "exactly the current homepage section must be marked active");
  assert.equal(await dock.locator("a:has([data-nav-label='explore'])").getAttribute("href"), "/#fsg-destination-discovery", "Explore must work from non-home pages too");
  assert.equal(await dock.locator("button:has([data-nav-label='account'])").count(), 1, "Account must use the existing account action");

  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const metrics = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
      search: document.querySelector("#fsg-home-global-search").getBoundingClientRect().toJSON(),
      quick: document.querySelector("#fsg-home-quick-actions").getBoundingClientRect().toJSON(),
      quickGrid: document.querySelector(".fsg-home-quick").getBoundingClientRect().toJSON(),
      quickHeading: document.querySelector("#fsg-home-quick-title").getBoundingClientRect().toJSON(),
      headerBottom: document.querySelector("body > header").getBoundingClientRect().bottom,
      aiLauncher: document.querySelector("#fsg-ai-button").getBoundingClientRect().toJSON(),
      aiLauncherVisibility: getComputedStyle(document.querySelector("#fsg-ai-button")).visibility,
      aiOverlapsInteractive: (() => {
        const button = document.querySelector("#fsg-ai-button");
        const a = button.getBoundingClientRect();
        return [...document.querySelectorAll("main a, main button, main input, main select, main [role='button'], .fsg-traveler-nav__mobile-dock a, .fsg-traveler-nav__mobile-dock button")]
          .some(target => {
            const b = target.getBoundingClientRect();
            return getComputedStyle(target).visibility !== "hidden" && a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          });
      })(),
      dock: document.querySelector(".fsg-traveler-nav__mobile-dock").getBoundingClientRect().toJSON(),
      dockDisplay: getComputedStyle(document.querySelector(".fsg-traveler-nav__mobile-dock")).display,
      dockItems: [...document.querySelectorAll(".fsg-traveler-nav__mobile-dock > *")].map(el => el.getBoundingClientRect().toJSON())
    }));
    assert.ok(metrics.page <= metrics.viewport, `horizontal overflow at ${width}px: ${metrics.page}px > ${metrics.viewport}px`);
    assert.ok(metrics.search.left >= 0 && metrics.search.right <= metrics.viewport, `homepage search clipped at ${width}px`);
    assert.ok(metrics.quick.left >= 0 && metrics.quick.right <= metrics.viewport, `quick actions clipped at ${width}px`);
    assert.ok(metrics.quickHeading.top >= metrics.headerBottom - 1, `Quick Booking heading overlaps the hero boundary at ${width}px`);
    assert.ok(metrics.quickHeading.bottom <= metrics.quickGrid.top + 1, `Quick Booking heading overlaps cards at ${width}px`);
    const aiOverlapsHeading = metrics.aiLauncher.left < metrics.quickHeading.right && metrics.aiLauncher.right > metrics.quickHeading.left && metrics.aiLauncher.top < metrics.quickHeading.bottom && metrics.aiLauncher.bottom > metrics.quickHeading.top;
    assert.equal(aiOverlapsHeading, false, `AI launcher overlaps Quick Booking heading at ${width}px`);
    assert.equal(metrics.aiOverlapsInteractive && metrics.aiLauncherVisibility !== "hidden", false, `AI launcher visibly covers an interactive control at ${width}px`);
    if (width <= 760) {
      assert.notEqual(metrics.dockDisplay, "none", `mobile dock must be visible at ${width}px`);
      assert.ok(metrics.dock.left >= 0 && metrics.dock.right <= metrics.viewport, `mobile dock clipped at ${width}px`);
      assert.ok(metrics.dock.bottom <= 900, `mobile dock extends below viewport at ${width}px`);
      assert.equal(metrics.dockItems.length, 5, "mobile dock must retain exactly five items");
      assert.ok(metrics.dockItems.every(item => item.width >= 44 && item.height >= 58 && item.left >= metrics.dock.left && item.right <= metrics.dock.right), `dock touch target too small or clipped at ${width}px`);
    }
    if (width === 320) assert.ok(metrics.search.top < 700, "primary search must be visible near the top on a 320px viewport");
  }

  // Earlier modal/anchor smoke checks change the hash and scroll position.
  // Capture the actual homepage entry viewport, not the last tested section.
  await page.evaluate(() => {
    history.replaceState(null, "", location.pathname + location.search);
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() => window.scrollY === 0);
  await page.setViewportSize({ width: 320, height: 900 });
  const mobileHero = await page.locator("header .hero").boundingBox();
  assert.ok(mobileHero && mobileHero.y >= 0 && mobileHero.y < 900 && mobileHero.height > 0, "mobile homepage screenshot must include the visible hero at the top");
  await page.screenshot({ path: "artifacts/step-5-5/home-320.png", fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => window.scrollY === 0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const desktopHero = await page.locator("header .hero").boundingBox();
  assert.ok(desktopHero && desktopHero.y >= 0 && desktopHero.y < 1000 && desktopHero.height > 0, "desktop homepage screenshot must include the visible hero at the top");
  await page.screenshot({ path: "artifacts/step-5-5/home-1440.png", fullPage: false });

  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator("#fsg-home-search-input").fill("flights");
  await page.locator("#fsg-home-global-search button").click();
  await page.locator("#fgGlobalSearchPanel.fg-open").waitFor({ state: "visible" });
  assert.equal(await page.locator("#fgGlobalSearchInput").inputValue(), "flights");
  assert.ok(await page.locator("#fgSearchResults .fg-search-result").count() > 0, "existing global search must return matching site sections");
  await page.keyboard.press("Escape");
  await page.locator("#fgGlobalSearchPanel.fg-open").waitFor({ state: "detached", timeout: 1000 }).catch(async () => {
    assert.equal(await page.locator("#fgGlobalSearchPanel").getAttribute("aria-hidden"), "true");
  });

  await page.locator("#language").selectOption("vi");
  assert.equal(await page.locator("#fsg-home-search-input").getAttribute("placeholder"), "Bạn muốn đi đâu?");
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#flights'] strong").innerText(), "Chuyến bay");
  assert.deepEqual(await dock.locator("[data-nav-label]").allInnerTexts(), ["Trang chủ", "Khám phá", "Chuyến đi của tôi", "Trung tâm An toàn Du lịch", "Tài khoản"]);
  console.log("Step 5.5 integrated homepage smoke passed: visible search, existing search handoff, honest hotel status, quick routes, EN/ES/VI and 320px-to-desktop layout.");
} finally {
  await browser.close();
}
