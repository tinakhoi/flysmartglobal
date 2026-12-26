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
  ["visa-immigration.js", 265],
  ["pre-booking-visa-check.js", 138],
  ["global-country-law-search.js", 42],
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
assert.ok(index.includes('src="/fsg-text-translation.js'), "Google text translation client is not loaded");
assert.ok(index.includes('src="/external-link-translation.js'), "External website translation helper is not loaded");
assert.ok(index.includes('src="/fsg-i18n.js'), "Shared localization runtime is not loaded");

const external = read("external-link-translation.js");
assert.ok(external.includes("sl=auto") && external.includes("op=websites"), "Google Translate Website handoff must detect source language");
assert.ok(external.includes("fsg-original-source") && external.includes("fsgOriginalFallback"), "External links must retain a visible original-site fallback");
assert.ok(external.includes('rel.includes("sponsored")'), "Sponsored links must remain under the partner handoff flow");

const partner = read("partner-language.js");
assert.ok(partner.includes("fsg-pl-translate") && partner.includes("pending.href"), "Partner handoff must offer translation without rewriting the original URL");

const textClient = read("fsg-text-translation.js");
assert.ok(textClient.includes('fetch("/api/translate"'), "Dynamic result text must use the same-origin translation endpoint");
assert.ok(textClient.includes("fsg-machine-translation-label"), "Dynamic machine translations must be visibly identified");
assert.ok(textClient.includes("batch.length>=20") && textClient.includes("chars+length>12000"), "Translation client must respect endpoint batch limits");

const worker = read("worker/src/index.js");
assert.ok(worker.includes('path==="/api/translate"'), "Google Cloud Translation endpoint is missing");
assert.ok(worker.includes("env.GOOGLE_TRANSLATE_API_KEY"), "Google API key must remain server-side");
assert.ok(worker.includes('targetLanguage') && worker.includes('translationRequirementValues'), "Worker must validate translation language and visa-document translation requirements");
assert.ok(worker.includes("julianday(attempted_at)>julianday('now','-1 minute')"), "Translation rate limit must compare stored ISO timestamps safely");

const visa = read("visa-immigration.js");
const prebooking = read("pre-booking-visa-check.js");
const engine = read("worker/src/visa-engine.js");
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

console.log("Step 5.1 EN/ES/VI localization, external website handoff, Google Cloud Translation and visa document-language contracts passed.");
