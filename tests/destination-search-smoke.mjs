import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrors = [];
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
  if (/networkfail/i.test(query)) {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "temporary failure" }) });
    return;
  }
  if (/slowtown/i.test(query)) await new Promise(resolve => setTimeout(resolve, 700));
  const selected = /mex|méx/i.test(query) ? [places[2]] : /atlantis|kyoto, france/i.test(query) ? [] : places.slice(0, 2);
  try {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: selected }) });
  } catch { /* The browser may have aborted a deliberately stale request. */ }
});
await page.route("https://api.open-meteo.com/v1/forecast**", async route => {
  const params = new URL(route.request().url()).searchParams;
  const latitude = Number(params.get("latitude"));
  if (latitude === 99) {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "temporary failure" }) });
    return;
  }
  if (latitude === 35.0116) await new Promise(resolve => setTimeout(resolve, 700));
  const temperature = latitude === 36.0652 ? 22 : 18;
  try {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        timezone: "Asia/Tokyo",
        current: { time: "2026-12-24T10:00", temperature_2m: temperature, apparent_temperature: temperature - 1, relative_humidity_2m: 60, wind_speed_10m: 8, weather_code: 1 },
        daily: { time: ["2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28"], weather_code: [1,2,3,0,1], temperature_2m_max: [20,21,19,18,20], temperature_2m_min: [12,13,11,10,12] }
      })
    });
  } catch { /* A superseded weather request may be aborted intentionally. */ }
});
const intelligenceCalls=[];
await page.route("**/api/destination/intelligence",async route=>{
  const payload=route.request().postDataJSON();intelligenceCalls.push(payload);
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,reply:"Kyoto destination research ("+payload.language+"): visit Fushimi Inari and the Higashiyama district. [1]",sources:[{title:"Kyoto Official Travel Guide",url:"https://kyoto.travel/en/",domain:"kyoto.travel",description:"Official destination information."}],sourceStatus:"web_evidence_found",aiStatus:"generated",language:payload.language,checkedAt:"2026-12-26T12:00:00.000Z"})});
});
await page.route("https://api.frankfurter.dev/v2/rate/**", async route => {
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ date: "2026-12-24", base: "USD", quote: "JPY", rate: 150.5 }) });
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
  await mainInput.press("ArrowDown");
  await mainInput.press("Enter");
  await page.waitForFunction(() => document.querySelector("#fsg-dd-result")?.textContent.includes("Kyoto, Kyoto Prefecture, Japan"));
  await page.locator("#fsg-dd-intelligence-answer").getByText(/Kyoto destination research/).waitFor({state:"visible"});
  assert.equal(intelligenceCalls.at(-1)?.destination,"Kyoto, Kyoto Prefecture, Japan","Destination discovery must query the canonical selected city");
  assert.equal(intelligenceCalls.at(-1)?.latitude,35.0116,"Destination intelligence must use the selected city's exact coordinates");
  assert.equal(intelligenceCalls.at(-1)?.longitude,135.7681,"Destination intelligence must use the selected city's exact coordinates");
  assert.equal(intelligenceCalls.at(-1)?.language,"en","Destination intelligence must use the selected language");
  assert.equal(await page.locator("#fsg-dd-intelligence a").first().getAttribute("href"),"https://kyoto.travel/en/","Destination results must show the underlying source link");
  assert.equal(await page.locator("#fsg-dd-intelligence a").first().getAttribute("data-fsg-translate"),"true","Destination source links must offer Google website translation in the selected language");
  await page.waitForFunction(() => document.querySelector("#fsg-destination-dashboard")?.textContent.includes("Kyoto, Kyoto Prefecture, Japan"));
  await page.waitForFunction(() => document.querySelector("#fsg-destination-local-time")?.textContent.includes("Asia/Tokyo"));
  assert.equal(await mainInput.inputValue(), "Kyoto, Kyoto Prefecture, Japan");

  // Destination Hub must show the provider's observation timestamp and timezone, not the visitor's device clock.
  await page.locator("#fsg-ddash-results").getByText(/Observation time: 2026-12-24T10:00/).waitFor({ state: "visible" });
  assert.match(await page.locator("#fsg-ddash-results").textContent(), /Source: Open-Meteo.*Asia\/Tokyo/);
  assert.equal(await page.locator("#fsg-fx-target").inputValue(), "JPY", "Destination currency must follow the selected destination");
  assert.equal(await page.locator(".fsg-dd-card").count(), 4, "Destination service groups must remain available");
  assert.match(await page.locator("#fsg-dd-disclosure").textContent(), /commission/i);
  await page.locator("#fsg-fx-convert").click();
  await page.locator("#fsg-fx-result").filter({ hasText: "2026-12-24" }).waitFor({ state: "visible" });
  await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
   await page.evaluate(()=>window.FSGSetLanguage("es",{navigate:false}));
  await page.locator("#fsg-dd-intelligence-answer").getByText(/Kyoto destination research \(es\)/).waitFor({state:"visible"});
  assert.equal(intelligenceCalls.at(-1)?.language,"es","Destination intelligence must refresh in Spanish");
  await page.locator("#fsg-ddash-results").getByText(/Hora de observación: 2026-12-24T10:00/).waitFor({ state: "visible" });
  assert.match(await page.locator("#fsg-ddash-results").textContent(), /Fuente: Open-Meteo.*Hora de observación/);
  await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
  await page.locator("#fsg-dd-intelligence-answer").getByText(/Kyoto destination research \(vi\)/).waitFor({state:"visible"});
  assert.equal(intelligenceCalls.at(-1)?.language,"vi","Destination intelligence must refresh in Vietnamese");
  await page.locator("#fsg-ddash-results").getByText(/Thời điểm quan trắc: 2026-12-24T10:00/).waitFor({ state: "visible" });
  assert.match(await page.locator("#fsg-ddash-results").textContent(), /Nguồn: Open-Meteo.*Thời điểm quan trắc/);
  await page.evaluate(()=>window.FSGSetLanguage("en",{navigate:false}));
  await page.locator("#fsg-ddash-results").getByText(/Observation time: 2026-12-24T10:00/).waitFor({ state: "visible" });

  // A later destination selection must win even when an earlier weather response arrives last.
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("fsg:destination-selected", { detail: { destination: "Slow City, Japan", latitude: 35.0116, longitude: 135.7681, timezone: "Asia/Tokyo" } }));
    setTimeout(() => window.dispatchEvent(new CustomEvent("fsg:destination-selected", { detail: { destination: "Fresh City, Japan", latitude: 36.0652, longitude: 136.2216, timezone: "Asia/Tokyo" } })), 50);
  });
  await page.locator("#fsg-ddash-results").getByText("Fresh City, Japan").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#fsg-ddash-results").getByText("22°C").waitFor({ state: "visible" });
  await page.waitForTimeout(800);
  assert.match(await page.locator("#fsg-ddash-results").textContent(), /Fresh City, Japan/);
  assert.doesNotMatch(await page.locator("#fsg-ddash-results").textContent(), /Slow City/);

  // Provider failure must not leave the previous destination's weather on screen.
  const failedWeatherResponse = page.waitForResponse(response => response.url().includes("api.open-meteo.com/v1/forecast") && response.status() === 503, { timeout: 10000 });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("fsg:destination-selected", { detail: { destination: "Unavailable City", latitude: 99, longitude: 0 } })));
  assert.equal((await failedWeatherResponse).status(), 503, "Weather provider failure fixture must be exercised");
  await page.locator("#fsg-ddash-status").filter({ hasText: /temporarily unavailable|no está disponible temporalmente|tạm thời chưa khả dụng/i }).waitFor({ state: "visible", timeout: 10000 });
  assert.equal((await page.locator("#fsg-ddash-results").textContent()).trim(), "", "Failed weather lookup must clear stale results");

  // Destination selection clears stale weather while the next city is being chosen.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("fsg:destination-selected", { detail: { destination: "Kyoto, Kyoto Prefecture, Japan", latitude: 35.0116, longitude: 135.7681, timezone: "Asia/Tokyo" } })));
  await page.waitForFunction(() => document.querySelector("#fsg-ddash-results")?.textContent.includes("Kyoto"));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("fsg:destination-cleared")));
  assert.equal((await page.locator("#fsg-ddash-results").textContent()).trim(), "");
  const activeDashboardLanguage = await page.locator("#language").inputValue();
  const chooseCityMessage = activeDashboardLanguage === "vi" ? /Chọn thành phố/ : activeDashboardLanguage === "es" ? /Elige una ciudad/ : /Choose a city/;
  assert.match(await page.locator("#fsg-ddash-status").textContent(), chooseCityMessage, "Cleared weather status must follow the currently selected EN/ES/VI language");

  // Dashboard search must disambiguate duplicate city names and preserve the exact selected result.
  const dashboardInput = page.locator("#fsg-ddash-query");
  await dashboardInput.fill("Kyoto");
  await dashboardInput.press("Enter");
  const dashboardOptions = page.locator("#fsg-destination-list-dashboard [role=option]");
  await dashboardOptions.first().waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await dashboardOptions.count(), 2, "Dashboard search must show ambiguous city candidates");
  await dashboardOptions.nth(1).click();
  assert.equal(await mainInput.inputValue(), "Kyoto, Fukui, Japan", "Selecting the second same-name city must preserve its exact region");
  await dashboardInput.press("Enter");
  assert.equal(await mainInput.inputValue(), "Kyoto, Fukui, Japan", "Submitting an already selected dashboard city must not geocode and replace it with the first match");

  // The dashboard search must continue to accept a qualified Mexico City result.
  await dashboardInput.fill("México");
  await dashboardInput.press("Enter");
  const dashboardOption = page.locator("#fsg-destination-list-dashboard [role=option]").first();
  await dashboardOption.waitFor({ state: "visible", timeout: 10000 });
  await dashboardOption.click();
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
  assert.equal(await globalCandidate.evaluate(node => node === document.activeElement), true, "ArrowDown should move focus from Global Search to its first destination");
  await globalCandidate.click();
  await page.waitForFunction(() => document.querySelector("#fgGlobalSearchPanel")?.getAttribute("aria-hidden") === "true");
  assert.equal(await page.locator("#fgGlobalSearchButton").getAttribute("aria-expanded"), "false");
  assert.equal(await mainInput.inputValue(), "Kyoto, Kyoto Prefecture, Japan");
  await page.waitForFunction(() => document.querySelector("#fsg-destination-local-time")?.textContent.includes("Asia/Tokyo"));

  // Modal keyboard and focus behavior.
  await openGlobalSearch();
  assert.equal(await page.locator("#fgGlobalSearchPanel").getAttribute("aria-hidden"), "false");
  await globalInput.press("Escape");
  await page.waitForFunction(() => document.querySelector("#fgGlobalSearchPanel")?.getAttribute("aria-hidden") === "true");

  // Global Search must provide an explicit empty state and recoverable network-error state.
  await openGlobalSearch();
  await globalInput.fill("Atlantis");
  const globalSearchLanguage = await page.locator("#language").inputValue();
  const noDestinationMessage = globalSearchLanguage === "vi" ? /Không tìm thấy điểm đến/ : globalSearchLanguage === "es" ? /No encontramos destinos/ : /No matching destinations/;
  await page.locator("#fgSearchResults .fg-destination-status").filter({ hasText: noDestinationMessage }).waitFor({ state: "visible", timeout: 10000 });
  await globalInput.fill("networkfail");
  const destinationFailureMessage = globalSearchLanguage === "vi" ? /Tìm kiếm điểm đến tạm thời không khả dụng/ : globalSearchLanguage === "es" ? /no está disponible temporalmente/ : /temporarily unavailable/;
  await page.locator("#fgSearchResults .fg-destination-status").filter({ hasText: destinationFailureMessage }).waitFor({ state: "visible", timeout: 10000 });

  // Shortening a query invalidates the previous geocoding response.
  await globalInput.fill("Slowtown");
  await page.waitForTimeout(360);
  await globalInput.fill("S");
  await page.waitForTimeout(800);
  assert.equal(await page.locator("#fgSearchResults .fg-destination-results").count(), 0, "Short query must not restore stale destination results");

  // Closing and reopening Global Search must cancel pending lookups and clear stale candidates.
  await globalInput.fill("Slowtown");
  await page.waitForTimeout(360);
  await page.locator("#fgSearchClose").click();
  await page.waitForTimeout(800);
  await openGlobalSearch();
  assert.equal(await globalInput.inputValue(), "");
  assert.equal(await page.locator("#fgSearchResults .fg-destination-results").count(), 0, "Closed search must not restore stale candidates after reopening");
  assert.equal(await page.locator("#fgSearchResults .fg-destination-status").count(), 0);

  // An explicit country qualifier must never silently fall back to unrelated same-name matches.
  await mainInput.fill("Kyoto, France");
  await mainInput.press("Enter");
  await page.locator("#fsg-destination-list-main .fsg-destination-suggestion-note").filter({ hasText: /No matching cities|No encontramos ciudades|Không tìm thấy thành phố/ }).waitFor({ state: "visible", timeout: 10000 });

  assert.deepEqual(pageErrors, [], "No uncaught browser errors should occur during destination search");
  console.log(JSON.stringify({ destinationCandidates: 2, selectedCity: await mainInput.inputValue(), globalSearch: "passed", keyboard: "passed", pageErrors }));
} finally {
  await browser.close();
}
