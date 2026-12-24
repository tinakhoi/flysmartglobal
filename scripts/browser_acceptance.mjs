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
    page.on("pageerror", error => pageErrors.push(error.message + " | " + (error.stack || "no stack")));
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
    // Ride services and airport transfers must use different, descriptive
    // photographs and both images must load on phone/tablet/desktop previews.
    const transportImages = page.locator(".section#transfers + .cards article.card img.fsg-service-card-photo");
    if (await transportImages.count() !== 2) {
      failures.push(viewport.name + ": expected exactly two ride/airport transfer service images");
    } else {
      const imageInfo = await transportImages.evaluateAll(images => images.map(image => ({
        src: image.currentSrc || image.src,
        alt: image.alt
      })));
      if (imageInfo[0].src === imageInfo[1].src) failures.push(viewport.name + ": ride and airport transfer images are duplicated");
      if (!imageInfo[0].alt.toLowerCase().includes("taxi") || !imageInfo[1].alt.toLowerCase().includes("airport")) {
        failures.push(viewport.name + ": service image alternative text does not match its category");
      }
      for (let index = 0; index < 2; index++) {
        await transportImages.nth(index).scrollIntoViewIfNeeded();
        const loaded = await transportImages.nth(index).evaluate(async image => {
          try { await image.decode(); return image.naturalWidth > 0 && image.naturalHeight > 0; }
          catch { return false; }
        });
        if (!loaded) failures.push(viewport.name + ": service image " + (index + 1) + " did not load/decode");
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

  // Core destination dashboard acceptance: manual city search works on a
  // narrow phone viewport, while GPS remains strictly opt-in.
  const destinationPage = await browser.newPage({ viewport: { width: 360, height: 800 } });
  let geolocationCalls = 0;
  await destinationPage.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          window.__fsgGeoCalls = (window.__fsgGeoCalls || 0) + 1;
          success({ coords: { latitude: 35.6762, longitude: 139.6503 } });
        }
      }
    });
  });
  await destinationPage.route("https://geocoding-api.open-meteo.com/v1/search**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ results: [{ name: "Tokyo", admin1: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503 }] })
  }));
  await destinationPage.route("https://api.open-meteo.com/v1/forecast**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      latitude: 35.68, longitude: 139.65, timezone: "Asia/Tokyo",
      current: { time: "2026-12-24T12:00", temperature_2m: 12, relative_humidity_2m: 55, apparent_temperature: 10, weather_code: 2, wind_speed_10m: 8 },
      daily: {
        time: ["2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28"],
        weather_code: [2,1,3,61,2],
        temperature_2m_max: [14,15,13,12,14],
        temperature_2m_min: [7,8,6,5,7]
      }
    })
  }));
  const destinationResponse = await destinationPage.goto(base.origin, { waitUntil: "domcontentloaded", timeout: 45000 });
  if (!destinationResponse?.ok()) failures.push("destination dashboard: homepage did not load");
  await destinationPage.locator("#fsg-destination-dashboard").waitFor({ state: "visible", timeout: 15000 }).catch(() => {
    failures.push("destination dashboard: panel did not initialize");
  });
  const geoCallsBefore = await destinationPage.evaluate(() => window.__fsgGeoCalls || 0);
  if (geoCallsBefore !== 0) failures.push("destination dashboard: GPS was requested without user action");
  const mobileLayout = await destinationPage.evaluate(() => {
    const ids = ["fsg-ddash-query", "fsg-ddash-search", "fsg-ddash-location"];
    const rects = ids.map(id => {
      const node = document.getElementById(id);
      const r = node?.getBoundingClientRect();
      return { id, exists: !!node, width: Math.round(r?.width || 0), height: Math.round(r?.height || 0), left: Math.round(r?.left || 0), right: Math.round(r?.right || 0) };
    });
    return { viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth, rects };
  });
  if (mobileLayout.document > mobileLayout.viewport + 2) failures.push("destination dashboard: horizontal overflow on 360px phone");
  for (const item of mobileLayout.rects) {
    if (!item.exists || item.width < 1 || item.height < 1 || item.left < 0 || item.right > mobileLayout.viewport + 1) {
      failures.push("destination dashboard: mobile control is missing or clipped (" + item.id + ")");
    }
  }
  await destinationPage.locator("#fsg-ddash-query").fill("Tokyo, Japan");
  await destinationPage.locator('#fsg-ddash-form button[type="submit"]').click();
  await destinationPage.locator("#fsg-ddash-results").getByText("Tokyo", { exact: false }).waitFor({ state: "visible", timeout: 10000 }).catch(() => {
    failures.push("destination dashboard: city search did not render weather results");
  });
  const destinationAfterSearch = await destinationPage.evaluate(() => ({
    document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    viewport: document.documentElement.clientWidth,
    resultsText: (document.getElementById("fsg-ddash-results")?.innerText || "").slice(0, 300),
    controls: ["fsg-ddash-query", "fsg-ddash-search", "fsg-ddash-location"].map(id => {
      const r = document.getElementById(id)?.getBoundingClientRect();
      return { id, width: Math.round(r?.width || 0), height: Math.round(r?.height || 0) };
    })
  }));
  if (destinationAfterSearch.document > destinationAfterSearch.viewport + 2) failures.push("destination dashboard: weather results cause horizontal overflow on 360px phone");
  if (!destinationAfterSearch.resultsText.includes("Tokyo")) failures.push("destination dashboard: weather result does not identify the selected city");
  for (const item of destinationAfterSearch.controls) {
    if (item.height < 44) failures.push("destination dashboard: touch target is smaller than 44px (" + item.id + ")");
  }
  const geoCallsAfterSearch = await destinationPage.evaluate(() => window.__fsgGeoCalls || 0);
  if (geoCallsAfterSearch !== 0) failures.push("destination dashboard: manual search unexpectedly invoked GPS");
  console.log("PASS destination dashboard manual search + mobile layout + 44px touch targets + GPS opt-in", JSON.stringify({ beforeSearch: mobileLayout, afterSearch: destinationAfterSearch }));
  await destinationPage.close();

  // Live provider acceptance (no fixtures): prove the public geocoding and
  // forecast endpoints currently serve the destination dashboard.
  const liveDestinationPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const weatherResponses = [];
  liveDestinationPage.on("response", response => {
    if (response.url().includes("geocoding-api.open-meteo.com") || response.url().includes("api.open-meteo.com/v1/forecast")) {
      weatherResponses.push({ status: response.status(), url: response.url().split("?")[0] });
    }
  });
  await liveDestinationPage.goto(base.origin, { waitUntil: "domcontentloaded", timeout: 45000 });
  await liveDestinationPage.locator("#fsg-destination-dashboard").waitFor({ state: "visible", timeout: 15000 });
  await liveDestinationPage.locator("#fsg-ddash-query").fill("Tokyo");
  await liveDestinationPage.locator('#fsg-ddash-form button[type="submit"]').click();
  await liveDestinationPage.locator("#fsg-ddash-results").getByText("Tokyo", { exact: false }).waitFor({ state: "visible", timeout: 30000 }).catch(() => {
    failures.push("destination dashboard: live Open-Meteo geocoding/forecast did not render Tokyo");
  });
  if (!weatherResponses.some(item => item.status === 200 && item.url.includes("geocoding-api.open-meteo.com"))) {
    failures.push("destination dashboard: live Open-Meteo geocoding did not return HTTP 200");
  }
  if (!weatherResponses.some(item => item.status === 200 && item.url.includes("api.open-meteo.com/v1/forecast"))) {
    failures.push("destination dashboard: live Open-Meteo forecast did not return HTTP 200");
  }
  console.log("CHECK live Open-Meteo destination search", JSON.stringify(weatherResponses));
  await liveDestinationPage.close();

  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const response = await browser.newPage().then(async page => {
      const result = await page.goto(new URL(path, base.origin).href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.close();
      return result;
    });
    if (!response || !response.ok()) failures.push(path + ": expected HTTP 200, received " + (response?.status() || "no response"));
    else console.log("PASS", path, response.status());
  }

  // Live provider diagnostic: do not stub Travelpayouts here. This records
  // the actual partner script responses and rendered descendants on the isolated
  // Cloudflare preview. It is diagnostic until real provider output is confirmed.
  const livePage = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const partnerResponses = [];
  const partnerFailures = [];
  const popularFrameResponses = [];
  const popularFrameFailures = [];
  const popularFrameConsole = [];
  livePage.on("response", async response => {
    if (new URL(response.url()).hostname.endsWith("kiwi.com")) {
      popularFrameResponses.push({
        status: response.status(),
        url: response.url(),
        contentType: response.headers()["content-type"] || "",
        body: response.status() >= 400 ? (await response.text().catch(() => "")).slice(0, 1200) : ""
      });
    }
  });
  livePage.on("requestfailed", request => {
    if (new URL(request.url()).hostname.endsWith("kiwi.com")) {
      popularFrameFailures.push({ url: request.url(), error: request.failure()?.errorText || "unknown" });
    }
  });
  livePage.on("console", message => {
    if (message.type() === "error") popularFrameConsole.push(message.text());
  });
  livePage.on("response", response => {
    if (response.url().startsWith("https://tpemb.com/content?")) {
      partnerResponses.push({ status: response.status(), url: response.url() });
    }
  });
  livePage.on("requestfailed", request => {
    if (request.url().startsWith("https://tpemb.com/")) {
      partnerFailures.push({ url: request.url(), error: request.failure()?.errorText || "unknown" });
    }
  });
  const liveResponse = await livePage.goto(base.origin, { waitUntil: "domcontentloaded", timeout: 45000 });
  if (!liveResponse?.ok()) failures.push("live Travelpayouts diagnostic: staging homepage did not load");
  await livePage.evaluate(() => window.dispatchEvent(new CustomEvent("fsg:flight-search", {
    detail: { origin: "MEX", destination: "JFK", departure: "2030-01-01", returnDate: "" }
  })));
  await livePage.waitForTimeout(15000);
  const liveFrameDiagnostics = await Promise.all(livePage.frames().filter(frame => frame.url().includes("widgets.kiwi.com")).map(async frame => ({
    url: frame.url(),
    title: await frame.title().catch(error => "TITLE_ERROR: " + error.message),
    bodyText: await frame.locator("body").innerText().catch(error => "BODY_ERROR: " + error.message),
    bodyHtml: (await frame.locator("body").innerHTML().catch(error => "HTML_ERROR")).slice(0, 2400)
  })));
  console.log("LIVE POPULAR ROUTES IFRAME CONTENT", JSON.stringify(liveFrameDiagnostics));
  console.log("LIVE POPULAR ROUTES NETWORK", JSON.stringify({ responses: popularFrameResponses, failures: popularFrameFailures, consoleErrors: popularFrameConsole }));
  const liveRender = await livePage.evaluate(() => {
    const inspectTree = root => {
      const elements = [...root.querySelectorAll("*")];
      const shadowHosts = elements.filter(element => element.shadowRoot);
      const shadowDetails = shadowHosts.map(host => ({
        host: host.tagName.toLowerCase(),
        id: host.id || "",
        text: (host.shadowRoot.innerText || "").trim().slice(0, 300),
        html: (host.shadowRoot.innerHTML || "").slice(-1800),
        rootChildren: [...host.shadowRoot.children].map(child => ({
          tag: child.tagName.toLowerCase(),
          className: String(child.className || "").slice(0, 120),
          width: Math.round(child.getBoundingClientRect().width),
          height: Math.round(child.getBoundingClientRect().height),
          text: (child.innerText || "").trim().slice(0, 180)
        })),
        iframes: host.shadowRoot.querySelectorAll("iframe").length,
        canvases: [...host.shadowRoot.querySelectorAll("canvas")].map(canvas => ({
          width: canvas.width,
          height: canvas.height,
          clientWidth: canvas.clientWidth,
          clientHeight: canvas.clientHeight,
          rect: {
            width: Math.round(canvas.getBoundingClientRect().width),
            height: Math.round(canvas.getBoundingClientRect().height)
          },
          context: !!(canvas.getContext("2d") || canvas.getContext("webgl") || canvas.getContext("webgl2"))
        })),
        svgs: host.shadowRoot.querySelectorAll("svg").length
      }));
      return {
        descendants: elements.length,
        iframes: [...root.querySelectorAll("iframe")].map(frame => ({
          src: frame.getAttribute("src"),
          widthAttribute: frame.getAttribute("width"),
          heightAttribute: frame.getAttribute("height"),
          rect: {
            width: Math.round(frame.getBoundingClientRect().width),
            height: Math.round(frame.getBoundingClientRect().height)
          },
          computed: {
            width: getComputedStyle(frame).width,
            height: getComputedStyle(frame).height,
            display: getComputedStyle(frame).display
          }
        })),
        canvases: root.querySelectorAll("canvas").length,
        svgs: root.querySelectorAll("svg").length,
        shadowDetails
      };
    };
    return Object.fromEntries(["#fsg-popular-widget", "#fsg-map-widget"].map(selector => {
      const node = document.querySelector(selector);
      const box = node?.getBoundingClientRect();
      return [selector, {
        childElements: node?.children.length || 0,
        iframes: node?.querySelectorAll("iframe").length || 0,
        text: (node?.innerText || "").trim().slice(0, 240),
        html: (node?.innerHTML || "").slice(0, 700),
        width: Math.round(box?.width || 0),
        height: Math.round(box?.height || 0),
        tree: node ? inspectTree(node) : null,
        customElements: [...(node?.querySelectorAll("*") || [])]
          .filter(element => element.tagName.includes("-"))
          .map(element => ({ tag: element.tagName.toLowerCase(), defined: !!customElements.get(element.tagName.toLowerCase()) }))
      }];
    }));
  });
  console.log("LIVE TRAVELPAYOUTS RESPONSES", JSON.stringify(partnerResponses));
  console.log("LIVE TRAVELPAYOUTS REQUEST FAILURES", JSON.stringify(partnerFailures));
  console.log("LIVE TRAVELPAYOUTS RENDER DIAGNOSTIC", JSON.stringify(liveRender));

  // Isolated candidate check: Travelpayouts' current catalogue lists Aviasales
  // Popular Routes as widget 4044. Keep the live site config untouched while
  // checking whether this provider-native option avoids the Kiwi iframe 403.
  const alternativeWidget = await livePage.evaluate(() => {
    const host = document.createElement("section");
    host.id = "fsg-popular-aviasales-4044-test";
    host.style.cssText = "width:100%;min-height:180px;margin-top:16px;background:#fff";
    document.body.appendChild(host);
    const script = document.createElement("script");
    script.async = true;
    script.charset = "utf-8";
    script.src = "https://tpemb.com/content?currency=usd&trs=620597&shmarker=825546&locale=en&powered_by=true&limit=4&primary_color=00AE98&results_background_color=FFFFFF&form_background_color=FFFFFF&campaign_id=111&promo_id=4044&origin=MEX";
    host.appendChild(script);
    return script.src;
  });
  await livePage.waitForTimeout(12000);
  const alternativeRender = await livePage.locator("#fsg-popular-aviasales-4044-test").evaluate(node => ({
    html: node.innerHTML.slice(0, 1800),
    text: (node.innerText || "").slice(0, 600),
    rect: { width: Math.round(node.getBoundingClientRect().width), height: Math.round(node.getBoundingClientRect().height) },
    iframes: [...node.querySelectorAll("iframe")].map(frame => ({ src: frame.src, rect: { width: Math.round(frame.getBoundingClientRect().width), height: Math.round(frame.getBoundingClientRect().height) } }))
  }));
  console.log("ALTERNATIVE AVIASALES POPULAR ROUTES 4044", JSON.stringify({ source: alternativeWidget, render: alternativeRender }));
  await livePage.locator("#fsg-popular-aviasales-4044-test").screenshot({ path: "/tmp/fsg-popular-aviasales-4044-test.png" }).catch(() => {});
  await livePage.locator("#fsg-popular-widget").screenshot({ path: "/tmp/fsg-popular-widget.png" });
  await livePage.locator("#fsg-map-widget").screenshot({ path: "/tmp/fsg-map-widget.png" });
  await livePage.close();

  // Read-only production comparison: determine whether Kiwi's 403 is caused
  // by the staging preview hostname. This does not modify production data.
  const productionPage = await browser.newPage({ viewport: { width: 412, height: 915 } });
  const productionKiwiResponses = [];
  productionPage.on("response", response => {
    if (new URL(response.url()).hostname.endsWith("kiwi.com")) {
      productionKiwiResponses.push({ status: response.status(), url: response.url() });
    }
  });
  const productionResponse = await productionPage.goto("https://flysmartglobal.pages.dev", { waitUntil: "domcontentloaded", timeout: 45000 });
  if (productionResponse?.ok()) {
    await productionPage.evaluate(() => window.dispatchEvent(new CustomEvent("fsg:flight-search", {
      detail: { origin: "MEX", destination: "JFK", departure: "2030-01-01", returnDate: "" }
    })));
    await productionPage.waitForTimeout(15000);
    console.log("READ-ONLY PRODUCTION KIWI COMPARISON", JSON.stringify(productionKiwiResponses));
    await productionPage.locator("#fsg-popular-widget").screenshot({ path: "/tmp/fsg-popular-widget-production.png" }).catch(() => {});
  } else {
    console.log("READ-ONLY PRODUCTION COMPARISON UNAVAILABLE", productionResponse?.status() || "no response");
  }
  await productionPage.close();

  // Exercise the real native flight-search form and verify both partner
  // widget scripts receive the selected departure airport in every site language.
  const flightPage = await browser.newPage({ viewport: { width: 412, height: 915 } });
  await flightPage.route("https://tpemb.com/**", route => route.fulfill({
    status: 200, contentType: "application/javascript",
    body: "window.__fsgWidgetAcceptanceStub = true;"
  }));
  await flightPage.route("https://www.aviasales.com/**", route => route.fulfill({
    status: 200, contentType: "text/html", body: "<title>Aviasales test navigation</title>"
  }));
  const flightResponse = await flightPage.goto(base.origin, { waitUntil: "domcontentloaded", timeout: 45000 });
  if (!flightResponse?.ok()) failures.push("flight widgets: homepage did not load for the search-flow test");
  await flightPage.locator("#fsg-native-flight-form").waitFor({ state: "visible", timeout: 20000 });
  await flightPage.locator("#fsg-flight-origin").fill("MEX");
  await flightPage.locator("#fsg-flight-destination").fill("JFK");
  const departDate = new Date(Date.now() + 7 * 86400000);
  const dateValue = departDate.getFullYear() + "-" + String(departDate.getMonth() + 1).padStart(2, "0") + "-" + String(departDate.getDate()).padStart(2, "0");
  await flightPage.locator("#fsg-flight-depart").fill(dateValue);
  let flightSearchEvent = null;
  flightPage.on("popup", popup => popup.close().catch(() => {}));
  await flightPage.evaluate(() => {
    window.addEventListener("fsg:flight-search", event => {
      window.__fsgFlightSearchEvent = event.detail;
    }, { once: true });
  });
  await flightPage.locator('#fsg-native-flight-form button[type="submit"]').click();
  await flightPage.waitForFunction(() => !!window.__fsgFlightSearchEvent, null, { timeout: 10000 });
  flightSearchEvent = await flightPage.evaluate(() => window.__fsgFlightSearchEvent);
  if (flightSearchEvent.origin !== "MEX" || flightSearchEvent.destination !== "JFK") {
    failures.push("flight search: submitted airport codes were not dispatched correctly");
  }

  const expected = {
    en: { popularLocale: "en", currency: "usd", mapLocale: "en" },
    es: { popularLocale: "es", currency: "mxn", mapLocale: "en" },
    vi: { popularLocale: "vn", currency: "vnd", mapLocale: "en" }
  };
  for (const [languageCode, config] of Object.entries(expected)) {
    if (languageCode !== "en") await flightPage.locator("#language").selectOption(languageCode);
    await flightPage.waitForFunction(() => {
      const p = document.querySelector("#fsg-popular-widget script[src]");
      const m = document.querySelector("#fsg-map-widget script[src]");
      return !!p && !!m && new URL(p.src).searchParams.get("origin") === "MEX" &&
        new URL(m.src).searchParams.get("origin") === "MEX";
    }, null, { timeout: 15000 }).catch(() => {
      failures.push("flight widgets: Popular Routes or Price Map did not load from MEX in " + languageCode.toUpperCase());
    });
    const widgetUrls = await flightPage.evaluate(() => ({
      popular: document.querySelector("#fsg-popular-widget script[src]")?.src || "",
      map: document.querySelector("#fsg-map-widget script[src]")?.src || ""
    }));
    if (widgetUrls.popular) {
      const url = new URL(widgetUrls.popular);
      if (url.searchParams.get("locale") !== config.popularLocale || url.searchParams.get("currency") !== config.currency) {
        failures.push("flight widgets: Popular Routes locale/currency mismatch for " + languageCode.toUpperCase());
      }
    }
    if (widgetUrls.map) {
      const url = new URL(widgetUrls.map);
      if (url.searchParams.get("locale") !== config.mapLocale || url.searchParams.get("currency") !== config.currency) {
        failures.push("flight widgets: Price Map locale/currency mismatch for " + languageCode.toUpperCase());
      }
    }
  }
  console.log("CHECK flight search -> Popular Routes + Price Map (EN/ES/VI; partner script responses stubbed)");
  await flightPage.close();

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
