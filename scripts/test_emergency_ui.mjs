import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const server = spawn("python3", ["-m", "http.server", "4174", "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" });
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { const response = await fetch("http://127.0.0.1:4174/"); ready = response.ok; if (ready) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, "local static test server did not start");
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const pageErrors = [];
  let nearbyCalls = 0;
  let nearbyPayload = null;
  let geocodeRequestBody = null;
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    return route.abort();
  });
  await page.route("**/api/emergency/geocode", route => {
    geocodeRequestBody = route.request().postDataJSON();
    const results = /guadalajara/i.test(geocodeRequestBody.q || "") ? [
      { lat: 20.6597, lon: -103.3496, name: "Guadalajara", display_name: "Guadalajara, Jalisco, Mexico", country: "Mexico", country_code: "mx", location_type: "city", city: "Guadalajara", state: "Jalisco" }
    ] : [
      { lat: 0, lon: 0, name: "Mexico", display_name: "Mexico", country: "Mexico", country_code: "mx", location_type: "country" },
      { lat: 38.9467, lon: -91.947, name: "Mexico", display_name: "Mexico, Missouri, United States", country: "United States", country_code: "us", location_type: "city", city: "Mexico", state: "Missouri" },
      { lat: 19.4326, lon: -99.1332, name: "Ciudad de México", display_name: "Ciudad de México, Mexico", country: "Mexico", country_code: "mx", location_type: "city", city: "Ciudad de México", state: "Ciudad de México" }
    ];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, results }) });
  });
  await page.route("**/api/emergency/nearby", route => {
    nearbyCalls++;
    nearbyPayload = route.request().postDataJSON();
    return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, source: "test fixture", retrievedAt: "2026-12-24T12:00:00.000Z", places: [
        { name: "Hospital de prueba", lat: Number(nearbyPayload.lat) + 0.001, lon: Number(nearbyPayload.lon) - 0.001, addr: Number(nearbyPayload.lat) < 20 ? "Centro, Ciudad de México" : "Centro, Guadalajara", phone: "911", website: "", hours: "" }
      ] })
    });
  });
  const homePage = await context.newPage();
  await homePage.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    return route.abort();
  });
  await homePage.setViewportSize({ width: 390, height: 844 });
  await homePage.goto("http://127.0.0.1:4174/", { waitUntil: "domcontentloaded" });
  await homePage.waitForSelector("#language");
  await homePage.waitForFunction(() => document.querySelector('#fsg-traveler-nav .fsg-traveler-nav__mobile-dock a[data-nav-label="safety"]') !== null);
  await homePage.selectOption("#language", "vi");
  await homePage.waitForFunction(() => document.querySelector('#fsg-traveler-nav .fsg-traveler-nav__mobile-dock a[data-nav-label="safety"]')?.getAttribute("href") === "/travel-safety/?lang=vi");
  await homePage.locator("#fsg-consent-accept").click();
  await homePage.waitForSelector('#fsg-traveler-nav a[href^="/travel-safety/"]');
  assert.equal(await homePage.locator('#fsg-traveler-nav a[href^="/travel-safety/"]').getAttribute("href"), "/travel-safety/?lang=vi", "homepage Safety navigation must carry the selected Vietnamese locale");
  await Promise.all([
    homePage.waitForURL(url => { const parsed = new URL(url); return parsed.pathname === "/travel-safety/" && parsed.searchParams.get("lang") === "vi"; }, { waitUntil: "domcontentloaded" }),
    homePage.locator('#fsg-traveler-nav a[href^="/travel-safety/"]').click()
  ]);
  assert.equal(await homePage.locator("html").getAttribute("lang"), "vi", "opening Safety from the Vietnamese homepage must keep Vietnamese");
  await homePage.close();

  await page.goto("http://127.0.0.1:4174/travel-safety/?lang=vi", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#fsg-em-title");
  assert.equal(await page.locator("html").getAttribute("lang"), "vi");
  assert.equal(await page.locator("#language").inputValue(), "vi");
  assert.match(await page.locator("#fsg-ts-title").textContent(), /An toàn Du lịch Toàn cầu/);
  assert.equal((await page.locator("#fsg-em-title").textContent()).trim(), "Tìm dịch vụ khẩn cấp gần bạn");
  assert.match(await page.locator("#fsg-ts-back").textContent(), /Quay lại/);
  assert.equal(await page.evaluate(() => localStorage.getItem("fsg_language")), "vi", "explicit lang query must persist the chosen locale");
  await page.goto("http://127.0.0.1:4174/travel-safety/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#fsg-em-title");
  assert.equal(await page.locator("html").getAttribute("lang"), "vi", "saved Vietnamese preference must survive reopening without a query parameter");

  await page.selectOption("#language", "es");
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
  assert.equal((await page.locator("#fsg-em-title").textContent()).trim(), "Encuentra servicios de emergencia cerca de ti");
  assert.equal(await page.evaluate(() => localStorage.getItem("fsg_language")), "es");
  await page.selectOption("#language", "en");
  assert.equal((await page.locator("#fsg-em-title").textContent()).trim(), "Find Emergency Services Near You");
  await page.selectOption("#language", "vi");

  await page.locator("#fsg-em-query").fill("Mexico");
  await page.locator("#fsg-em-search").click();
  await page.waitForFunction(() => !document.getElementById("fsg-em-place-select").hidden);
  assert.equal(geocodeRequestBody.lang, "vi", "geocoder must receive the active Vietnamese locale");
  assert.equal(nearbyCalls, 0, "ambiguous geocoder results must not auto-select the first place");
  assert.match(await page.locator("#fsg-em-status").textContent(), /Có nhiều địa điểm trùng tên/);
  assert.equal(await page.locator("#fsg-em-place-select option").count(), 3, "one placeholder plus two city/address matches should be shown");
  assert.equal(await page.locator("#fsg-em-place-select option").evaluateAll(options => options.some(option => option.textContent.trim() === "Mexico")), false, "country-level results must be filtered from nearby-service location choices");
  await page.selectOption("#fsg-em-place-select", "1");
  await page.waitForSelector("#fsg-em-results .fsg-em-place");
  assert.equal(nearbyCalls, 1, "nearby services should load after the user selects a location");
  assert.equal(nearbyPayload.lang, "vi", "nearby lookup must receive the active Vietnamese locale");
  assert.match(await page.locator("#fsg-em-hotline").textContent(), /911/);
  assert.equal(await page.locator('#fsg-em-hotline a[href*="mexicocity.cdmx.gob.mx/e/emergency/?lang=vi"]').count(), 1, "Mexico City official emergency resource must follow the selected Vietnamese language");
  assert.match(await page.locator("#fsg-em-hotline").textContent(), /Thông tin chính thức về khẩn cấp và hỗ trợ du lịch tại Thành phố Mexico/);
  await page.locator("#fsg-em-query").fill("Guadalajara");
  await page.locator("#fsg-em-search").click();
  await page.waitForFunction(() => document.getElementById("fsg-em-query").value.includes("Guadalajara"));
  await page.waitForFunction(() => document.getElementById("fsg-em-hotline").textContent.includes("911") && !document.querySelector('#fsg-em-hotline a[href*="mexicocity.cdmx.gob.mx"]'));
  await page.waitForFunction(() => document.getElementById("fsg-em-results").textContent.includes("Hospital de prueba"));
  assert.equal(nearbyCalls, 2, "a second city lookup must refresh nearby services");
  assert.doesNotMatch(await page.locator("#fsg-em-hotline").textContent(), /Thông tin chính thức về khẩn cấp và hỗ trợ du lịch tại Thành phố Mexico/);
  assert.match(await page.locator("#fsg-em-results").textContent(), /Hospital de prueba/);
  assert.deepEqual(pageErrors, [], "Travel Safety page produced browser JavaScript errors");
  console.log("PASS: Travel Safety inherits EN/ES/VI preference, switches and persists languages, requires explicit selection for ambiguous places, and loads nearby services after selection.");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
