import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

function localeBlock(source, locale) {
  const marker = locale + ":{";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "Missing " + locale + " dictionary");
  let depth = 1, quote = "", escaped = false;
  for (let i = start + marker.length; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === "{") depth++;
    if (char === "}" && --depth === 0) return source.slice(start + marker.length, i);
  }
  throw new Error("Unclosed " + locale + " dictionary");
}

function localeKeys(block) {
  return new Set([...block.matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*:/g)].map(match => match[1]));
}

const dictionaries = [
  ["visa-immigration.js", 277],
  ["pre-booking-visa-check.js", 138],
  ["global-country-law-search.js", 43],
  ["admin-source-manager.js", 99],
  ["legal-monitor-ui.js", 19],
  ["flight-search.js", 18]
];

for (const [path, expectedEnglishCount] of dictionaries) {
  const source = read(path);
  const en = localeKeys(localeBlock(source, "en"));
  const es = localeKeys(localeBlock(source, "es"));
  const vi = localeKeys(localeBlock(source, "vi"));
  assert.equal(en.size, expectedEnglishCount, path + " English key count changed; update the audit deliberately");
  for (const key of en) {
    assert.ok(es.has(key), path + " missing es." + key);
    assert.ok(vi.has(key), path + " missing vi." + key);
  }
}

const index = read("index.html");
assert.ok(index.includes('src="/pre-booking-visa-check.js'), "Step 5.1 pre-booking visa/transit intake must be loaded on the homepage");
assert.ok(index.indexOf('src="/pre-booking-visa-check.js') < index.indexOf('src="/flight-search.js'), "Pre-booking visa check must load before flight search");

assert.ok(index.includes('src="/fsg-text-translation.js'), "Existing text translation client is not loaded");
assert.ok(index.includes('src="/universal-website-language-bridge.js'), "Automatic Universal Website Language Bridge is not loaded");
assert.ok(index.includes('src="/fsg-i18n.js'), "Shared localization runtime is not loaded");
assert.ok(!index.includes('src="/external-link-translation.js'), "Legacy Google Translate website handoff must not be loaded");
assert.ok(!index.includes('src="/partner-language.js'), "Legacy partner language prompt must not be loaded");

const bridge = read("universal-website-language-bridge.js");
for (const token of ['localStorage.getItem(storageKey)', 'fsg:language-changed', 'resolvePartnerUrl', 'affiliate-shortlink', 'locale-not-verified']) {
  assert.ok(bridge.includes(token), "Universal Website Language Bridge is missing " + token);
}
assert.ok(!bridge.includes("translate.google.com") && !bridge.includes('fetch("/api/translate"'), "Website link handoff must not call Google Translate or the paid translation API");
assert.ok(bridge.includes("link.href=result.url") && bridge.includes("link.dataset.fsgBridgeOriginal"), "Native locale handoff must retain and restore the original affiliate URL");

const external = read("external-link-translation.js");
assert.ok(!external.includes("translate.google.com") && !external.includes("sl=auto"), "Legacy external Google Translate behavior must be retired");
const partner = read("partner-language.js");
assert.ok(!partner.includes("fsg-pl-translate") && !partner.includes("pending.href"), "Legacy interactive partner prompt must be retired");

const textClient = read("fsg-text-translation.js");
assert.ok(textClient.includes('fetch("/api/translate"'), "Dynamic result text must use the same-origin translation endpoint");
assert.ok(textClient.includes("fsg-machine-translation-label"), "Dynamic machine translations must be visibly identified");
assert.ok(textClient.includes("batch.length>=20") && textClient.includes("chars+length>12000"), "Translation client must respect endpoint batch limits");

const worker = read("worker/src/index.js");
assert.ok(worker.includes('path==="/api/translate"'), "Cloudflare Workers AI translation endpoint is missing");
assert.ok(worker.includes("env.AI.run")&&worker.includes("@cf/zai-org/glm-4.7-flash")&&!worker.includes("GOOGLE_TRANSLATE_API_KEY"), "Translation must use Cloudflare Workers AI and require no Google API key");
assert.ok(worker.includes('targetLanguage') && worker.includes('translationRequirementValues'), "Worker must validate translation language and visa-document translation requirements");
assert.ok(worker.includes("julianday(attempted_at)>julianday('now','-1 minute')"), "Translation rate limit must compare stored ISO timestamps safely");
assert.ok(worker.includes('path==="/api/chat"')&&worker.includes('path==="/api/destination/intelligence"'), "AI chat and destination intelligence must be routed through the production API Worker");
assert.ok(worker.includes("api.search.brave.com/res/v1/web/search")&&worker.includes("X-Subscription-Token"), "Travel intelligence must retrieve real web evidence server-side");
assert.ok(worker.includes("wikiTravelEvidence")&&worker.includes("en.wikivoyage.org")&&worker.includes("open-meteo.com/v1/forecast"), "Travel intelligence must work with free Wikimedia and Open-Meteo sources without a Brave key");
assert.ok(worker.includes("TRAVEL_INTELLIGENCE_MODEL")&&worker.includes("WEB AND OPEN-DATA EVIDENCE"), "AI travel answers must be grounded in retrieved evidence");
assert.ok(worker.includes("TRAVEL_INTELLIGENCE_MODEL")&&worker.includes("@cf/zai-org/glm-4.7-flash")&&worker.includes("TRAVEL_INTELLIGENCE_FALLBACK_MODEL")&&worker.includes("@cf/google/gemma-4-26b-a4b-it"), "Travel intelligence must have a documented fallback AI model");
assert.ok(worker.includes("sourceStatus")&&worker.includes("aiStatus")&&worker.includes("checkedAt"), "Travel intelligence must expose evidence, AI and freshness status");
const destination = read("destination-discovery.js");
assert.ok(destination.includes('fetch("/api/destination/intelligence"')&&destination.includes("data.sources")&&destination.includes('dataset.fsgTranslate="true"'), "Destination discovery must show researched results, source links and selected-language translation");
const planner = read("trip-planning.js");
assert.ok(planner.includes('mode:"planner"')&&planner.includes("renderPlannerSources(data.sources")&&planner.includes('dataset.fsgTranslate="true"'), "AI trip plans must retrieve, display and translate destination research sources");
assert.ok(planner.includes("destination,origin,start,end,days,travelers,budget,currency,interests"), "Trip planner must pass structured traveler context to the AI backend");
assert.ok(index.includes("siteLanguage.addEventListener('change'"), "AI assistant language must stay synchronized with the site-wide EN/ES/VI selector");
assert.ok(index.includes("data.sources.slice(0,8)")&&index.includes("fsg-ai-sources"), "Floating AI assistant must display its source links");
assert.ok(index.includes("Fuentes de investigación")&&index.includes("Nguồn nghiên cứu"), "AI assistant source labels must be localized in EN/ES/VI");

const visa = read("visa-immigration.js");
const visaPage = read("visa-immigration/index.html");
const prebooking = read("pre-booking-visa-check.js");
const engine = read("worker/src/visa-engine.js");
const workerIndex = read("worker/src/index.js");
const chatBridge = read("_worker.js");
assert.ok(visaPage.includes('id="assistantUseProfile"'), "Visa assistant must offer explicit Traveler Profile consent");
assert.ok(visaPage.includes('id="saveTravelerProfileButton"')&&visaPage.includes('id="deleteTravelerProfileButton"')&&visaPage.includes('id="assistantUseSavedProfile"'), "Visa assistant must allow private account profile save and consented reuse");
assert.ok(visa.includes('fetch("/api/traveler-profile"')&&visa.includes('method:"DELETE"')&&visa.includes('useSavedTravelerProfile:true')&&visa.includes("collectCurrentTravelerProfile"), "Visa assistant must save and retrieve the authenticated account Traveler Profile rather than relying only on transient form data");
assert.ok(prebooking.includes('id="pv-ai-use-profile"') && prebooking.includes("profileContextConsent:useProfile"), "Pre-booking assistant must offer consented Traveler Profile handoff too");
assert.ok(!visa.includes('/api/aviation/oag-flights?') && !prebooking.includes('/api/aviation/oag-flights?'), "Public traveler flows must not expose Admin-only OAG schedule data before redistribution rights are confirmed");
assert.ok(!visa.includes('/api/aviation/airport-arrivals?') && !prebooking.includes('/api/aviation/airport-arrivals?'), "Visa scheduled-flight selection must not depend on the separately licensed FlightAware arrivals API");
assert.ok(!visa.includes("FlightAware AeroAPI") && !prebooking.includes("FlightAware AeroAPI"), "Visa schedule UI must not describe OAG results as FlightAware data");
assert.ok(visa.includes("profileContextConsent:useProfile||useSavedProfile") && visa.includes("...(useSavedProfile?{useSavedTravelerProfile:true}:useProfile?{travelerProfile}: {})"), "Visa assistant must pass either the current form or saved account profile only after explicit consent");
assert.ok(visa.includes("documents,routeLegs,airlineCode") && visa.includes("passportExpiry"), "Visa assistant must include third-country documents, transit legs, airline and expiry context");
assert.ok(workerIndex.includes('path==="/api/visa/assistant"') && workerIndex.includes("checkVisaReadiness(env,profile)"), "Visa assistant must run the structured visa engine before generating its answer");
assert.ok(workerIndex.includes("Explicit consent is required before sharing traveler profile information with the AI assistant."), "Saved Traveler Profile must be blocked without explicit consent");
assert.ok(workerIndex.includes("const cleanDocuments") && workerIndex.includes("const cleanRouteLegs"), "AI context must use a minimized profile field allowlist");
assert.ok(engine.includes("CONSENTED TRAVELER PROFILE") && engine.includes("STRUCTURED VISA / TRANSIT / AIRLINE READINESS ASSESSMENT"), "Immigration AI prompt must combine consented profile and structured readiness");
assert.ok(chatBridge.includes("requestUrl.pathname + requestUrl.search") && chatBridge.includes("STAGING_API_ORIGIN") && chatBridge.includes("PRODUCTION_API_ORIGIN") && chatBridge.includes('headers.set("X-FSG-API-BRIDGE"'), "The single Pages Advanced Mode worker must proxy every API path, including /api/chat, to the environment-specific Worker and expose its bridge marker");
assert.ok(visa.includes("language:lang.value"), "Visa assistant must receive selected language");
assert.ok(prebooking.includes("language:language()"), "Pre-booking assistant must receive selected language");
assert.ok(prebooking.includes("title.dataset.fsgMachineTranslate"), "Pre-booking assistant source titles must be translated in the selected language");
assert.ok(prebooking.includes('grid.querySelectorAll("[data-fsg-machine-translate]"),language()'), "Pre-booking readiness explanations and source summaries must be translated in the selected language");
assert.ok(visa.includes("item.acceptedLanguages") && visa.includes("item.apostille"), "Traveler application cards must display document-language and legalization requirements");
assert.ok(engine.includes("Answer only in the requested interface language") && engine.includes("accepted document languages"), "AI must explain visa evidence in the selected language and include document translation rules");
const languageAwareSearchCalls = engine.split("searchLiveVisaSources(env,{").slice(1).filter(part => part.slice(0, 160).includes("language}")).length;
assert.equal(languageAwareSearchCalls, 2, "Both AI and fallback live searches must use the selected language");

const admin = read("admin-visa-applications.js");
assert.ok(admin.includes("acceptedLanguages") && admin.includes("certifiedTranslation") && admin.includes("apostille"), "Admin route template must collect document-language and legalization evidence");


const applicationGuide = read("visa-application-guide.js");
assert.ok(applicationGuide.includes('fetch(API+"/api/visa/reference-data?destination="'), "Visa guide must request passport-specific destination reference data");
assert.ok(applicationGuide.includes("renderPassportReference(reference)") && applicationGuide.includes("EXTERNAL REFERENCE ONLY"), "External visa references must be displayed with an explicit unverified classification");
assert.ok(applicationGuide.includes('fetch(API+"/api/visa/official-portals?destination="'), "Visa application guide must fetch destination-specific eVisa/eTA portal references from the Worker");
assert.ok(applicationGuide.includes("renderOfficialPortals(portals)"), "Visa application guide must show government-labelled portal candidates and separate third-party portals");
assert.ok(applicationGuide.includes("site_type===\"government\""), "Portal list must distinguish government-labelled sites from third-party sites");
assert.ok(!applicationGuide.includes("www.google.com/search?q="), "Visa application guide must not send travelers to an unfiltered search instead of official portal references");
assert.ok(applicationGuide.includes('tourism:{title:"General tourist-visa preparation checklist"') && applicationGuide.includes('work:{title:"General work-visa preparation checklist"'), "Tourism and work preparation checklists must both remain available");
assert.ok(applicationGuide.includes("NOT VERIFIED") || applicationGuide.includes("NOT VERIFIED —"), "Generic preparation checklists must remain explicitly unverified until matched with official procedures");

console.log("Step 5.1 visa application route, portal classification and EN/ES/VI localization checks passed.");

const visaUi = read("visa-immigration.js");
const visaHtml = read("visa-immigration/index.html");
assert.equal(
  visaUi.includes("/api/aviation/oag-flights"),
  false,
  "public traveler UI must not call the Admin-only OAG schedule endpoint"
);
assert.match(visaUi, /public redistribution rights are confirmed/i);
assert.match(visaHtml, /Enter the flight number shown on your ticket/);
assert.match(visaHtml, /live flight status is a separate lookup/i);
