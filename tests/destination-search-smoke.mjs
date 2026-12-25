import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(15000);
const pageErrors = [];
const weatherRequests = [];
page.on("pageerror", error => pageErrors.push(error.message));
async function openGlobalSearch() {
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("fsg:open-global-search")));
  await page.waitForFunction(() => document.querySelector("#fgGlobalSearchPanel")?.getAttribute("aria-hidden") === "false");
}

const places = [
  { id: 1, name: "Kyoto", latitude: 35.0116, longitude: 135.7681, country: "Japan", country_code: "JP", admin1: "Kyoto Prefecture", timezone: "Asia/Tokyo", feature_code: "PPLC" },
  { id: 2, name: "Kyoto", latitude: 36.0652, longitude: 136.2216, country: "Japan", country_code: "JP", admin1: "Fukui", timezone: "Asia/Tokyo", feature_code: "PPL" },
  { id: 3, name: "Mexico City", latitude: 19.4326, longitude: -99.1332, country: "Mexico", country_code: "MX", admin1: "Mexico City", timezone: "America/Mexico_City", feature_code: "PPLC" }
];

await page.route("https://geocoding-api.open-meteo.com/v1/search**", async route => {
  const query = new URL(route.request().url()).searchParams.get("name") || "";
  if (/oslo/i.test(query)) {
    await new Promise(resolve => setTimeout(resolve, 700));
    try { await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: places.slice(0, 2) }) }); } catch {}
    return;
  }
  if (/failure/i.test(query)) {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "temporarily unavailable" }) });
    return;
  }
  const selected = /no-such-city/i.test(query) ? [] : (/mex|méx/i.test(query) ? [places[2]] : places.slice(0, 2));
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: selected }) });
});
await page.route("https://api.open-meteo.com/v1/forecast**", async route => {
  const url = new URL(route.request().url());
  weatherRequests.push({ latitude: url.searchParams.get("latitude"), longitude: url.searchParams.get("longitude") });
  await route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({
      current: { temperature_2m: 18, apparent_temperature: 17, relative_humidity_2m: 60, wind_speed_10m: 8, weather_code: 1 },
      daily: { time: ["2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28"], weather_code: [1,2,3,0,1], temperature_2m_max: [20,21,19,18,20], temperature_2m_min: [12,13,11,10,12] }
    })
  });
});

try {
  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  assert.ok(response && response.ok(), "Homepage must load");
  const mainInput = page.locator("#fsg-dd-input");
  const mainResult = page.locator("#fsg-dd-result");

  // Main destination search must disambiguate same-name cities instead of silently taking the first.
  await mainInput.fill("Kyoto");
  await mainInput.press("Enter");
  const mainOptions = page.locator("#fsg-destination-list-main [role=option]");
  await mainOptions.first().waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await mainOptions.count(), 2, "Ambiguous city names must show separate candidates");
  assert.equal((await mainResult.textContent()).trim(), "Enter a destination to build your discovery guide.", "An unselected query must not be treated as a confirmed destination");

  // Keyboard selection must commit a canonical city/country and pass coordinates to downstream tools.
  await mainInput.focus();
  const kyotoWeatherRequest = page.waitForRequest(request => request.url().startsWith("https://api.open-meteo.com/v1/forecast"), { timeout: 15000 });
  await mainInput.press("ArrowDown");
  await mainInput.press("Enter");
  const kyotoWeather = new URL((await kyotoWeatherRequest).url());
  assert.equal(kyotoWeather.searchParams.get("latitude"), "35.0116", "Weather must use the selected Kyoto latitude");
  assert.equal(kyotoWeather.searchParams.get("longitude"), "135.7681", "Weather must use the selected Kyoto longitude");
  await page.waitForFunction(() => document.querySelector("#fsg-dd-result")?.textContent.includes("Kyoto, Kyoto Prefecture, Japan"));
  await page.waitForFunction(() => document.querySelector("#fsg-destination-dashboard")?.textContent.includes("Kyoto, Kyoto Prefecture, Japan"));
  await page.waitForFunction(() => document.querySelector("#fsg-destination-local-time")?.textContent.includes("Asia/Tokyo"));
  assert.equal(await mainInput.inputValue(), "Kyoto, Kyoto Prefecture, Japan");

  // The weather dashboard's own city search must use the same disambiguation and selection source.
  const dashboardInput = page.locator("#fsg-ddash-query");
  await dashboardInput.fill("México");
  await dashboardInput.press("Enter");
  const dashboardOption = page.locator("#fsg-destination-list-dashboard [role=option]").first();
  await dashboardOption.waitFor({ state: "visible", timeout: 10000 });
  const mexicoWeatherRequest = page.waitForRequest(request => request.url().startsWith("https://api.open-meteo.com/v1/forecast"));
  await dashboardOption.click();
  const mexicoWeather = new URL((await mexicoWeatherRequest).url());
  assert.equal(mexicoWeather.searchParams.get("latitude"), "19.4326", "Dashboard weather must use the selected Mexico City latitude");
  assert.equal(mexicoWeather.searchParams.get("longitude"), "-99.1332", "Dashboard weather must use the selected Mexico City longitude");
  assert.equal(await mainInput.inputValue(), "Mexico City, Mexico");
  await page.waitForFunction(() => document.querySelector("#fsg-destination-local-time")?.textContent.includes("America/Mexico_City"));

  // Global Search must return live destination candidates and route the selected destination to the same source of truth.
  await openGlobalSearch();
  const globalInput = page.locator("#fgGlobalSearchInput");
  await globalInput.fill("Kyoto");
  const globalCandidate = page.locator(".fg-destination-results .fsg-destination-option").first();
  await globalCandidate.waitFor({ state: "visible", timeout: 10000 });
  assert.match(await globalCandidate.textContent(), /Kyoto.*Japan/);
  await globalInput.press("ArrowDown");
  assert.ok(await globalInput.getAttribute("aria-activedescendant"), "Global Search arrow navigation must expose the active option");
  assert.equal(await globalCandidate.getAttribute("aria-selected"), "true", "The active Global Search destination must be announced as selected");
  await globalInput.press("Enter");
  await page.waitForFunction(() => document.querySelector("#fgGlobalSearchPanel")?.getAttribute("aria-hidden") === "true");
  assert.equal(await page.locator("#fgGlobalSearchButton").getAttribute("aria-expanded"), "false");
  assert.equal(await mainInput.inputValue(), "Kyoto, Kyoto Prefecture, Japan");
  await page.waitForFunction(() => document.querySelector("#fsg-destination-local-time")?.textContent.includes("Asia/Tokyo"));

  // Empty results and provider failures must be communicated, not silently blank.
  await openGlobalSearch();
  await globalInput.fill("no-such-city");
  await page.getByText("No matching cities found. Try adding the country.").waitFor({ state: "visible" });
  await globalInput.fill("Failure");
  await page.getByText("Destination search is temporarily unavailable. Try again shortly.").waitFor({ state: "visible" });

  // A slow old response must not reappear after the user clears the query.
  const staleRequest = page.waitForRequest(request => request.url().includes("name=Oslo"), { timeout: 15000 });
  await globalInput.fill("Oslo");
  await staleRequest;
  await globalInput.fill("");
  await page.waitForTimeout(850);
  assert.equal(await page.locator(".fg-destination-results").count(), 0, "Clearing Global Search must cancel stale destination results");
  assert.equal(await globalInput.getAttribute("aria-expanded"), "false");

  // Modal keyboard and focus behavior.
  assert.equal(await page.locator("#fgGlobalSearchPanel").getAttribute("aria-hidden"), "false");
  await globalInput.press("Escape");
  await page.waitForFunction(() => document.querySelector("#fgGlobalSearchPanel")?.getAttribute("aria-hidden") === "true");

  assert.deepEqual(pageErrors, [], "No uncaught browser errors should occur during destination search");
  console.log(JSON.stringify({ destinationCandidates: 2, selectedCity: await mainInput.inputValue(), weatherCoordinates: weatherRequests, globalSearch: "passed", keyboard: "passed", staleResults: "blocked", errorStates: "passed", pageErrors }));
} finally {
  await browser.close();
}
