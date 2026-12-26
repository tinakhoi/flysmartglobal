/**
 * Step 5.1 — expand official-source monitoring from the global visa reference catalogue.
 * Only provider-declared government / intergovernmental primary sources are registered.
 * Registration means "needs recheck", never human verification or a legal rule.
 */
const INDEX_URL = "https://travelrequirements.info/data/index.json";
const SOURCE_HOST = "travelrequirements.info";
const now = () => new Date().toISOString();

export function normalizeGlobalVisaSource(destination, source) {
  const countryCode = String(destination?.iso2 || "").trim().toUpperCase();
  const countryName = String(destination?.name || "").trim();
  if (!/^[A-Z]{2}$/.test(countryCode) || !countryName || !source || !["government", "igo"].includes(source.type)) return null;
  let parsed;
  try { parsed = new URL(source.url); } catch { return null; }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || !parsed.hostname || parsed.hostname === "localhost") return null;
  const agency = String(source.name || "Official government / intergovernmental source").trim().slice(0, 240);
  if (!agency) return null;
  return {
    country_code: countryCode,
    jurisdiction: countryName,
    topic: "visa",
    agency,
    title: (countryName + " — " + agency).slice(0, 300),
    url: parsed.toString(),
    check_interval_hours: 168
  };
}

async function stableSourceId(countryCode, url) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(countryCode + "|" + url));
  const hash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
  return "global-tr-" + countryCode.toLowerCase() + "-" + hash.slice(0, 20);
}

export async function syncGlobalVisaSources(env, options = {}) {
  if (!env?.DB) throw new Error("D1 binding DB is required for global visa source sync.");
  const batchSize = Math.max(1, Math.min(30, Number(options.batchSize) || 30));
  const response = await fetch(INDEX_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Global visa reference index returned HTTP " + response.status);
  const index = await response.json();
  const destinations = Array.isArray(index?.destinations) ? index.destinations : [];
  if (destinations.length < 120) throw new Error("Global visa reference index does not contain 120+ destinations.");
  const state = await env.DB.prepare("SELECT next_index,total_destinations,last_sync_at FROM visa_reference_sync_state WHERE sync_key=?").bind("travelrequirements-primary-sources").first();
  const currentIndex = Math.max(0, Math.min(destinations.length - 1, Number(state?.next_index) || 0));
  const lastFullSync = state?.last_sync_at ? Date.parse(state.last_sync_at) : 0;
  if(currentIndex===0&&lastFullSync&&Date.now()-lastFullSync<7*24*60*60*1000){
    return {ok:true,skipped:true,reason:"GLOBAL_REFERENCE_SYNC_FRESH",totalDestinations:destinations.length,lastSyncAt:state.last_sync_at};
  }
  const start=currentIndex;
  const batch = destinations.slice(start, start + batchSize);
  let countriesProcessed = 0, sourceLinksRegistered = 0, skipped = 0, failed = 0;
  for (const destination of batch) {
    const countryCode = String(destination?.iso2 || "").toUpperCase();
    let recordUrl;
    try { recordUrl = new URL(destination?.url); } catch { skipped++; countriesProcessed++; continue; }
    if (recordUrl.protocol !== "https:" || recordUrl.hostname !== SOURCE_HOST || !recordUrl.pathname.startsWith("/data/destinations/")) {
      skipped++; countriesProcessed++; continue;
    }
    try {
      const recordResponse = await fetch(recordUrl.toString(), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
      if (!recordResponse.ok) { failed++; countriesProcessed++; continue; }
      const record = await recordResponse.json();
      if (String(record?.iso2 || "").toUpperCase() !== countryCode || !Array.isArray(record?.meta?.primarySources)) {
        skipped++; countriesProcessed++; continue;
      }
      for (const source of record.meta.primarySources) {
        const normalized = normalizeGlobalVisaSource(destination, source);
        if (!normalized) continue;
        const id = await stableSourceId(countryCode, normalized.url);
        const result = await env.DB.prepare(
          "INSERT OR IGNORE INTO legal_sources (id,country_code,jurisdiction,topic,agency,title,url,active,check_interval_hours) VALUES (?,?,?,?,?,?,?,1,?)"
        ).bind(id, normalized.country_code, normalized.jurisdiction, normalized.topic, normalized.agency, normalized.title, normalized.url, normalized.check_interval_hours).run();
        if (Number(result?.meta?.changes || 0) > 0) sourceLinksRegistered++;
      }
      countriesProcessed++;
    } catch { failed++; countriesProcessed++; }
  }
  // Always advance the cursor so one broken country/source cannot block the remaining 120+ destinations.
  // Failed records are retried on the next full rotation; a weekly freshness timestamp is written only
  // when the cursor completes a pass without failures in the final batch.
  const nextIndex = (start + batch.length) % destinations.length;
  const syncAt = nextIndex === 0 ? (failed > 0 ? null : now()) : (state?.last_sync_at || null);
  await env.DB.prepare(
    "UPDATE visa_reference_sync_state SET next_index=?,total_destinations=?,last_sync_at=?,updated_at=? WHERE sync_key=?"
  ).bind(nextIndex, destinations.length, syncAt, now(), "travelrequirements-primary-sources").run();
  return { ok: true, source: "TravelRequirements.info CC BY 4.0 primary-source references", totalDestinations: destinations.length, batchStart: start, countriesProcessed, sourceLinksRegistered, skipped, failed, nextIndex, classification: "OFFICIAL_SOURCE_CANDIDATES_NEEDS_RECHECK_NOT_FSG_VERIFIED" };
}
