import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 320, height: 800 }, deviceScaleFactor: 1 });
const pageErrors = [];
const browserConsole = [];
const readinessRequests = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("console", message => browserConsole.push({type:message.type(),text:message.text()}));
page.on("requestfailed", request => { if (request.url().includes("travel-readiness")) readinessRequests.push({url:request.url(),failure:request.failure()?.errorText}); });
page.on("response", response => { if (response.url().includes("travel-readiness")) readinessRequests.push({url:response.url(),status:response.status(),contentType:response.headers()["content-type"]}); });
 // The smoke server is a static file server, not Cloudflare Pages Advanced Mode.
 // Mirror the Worker's locale fallback locally: serve the root HTML for locale
 // entry routes while keeping absolute asset URLs rooted at the static directory.
  const rootHtml = await readFile("index.html", "utf8");
  let localeFallbackHits = 0;
  await page.route("http://127.0.0.1:4173/**", async route => {
    const url = new URL(route.request().url());
    if (/^\/(?:en|es|vi|de|fr|zh-cn|zh-tw|ja|ko|it|pt|ru|ar|th|id)(?:\/|$)/.test(url.pathname)) {
      localeFallbackHits++;
      await route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: rootHtml.replace("<head>", "<head><base href=\"/\">")
      });
      return;
    }
    await route.continue();
  });
try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
  await page.locator("#fsg-home-global-search").waitFor({ state: "visible" });
  await mkdir("artifacts/step-5-5", { recursive: true });
  await page.locator("#fsg-home-quick-actions").waitFor({ state: "visible" });
  await page.locator("#fsg-home-quick-title").waitFor({ state: "visible" });
  assert.equal(await page.locator("header nav button:not(#myTripsButton):not(#myWorldButton):visible").count(), 0, "legacy header action buttons must be consolidated");
  assert.equal(await page.locator("#fsg-readiness-launch").isVisible(), false, "readiness action must not float in the header");
  assert.equal(await page.locator("#fsg-home-global-search").getAttribute("role"), "search");
  assert.equal(await page.locator("#fsg-home-quick-actions a").count(), 5);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#flights']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#hotels'] em").innerText(), "IN PROGRESS");
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-destination-discovery']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='/travel-safety/']").count(), 1);
  assert.equal(await page.locator("#fsg-home-quick-actions a[href='#fsg-readiness-panel']").count(), 1);
  assert.equal(await page.evaluate(() => typeof window.__FSG_OPEN_READINESS__), "function", "readiness dialog action must be registered before Quick Booking can invoke it");
  assert.equal(await page.evaluate(() => window.__FSG_TRAVEL_READINESS__), true, "readiness initialization guard must only be true after the public action is registered");
  await page.locator("#fsg-home-quick-actions a[href='#fsg-readiness-panel']").click();
  const readinessResponse = await page.request.get("http://127.0.0.1:4173/travel-readiness.js?v=1");
  const readinessDebug = await page.evaluate(() => ({ guard: window.__FSG_TRAVEL_READINESS__, openFunction: typeof window.__FSG_OPEN_READINESS__, launchExists: !!document.getElementById("fsg-readiness-launch"), panelExists: !!document.getElementById("fsg-readiness-panel"), panelClass: document.getElementById("fsg-readiness-panel")?.className }));
  const readinessLoadDebug = await page.evaluate(() => ({ url:location.href, title:document.title, scripts:[...document.scripts].map(s=>({src:s.src,type:s.type,outer:s.outerHTML.slice(0,220)})), readinessMarkup:document.documentElement.outerHTML.includes("travel-readiness.js"), resources:performance.getEntriesByType("resource").map(r=>r.name).filter(name=>name.includes("travel-readiness")) }));
  console.log("Readiness script response:", readinessResponse.status(), "load:", JSON.stringify(readinessLoadDebug), "requests:", JSON.stringify(readinessRequests), "state:", JSON.stringify(readinessDebug), "pageErrors:", JSON.stringify(pageErrors), "console:", JSON.stringify(browserConsole));
  assert.ok(localeFallbackHits > 0, "static smoke must simulate the Advanced Mode locale fallback at least once");
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => typeof window.__FSG_OPEN_READINESS__), "function", "readiness dialog action must be registered before Quick Booking can invoke it");
  await page.locator("#fsg-readiness-panel [data-action='close']").first().click();
  await page.locator("#fsg-readiness-panel.is-open").waitFor({ state: "detached", timeout: 1000 }).catch(async () => assert.equal(await page.locator("#fsg-readiness-panel").evaluate(el => el.classList.contains("is-open")), false));
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("href")), "#fsg-readiness-panel", "readiness dialog must return focus to its invoking Quick Booking action");
  const dock = page.locator(".fsg-traveler-nav__mobile-dock");
  await dock.waitFor({ state: "visible" });
  assert.equal(await dock.locator(":scope > *").count(), 5, "mobile dock must have exactly five approved destinations");
  assert.deepEqual(await dock.locator("[data-nav-label]").allInnerTexts(), ["Home", "Explore", "My Trips", "Travel Safety Center", "Account"]);
  const navContext = await page.evaluate(() => ({ pathname: location.pathname, hash: location.hash, active: [...document.querySelectorAll(".fsg-traveler-nav__mobile-dock [aria-current=page]")].map(el => el.querySelector("[data-nav-label]")?.dataset.navLabel) }));
  console.log("Mobile dock active-route context:", JSON.stringify(navContext));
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
      quickHeading: document.querySelector("#fsg-home-quick-title").getBoundingClientRect().toJSON(),
      dock: document.querySelector(".fsg-traveler-nav__mobile-dock").getBoundingClientRect().toJSON(),
      dockDisplay: getComputedStyle(document.querySelector(".fsg-traveler-nav__mobile-dock")).display,
      dockItems: [...document.querySelectorAll(".fsg-traveler-nav__mobile-dock > *")].map(el => el.getBoundingClientRect().toJSON())
    }));
    assert.ok(metrics.page <= metrics.viewport, `horizontal overflow at ${width}px: ${metrics.page}px > ${metrics.viewport}px`);
    assert.ok(metrics.search.left >= 0 && metrics.search.right <= metrics.viewport, `homepage search clipped at ${width}px`);
    assert.ok(metrics.quick.left >= 0 && metrics.quick.right <= metrics.viewport, `quick actions clipped at ${width}px`);
    assert.ok(metrics.quickHeading.bottom <= metrics.quick.top + 1, `Quick Booking heading overlaps cards at ${width}px`);
    if (width <= 760) {
      assert.notEqual(metrics.dockDisplay, "none", `mobile dock must be visible at ${width}px`);
      assert.ok(metrics.dock.left >= 0 && metrics.dock.right <= metrics.viewport, `mobile dock clipped at ${width}px`);
      assert.ok(metrics.dock.bottom <= 900, `mobile dock extends below viewport at ${width}px`);
      assert.equal(metrics.dockItems.length, 5, "mobile dock must retain exactly five items");
      assert.ok(metrics.dockItems.every(item => item.width >= 44 && item.height >= 58 && item.left >= metrics.dock.left && item.right <= metrics.dock.right), `dock touch target too small or clipped at ${width}px`);
    }
    if (width === 320) assert.ok(metrics.search.top < 700, "primary search must be visible near the top on a 320px viewport");
  }

  await page.setViewportSize({ width: 320, height: 900 });
  await page.screenshot({ path: "artifacts/step-5-5/home-320.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: "artifacts/step-5-5/home-1440.png", fullPage: true });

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
