import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const registry = JSON.parse(await readFile(new URL("../config/platform-module-registry.json", import.meta.url), "utf8"));
const workerEntry = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("platform registry declares unique module IDs and explicit integration status", () => {
  assert.ok(Array.isArray(registry.modules) && registry.modules.length >= 10);
  const ids = registry.modules.map((module) => module.id);
  assert.equal(new Set(ids).size, ids.length, "module IDs must be unique");
  for (const module of registry.modules) {
    assert.ok(module.name && module.status, module.id);
    assert.ok(Array.isArray(module.frontend) && Array.isArray(module.worker), module.id);
    assert.ok(Array.isArray(module.clientApi) && Array.isArray(module.workerApi), module.id);
  }
});

test("every registered frontend and Worker module exists in the integrated repository", async () => {
  const paths = new Set(registry.modules.flatMap((module) => [...module.frontend, ...module.worker]));
  for (const path of paths) {
    await assert.doesNotReject(readFile(new URL("../" + path, import.meta.url)), path);
  }
});

test("every declared client API path is represented in a declared client module", async () => {
  for (const module of registry.modules) {
    const clientSources = await Promise.all(module.frontend.map((path) => readFile(new URL("../" + path, import.meta.url), "utf8")));
    for (const endpoint of module.clientApi) {
      assert.ok(clientSources.some((source) => source.includes(endpoint)), module.id + " client path not found: " + endpoint);
    }
  }
});

test("every declared Worker API path is registered by the shared Worker entry point", () => {
  for (const module of registry.modules) {
    for (const endpoint of module.workerApi) {
      const registered = endpoint === "/api/trips/{id}"
        ? workerEntry.includes("const tripMatch=path.match") && workerEntry.includes("tripMatch[1],user.id")
        : workerEntry.includes(endpoint);
      assert.ok(registered, module.id + " Worker route not found: " + endpoint);
    }
  }
});

test("every registered same-origin client API contract also has a Worker route", () => {
  for (const module of registry.modules) {
    for (const endpoint of module.clientApi) {
      if (endpoint.startsWith("/api/")) assert.ok(module.workerApi.includes(endpoint), module.id + " client API has no matching Worker contract: " + endpoint);
    }
  }
});

test("the registry records explicit platform-wide acceptance gates", () => {
  assert.ok(registry.globalAcceptanceGates.length >= 6);
  assert.ok(registry.sharedFoundation.api.includes("worker/src/index.js"));
  assert.ok(registry.sharedFoundation.database.includes("D1"));
  assert.match(registry.sharedFoundation.deploymentBoundary, /explicit Production approval/i);
});

test("emergency resource geocoding uses the shared Worker endpoint for city and GPS lookups", async () => {
  const source = await readFile(new URL("../emergency-resources.js", import.meta.url), "utf8");
  assert.ok(source.includes('fetch("/api/emergency/geocode"'), "city and reverse geocoding must use the Worker API");
  assert.ok(source.includes("JSON.stringify({q:city})"), "city lookup must use the shared geocode contract");
  assert.ok(source.includes("JSON.stringify({lat:latitude,lon:longitude})"), "GPS reverse lookup must use the shared geocode contract");
  assert.ok(!source.includes("nominatim.openstreetmap.org"), "browser code must not bypass the Worker geocoding/rate-limit layer");
});

test("flight route map geocoding uses the shared Worker endpoint", async () => {
  const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(source.includes('fetch("/api/emergency/geocode"'), "flight map origin lookup must use the shared Worker geocode endpoint");
  assert.ok(!source.includes("nominatim.openstreetmap.org"), "homepage browser code must not call Nominatim directly");
});

test("global news API has a registered frontend fallback caller", async () => {
  const source = await readFile(new URL("../global-country-law-search.js", import.meta.url), "utf8");
  assert.ok(source.includes('fetch("/api/global-news?limit=10"'), "news search must fall back to the cached global news API");
});

test("translated reader resolves relative links and preserves tracked partner destinations", async () => {
  const source = await readFile(new URL("../website-translation/index.html", import.meta.url), "utf8");
  assert.ok(source.includes("new URL(b.href,parsed.href)"), "relative links must resolve against the source page");
  assert.ok(source.includes("encodeURIComponent(linkUrl.href)"), "nested Reader URLs must use absolute source links");
  assert.ok(source.includes("tpo\\.li"), "Travelpayouts shortlinks must bypass the Reader");
  assert.ok(source.includes("affiliate_id"), "affiliate attribution query parameters must remain on the original provider URL");
});

test("Pages Advanced Mode injects one locale-aware affiliate tracker across served pages", async () => {
  const worker = await readFile(new URL("../_worker.js", import.meta.url), "utf8");
  const modern = await readFile(new URL("../affiliate-click-tracking.js", import.meta.url), "utf8");
  const legacy = await readFile(new URL("../affiliate-tracking.js", import.meta.url), "utf8");
  assert.ok(worker.includes('["/affiliate-click-tracking.js", "affiliate-click-tracking.js"]'));
  assert.ok(modern.includes("window.FSG_ROUTE_LOCALE"));
  assert.ok(legacy.includes("window.FSG_ROUTE_LOCALE"));
  assert.ok(modern.includes("window.__fsgAffiliateTrackingReady"));
  assert.ok(legacy.includes("window.__FSG_AFFILIATE_CLICK_TRACKER__"));
});


test("every literal API and webhook route matcher is owned by a module or declared as shared infrastructure", () => {
  const exact = [...workerEntry.matchAll(/\bpath\s*(?:===|==)\s*["']((?:\/api|\/hooks)\/[^"']+)["']/g)].map(match => match[1]);
  const prefixes = [...workerEntry.matchAll(/\bpath\.startsWith\(\s*["']((?:\/api|\/hooks)\/[^"']+)["']\s*\)/g)].map(match => match[1]);
  const dynamic = workerEntry.includes("const tripMatch=path.match") ? ["/api/trips/{id}"] : [];
  const declared = new Set([
    ...(registry.sharedApi || []),
    ...registry.modules.flatMap(module => module.workerApi)
  ]);
  const uncovered = [...new Set([...exact, ...prefixes, ...dynamic])].filter(route => !declared.has(route));
  assert.deepEqual(uncovered, [], "Unowned Worker route matchers: " + uncovered.join(", "));
});


test("the checked-in Worker route inventory stays synchronized with literal source matchers", async () => {
  const inventory = await readFile(new URL("../docs/WORKER_API_ROUTE_INVENTORY.md", import.meta.url), "utf8");
  const exact = [...workerEntry.matchAll(/\bpath\s*(?:===|==)\s*["']((?:\/api|\/hooks)\/[^"']+)["']/g)].map(match => ({ path: match[1], kind: "exact" }));
  const prefixes = [...workerEntry.matchAll(/\bpath\.startsWith\(\s*["']((?:\/api|\/hooks)\/[^"']+)["']\s*\)/g)].map(match => ({ path: match[1], kind: "prefix" }));
  const dynamic = workerEntry.includes("const tripMatch=path.match") ? [{ path: "/api/trips/{id}", kind: "regex" }] : [];
  const matchers = [...new Map([...exact, ...prefixes, ...dynamic].map(item => [item.kind + " " + item.path, item])).values()];
  for (const matcher of matchers) {
    assert.ok(inventory.includes("| `" + matcher.path + "` | " + matcher.kind + " |"), "route inventory is missing " + matcher.kind + " matcher " + matcher.path);
  }
  assert.doesNotMatch(inventory, /\| UNMAPPED \|/);
  assert.ok(inventory.includes("route matchers: **" + matchers.length + "**"));
});


test("encrypted Traveler Profile editor, consent-gated AI chat and Pre-Booking autofill are integrated", async () => {
  assert.equal(registry.sharedFoundation.travelerContext?.status, "partial");
  const profileRoutes = [...new Set(registry.modules.flatMap(module => module.workerApi).filter(path => /traveler\/profile/.test(path)))].sort();
  assert.deepEqual(profileRoutes, ["/api/traveler/profile", "/api/traveler/profile/ai-sharing"]);
  const visaModule = registry.modules.find(module => module.id === "visa-immigration");
  assert.ok(visaModule.workerApi.includes("/api/traveler/profile"));
  assert.ok(visaModule.workerApi.includes("/api/traveler/profile/ai-sharing"));
  assert.match(registry.sharedFoundation.travelerContext.currentBehavior, /AES-256-GCM/i);
  assert.match(registry.sharedFoundation.travelerContext.currentBehavior, /Pre-Booking.*fills blank intake fields/i);
  const prebooking = await readFile(new URL("../pre-booking-visa-check.js", import.meta.url), "utf8");
  assert.ok(registry.modules.find(module => module.id === "localization-translation").frontend.includes("fsg-form-translation.js"));
  const profileUi = await readFile(new URL("../traveler-profile-ui.js", import.meta.url), "utf8");
  const visaPage = await readFile(new URL("../visa-immigration/index.html", import.meta.url), "utf8");
  assert.match(registry.sharedFoundation.travelerContext.currentBehavior, /Traveler Profile editor.*multiple additional nationalities/i);
  assert.match(profileUi, /passportExpiry/);
  assert.match(profileUi, /additionalNationalities/);
  assert.match(profileUi, /residenceDocuments/);
  assert.match(profileUi, /shareWithAI/);
  assert.match(profileUi, /credentials:"same-origin"/);
  assert.doesNotMatch(profileUi, /localStorage|sessionStorage/);
  assert.match(visaPage, /traveler-profile-ui.js/);
  assert.match(prebooking, /pv-manage-profile/);

  assert.match(prebooking, /fetch\("\/api\/traveler\/profile"/);
  assert.match(prebooking, /pv-use-profile/);
  assert.match(prebooking, /if\(!field\|\|field\.value\|\|value==null/);
  assert.match(registry.sharedFoundation.travelerContext.currentBehavior, /Visa Assistant.*remain open/i);
  assert.ok(registry.sharedFoundation.travelerContext.requiredControls.includes("explicit opt-in consent before persistence or cross-module sharing"));
});


test("visa-source collection is explicitly zero-cost and does not depend on paid search", async () => {
  const source = await readFile(new URL("../worker/src/source-discovery.js", import.meta.url), "utf8");
  const visa = registry.modules.find(module => module.id === "visa-immigration");
  assert.equal(registry.sharedFoundation.visaDataPolicy.collectionCost, "zero_cost_public_sources_only");
  assert.ok(registry.sharedFoundation.visaDataPolicy.prohibitedForVisaCollection.includes("paid search APIs"));
  assert.ok(visa.providers.every(provider => !/paid|Brave|Timatic|IATA/i.test(provider)));
  assert.match(source, /ZERO_COST_OFFICIAL_SOURCE_CATALOGUE_ONLY/);
  assert.doesNotMatch(source, /api\.search\.brave\.com|BRAVE_SEARCH_API_KEY/);
});
