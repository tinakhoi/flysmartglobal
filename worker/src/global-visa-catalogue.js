/**
 * Step 5.1 — expand official-source monitoring from the global visa reference catalogue.
 * Only provider-declared government / intergovernmental sources and government-labelled eVisa portals are registered.
 * Registration means "needs recheck", never human verification or a legal rule.
 */
const INDEX_URL = "https://travelrequirements.info/data/index.json";
const PORTAL_INDEX_URL = "https://passportprivilege.co/data/official-visa-sites.json";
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

async function stableSourceId(countryCode, url, provider = "tr") {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(countryCode + "|" + url));
  const hash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
  return "global-" + provider + "-" + countryCode.toLowerCase() + "-" + hash.slice(0, 20);
}

function describeGlobalVisaSyncError(error, fallback = "SOURCE_FETCH_FAILED") {
  const name = String(error?.name || "Error").toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  const detail = String(error?.cause?.code || error?.cause?.message || error?.message || fallback)
    .toUpperCase().replace(/[^A-Z0-9_]/g, "_").replace(/_+/g, "_").slice(0, 36);
  return ("NETWORK_" + name + "_" + detail).slice(0, 60);
}

async function persistGlobalVisaSyncFailure(env, failure, attempts = 1) {
  const timestamp = now();
  const errorCode = failure.httpStatus ? "HTTP_" + failure.httpStatus : String(failure.error || "SOURCE_FETCH_FAILED").toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 60);
  await env.DB.prepare(
    "INSERT INTO visa_reference_sync_failures (id,sync_key,country_code,source_url,http_status,error_code,attempts,first_seen_at,last_seen_at,resolved_at) VALUES (?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(sync_key,country_code,source_url) DO UPDATE SET http_status=excluded.http_status,error_code=excluded.error_code,attempts=visa_reference_sync_failures.attempts+excluded.attempts,last_seen_at=excluded.last_seen_at,resolved_at=NULL"
  ).bind("visa-sync-" + failure.countryCode + "-" + await stableSourceId(failure.countryCode, failure.url, "failure"), "travelrequirements-primary-sources", failure.countryCode || "ZZ", failure.url, failure.httpStatus || null, errorCode, attempts, timestamp, timestamp).run();
}

async function resolveGlobalVisaSyncFailure(env, countryCode) {
  if (!countryCode) return;
  await env.DB.prepare(
    "UPDATE visa_reference_sync_failures SET resolved_at=? WHERE sync_key=? AND country_code=? AND resolved_at IS NULL"
  ).bind(now(), "travelrequirements-primary-sources", countryCode).run();
}

/**
 * Admin-only diagnostic view. Failure rows are ingestion telemetry, never verified visa rules.
 */
export async function listGlobalVisaSyncFailures(env, options = {}) {
  if (!env?.DB) throw new Error("D1 binding DB is required for global visa sync diagnostics.");
  const requestedPage = Number(options.page);
  const requestedPageSize = Number(options.pageSize);
  const page = Math.max(1, Math.min(100000, Math.trunc(requestedPage || 1)));
  const pageSize = Math.max(1, Math.min(100, Math.trunc(requestedPageSize || 25)));
  const status = ["open", "resolved", "all"].includes(options.status) ? options.status : "open";
  const countryCode = /^[A-Z]{2}$/.test(String(options.countryCode || "").toUpperCase())
    ? String(options.countryCode).toUpperCase()
    : "";
  const clauses = ["sync_key=?"];
  const values = ["travelrequirements-primary-sources"];
  if (status === "open") clauses.push("resolved_at IS NULL");
  if (status === "resolved") clauses.push("resolved_at IS NOT NULL");
  if (countryCode) { clauses.push("country_code=?"); values.push(countryCode); }
  const where = clauses.join(" AND ");
  const [summary, count, rows] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN resolved_at IS NULL THEN 1 ELSE 0 END) AS open FROM visa_reference_sync_failures WHERE sync_key=?").bind("travelrequirements-primary-sources").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM visa_reference_sync_failures WHERE " + where).bind(...values).first(),
    env.DB.prepare("SELECT id,country_code,source_url,http_status,error_code,attempts,first_seen_at,last_seen_at,resolved_at FROM visa_reference_sync_failures WHERE " + where + " ORDER BY CASE WHEN resolved_at IS NULL THEN 0 ELSE 1 END,last_seen_at DESC LIMIT ? OFFSET ?").bind(...values, pageSize, (page - 1) * pageSize).all()
  ]);
  return {
    ok: true,
    page,
    pageSize,
    total: Number(count?.total || 0),
    summary: { recorded: Number(summary?.total || 0), open: Number(summary?.open || 0) },
    failures: rows.results || []
  };
}

export async function syncGlobalVisaSources(env, options = {}) {
  if (!env?.DB) throw new Error("D1 binding DB is required for global visa source sync.");
  // The scheduled 15-minute ingestion shares a Worker invocation with
  // discovery/news tasks. Keep its default fetch budget small enough to avoid
  // Cloudflare's per-invocation subrequest ceiling; explicit test/admin batches
  // may still request a larger bounded size when run in isolation.
  const batchSize = Math.max(1, Math.min(60, Number(options.batchSize) || 12));
  const response = await fetch(INDEX_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Global visa reference index returned HTTP " + response.status);
  const index = await response.json();
  const destinations = Array.isArray(index?.destinations) ? index.destinations : [];
  if (destinations.length < 120) throw new Error("Global visa reference index does not contain 120+ destinations.");
  const state = await env.DB.prepare("SELECT next_index,total_destinations,last_sync_at,cycle_failed_count,last_cycle_completed_at,last_cycle_failed_count FROM visa_reference_sync_state WHERE sync_key=?").bind("travelrequirements-primary-sources").first();
  // Reconcile the full country inventory before applying the weekly source-sync
  // freshness shortcut. This also backfills the new inventory table after a
  // migration even when the source rotation was completed recently.
  const countryInventory = new Map();
  for (const destination of destinations) {
    const code = String(destination?.iso2 || "").trim().toUpperCase();
    const name = String(destination?.name || "").trim();
    if (/^[A-Z]{2}$/.test(code) && name) countryInventory.set(code,name);
  }
  const existingCountries = await env.DB.prepare("SELECT country_code FROM visa_reference_countries").all();
  const existingCountryCodes = new Set((existingCountries.results||[]).map(row=>String(row.country_code||"").toUpperCase()));
  let countriesAdded = 0;
  for (const [code,name] of countryInventory) {
    if (existingCountryCodes.has(code)) continue;
    await env.DB.prepare(
      "INSERT INTO visa_reference_countries (country_code,country_name,last_seen_at) VALUES (?,?,?) ON CONFLICT(country_code) DO UPDATE SET country_name=excluded.country_name,last_seen_at=excluded.last_seen_at"
    ).bind(code,name,now()).run();
    countriesAdded++;
  }
  const currentIndex = Math.max(0, Math.min(destinations.length - 1, Number(state?.next_index) || 0));
  // Retry a small number of previously failed countries on every scheduled
  // pass. Without this priority queue, failures near the end of a batch could
  // remain open for an entire 199-country rotation (over four hours).
  const openFailureRows = await env.DB.prepare(
    "SELECT country_code FROM visa_reference_sync_failures WHERE sync_key=? AND resolved_at IS NULL ORDER BY last_seen_at ASC LIMIT 24"
  ).bind("travelrequirements-primary-sources").all();
  const destinationByCode = new Map(destinations.map(item => [String(item?.iso2 || "").trim().toUpperCase(), item]));
  const retryDestinations = [];
  const retryCodes = new Set();
  for (const row of openFailureRows.results || []) {
    const code = String(row?.country_code || "").trim().toUpperCase();
    const destination = destinationByCode.get(code);
    if (!destination || retryCodes.has(code) || retryDestinations.length >= Math.min(4, batchSize)) continue;
    retryCodes.add(code);
    retryDestinations.push(destination);
  }
  const lastFullSync = state?.last_sync_at ? Date.parse(state.last_sync_at) : 0;
  if(currentIndex===0&&retryDestinations.length===0&&lastFullSync&&Date.now()-lastFullSync<7*24*60*60*1000){
    return {ok:true,skipped:true,reason:"GLOBAL_REFERENCE_SYNC_FRESH",totalDestinations:destinations.length,lastSyncAt:state.last_sync_at,countryInventoryCount:countryInventory.size,countriesAdded};
  }
  let portalDestinations = [];
  try {
    const portalResponse = await fetch(PORTAL_INDEX_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
    if (portalResponse.ok) {
      const portalIndex = await portalResponse.json();
      portalDestinations = Array.isArray(portalIndex?.destinations) ? portalIndex.destinations : [];
    }
  } catch { /* The TravelRequirements source rotation continues even if the portal catalogue is offline. */ }
  const start=currentIndex;
  const roundRobinDestinations = [];
  const roundRobinLimit = Math.max(0, batchSize - retryDestinations.length);
  for (let offset = 0; offset < destinations.length && roundRobinDestinations.length < roundRobinLimit; offset++) {
    const destination = destinations[(start + offset) % destinations.length];
    const code = String(destination?.iso2 || "").trim().toUpperCase();
    if (retryCodes.has(code)) continue;
    roundRobinDestinations.push(destination);
  }
  const batch = [...retryDestinations, ...roundRobinDestinations];
  let countriesProcessed = 0, sourceLinksRegistered = 0, portalLinksRegistered = 0, portalCountriesProcessed = 0, portalSkipped = 0, portalFailed = 0, skipped = 0, failed = 0;
  const failedCountries = [];
  for (const [batchOffset, destination] of batch.entries()) {
    const countryCode = String(destination?.iso2 || "").trim().toUpperCase();
    const diagnosticUrl = INDEX_URL + "#destination=" + encodeURIComponent(countryCode || "unknown") + "&index=" + (start + batchOffset);
    let recordUrl;
    try { recordUrl = new URL(destination?.url); } catch {
      failed++;
      const failure = { countryCode, url: diagnosticUrl, httpStatus: null, error: "INVALID_DESTINATION_RECORD_URL", attempts: 0 };
      failedCountries.push(failure);
      await persistGlobalVisaSyncFailure(env, failure, 0);
      countriesProcessed++;
      continue;
    }
    if (recordUrl.protocol !== "https:" || recordUrl.hostname !== SOURCE_HOST || !recordUrl.pathname.startsWith("/data/destinations/")) {
      failed++;
      const failure = { countryCode, url: diagnosticUrl, httpStatus: null, error: "UNTRUSTED_DESTINATION_RECORD_URL", attempts: 0 };
      failedCountries.push(failure);
      await persistGlobalVisaSyncFailure(env, failure, 0);
      countriesProcessed++;
      continue;
    }
    try {
      let recordResponse = null;
      let requestError = null;
      let requestAttempts = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        requestAttempts = attempt + 1;
        try {
          recordResponse = await fetch(recordUrl.toString(), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
          requestError = null;
          if (recordResponse.ok || (recordResponse.status !== 429 && recordResponse.status < 500) || attempt === 2) break;
        } catch (error) {
          requestError = error;
          if (attempt === 2) break;
        }
        await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
      if (requestError || !recordResponse?.ok) {
        failed++;
        const failure = { countryCode, url: recordUrl.toString(), httpStatus: recordResponse?.status || null, error: requestError ? describeGlobalVisaSyncError(requestError, "FETCH_FAILED") : "SOURCE_HTTP_FAILURE", attempts: requestAttempts };
        failedCountries.push(failure);
        await persistGlobalVisaSyncFailure(env, failure, requestAttempts);
        countriesProcessed++;
        continue;
      }
      const record = await recordResponse.json();
      if (String(record?.iso2 || "").toUpperCase() !== countryCode || !Array.isArray(record?.meta?.primarySources)) {
        failed++;
        const failure = { countryCode, url: recordUrl.toString(), httpStatus: null, error: "INVALID_SOURCE_RECORD", attempts: requestAttempts };
        failedCountries.push(failure);
        await persistGlobalVisaSyncFailure(env, failure, requestAttempts);
        countriesProcessed++;
        continue;
      }
      await resolveGlobalVisaSyncFailure(env, countryCode);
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
    } catch (error) {
      failed++;
      const failure = { countryCode, url: recordUrl.toString(), httpStatus: null, error: describeGlobalVisaSyncError(error, "INVALID_RESPONSE"), attempts: 1 };
      failedCountries.push(failure);
      await persistGlobalVisaSyncFailure(env, failure, 1);
      countriesProcessed++;
    }
  }
  // Passport Privilege's CC BY 4.0 catalogue separately contributes only provider-labelled government portals.
  // These are still candidates needing recheck, never verified government facts or visa rules.
  for (const destination of portalDestinations) {
    const countryCode = String(destination?.iso2 || "").trim().toUpperCase();
    const countryName = String(destination?.name || "").trim();
    if (!/^[A-Z]{2}$/.test(countryCode) || !countryName) { portalSkipped++; continue; }
    const programmes = Array.isArray(destination?.programmes) ? destination.programmes : [];
    let acceptedCountry = false;
    for (const programme of programmes) {
      if (programme?.site_type !== "government" || programme?.status === "coming_soon") { portalSkipped++; continue; }
      const normalized = normalizeGlobalVisaSource(
        { iso2: countryCode, name: countryName },
        { type: "government", name: programme.site_label || programme.name || "Government eVisa / eTA portal", url: programme.official_url }
      );
      if (!normalized) { portalSkipped++; continue; }
      try {
        const id = await stableSourceId(countryCode, normalized.url, "pp");
        const result = await env.DB.prepare(
          "INSERT OR IGNORE INTO legal_sources (id,country_code,jurisdiction,topic,agency,title,url,active,check_interval_hours) VALUES (?,?,?,?,?,?,?,1,?)"
        ).bind(id, normalized.country_code, normalized.jurisdiction, normalized.topic,
          normalized.agency, (normalized.title + " (portal reference: Passport Privilege CC BY 4.0)").slice(0,300),
          normalized.url, normalized.check_interval_hours).run();
        if (Number(result?.meta?.changes || 0) > 0) portalLinksRegistered++;
        acceptedCountry = true;
      } catch { portalFailed++; }
    }
    if (acceptedCountry) portalCountriesProcessed++;
  }
  // Always advance the cursor so one broken country/source cannot block the remaining 120+ destinations.
  // Persist failures across the entire rotation; otherwise a later successful batch could hide an earlier
  // failed batch and incorrectly mark an incomplete country catalogue as fresh for seven days.
  // Only round-robin items advance the main cursor; retry work must not
  // skip countries in the regular catalogue rotation.
  const nextIndex = (start + roundRobinDestinations.length) % destinations.length;
  const cycleFailedCount = Number(state?.cycle_failed_count || 0) + failed;
  const cycleComplete = nextIndex === 0;
  const attemptAt = now();
  // A country can fail earlier in the rotation and later recover through the
  // priority retry queue. At cycle completion, use the authoritative open
  // failure ledger rather than the cumulative failure-attempt counter; otherwise
  // a recovered country would keep the whole catalogue permanently stale.
  const openFailuresAtCycleEnd = cycleComplete
    ? await env.DB.prepare("SELECT COUNT(*) AS total FROM visa_reference_sync_failures WHERE sync_key=? AND resolved_at IS NULL").bind("travelrequirements-primary-sources").first()
    : null;
  const completedCycleFailedCount = cycleComplete ? Number(openFailuresAtCycleEnd?.total || 0) : cycleFailedCount;
  const syncAt = cycleComplete ? (completedCycleFailedCount > 0 ? null : attemptAt) : (state?.last_sync_at || null);
  const nextCycleFailedCount = cycleComplete ? 0 : cycleFailedCount;
  const lastCycleCompletedAt = cycleComplete ? attemptAt : (state?.last_cycle_completed_at || null);
  const lastCycleFailedCount = cycleComplete ? completedCycleFailedCount : Number(state?.last_cycle_failed_count || 0);
  await env.DB.prepare(
    "UPDATE visa_reference_sync_state SET next_index=?,total_destinations=?,last_sync_at=?,updated_at=?,cycle_failed_count=?,last_attempt_at=?,last_cycle_completed_at=?,last_cycle_failed_count=? WHERE sync_key=?"
  ).bind(nextIndex, destinations.length, syncAt, attemptAt, nextCycleFailedCount, attemptAt, lastCycleCompletedAt, lastCycleFailedCount, "travelrequirements-primary-sources").run();
  return { ok: true, sources: ["TravelRequirements.info CC BY 4.0 primary-source references","Passport Privilege CC BY 4.0 government portal candidates"], totalDestinations: destinations.length, batchStart: start, countriesProcessed, sourceLinksRegistered, portalDestinations: portalDestinations.length, portalCountriesProcessed, portalLinksRegistered, portalSkipped, portalFailed, skipped, failed, failedCountries, cycleFailedCount: cycleComplete ? completedCycleFailedCount : cycleFailedCount, nextIndex, cycleComplete, lastAttemptAt: attemptAt, lastSyncAt: syncAt, lastCycleCompletedAt, lastCycleFailedCount, classification: "OFFICIAL_SOURCE_CANDIDATES_NEEDS_RECHECK_NOT_FSG_VERIFIED" };
}

async function fetchCachedJson(url){
  const cache=globalThis.caches?.default;
  const request=new Request(url);
  if(cache){
    const cached=await cache.match(request);
    if(cached){try{return await cached.json();}catch{}}
  }
  const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Reference provider returned HTTP "+response.status);
  const data=await response.json();
  if(cache)await cache.put(request,new Response(JSON.stringify(data),{headers:{"content-type":"application/json","cache-control":"public, max-age=21600"}}));
  return data;
}

export async function getVisaDocumentTypes(issuerCountry){
  const issuer=String(issuerCountry||"").trim().toUpperCase();
  if(!/^[A-Z]{2}$/.test(issuer))return {ok:false,status:"INVALID_ISSUER_COUNTRY",types:[]};
  try{
    const index=await fetchCachedJson(INDEX_URL);
    const destination=(Array.isArray(index?.destinations)?index.destinations:[]).find(item=>String(item?.iso2||"").toUpperCase()===issuer);
    if(!destination?.url)return {ok:true,status:"NO_DESTINATION_REFERENCE",issuerCountry:issuer,types:[],attribution:index?.attribution||"TravelRequirements.info — Entry Requirements Dataset v1.3.0, AXG Sp. z o.o. (CC BY 4.0)."};
    const destinationUrl=new URL(destination.url);
    if(destinationUrl.protocol!=="https:"||destinationUrl.hostname!=="travelrequirements.info"||!/^\/data\/destinations\/[a-z0-9-]+\.json$/.test(destinationUrl.pathname))return {ok:false,status:"REFERENCE_URL_REJECTED",issuerCountry:issuer,types:[]};
    const record=await fetchCachedJson(destinationUrl.toString());
    if(String(record?.iso2||"").toUpperCase()!==issuer)return {ok:false,status:"DESTINATION_COUNTRY_MISMATCH",issuerCountry:issuer,types:[]};
    const types=(Array.isArray(record?.visaTypes)?record.visaTypes:[]).map(item=>{
      const source=item?.source||item?.evidence?.name||{};
      return {
        id:String(item?.id||"").trim().slice(0,100),
        name:String(item?.name||"").trim().slice(0,180),
        category:String(item?.category||"other").trim().toLowerCase().slice(0,40),
        method:String(item?.method||"unknown").trim().toLowerCase().slice(0,40),
        sourceUrl:String(source?.url||"").trim().slice(0,500),
        sourceName:String(source?.name||"").trim().slice(0,240),
        sourceType:String(source?.type||"unknown").trim().toLowerCase().slice(0,40),
        lastVerified:String(source?.lastVerified||"").slice(0,20)
      };
    }).filter(item=>item.id&&item.name);
    return {
      ok:true,status:types.length?"COUNTRY_VISA_TYPES_AVAILABLE":"NO_COUNTRY_VISA_TYPES",
      issuerCountry:issuer,countryName:record.names?.common||destination.name||issuer,
      lastUpdated:record.meta?.lastUpdated||null,types,
      primarySources:(Array.isArray(record.meta?.primarySources)?record.meta.primarySources:[]).map(source=>({name:source.name||"",url:source.url||"",type:source.type||"unknown",lastVerified:source.lastVerified||null})),
      attribution:"TravelRequirements.info — Entry Requirements Dataset v1.3.0, AXG Sp. z o.o., https://travelrequirements.info/data/ (CC BY 4.0).",
      classification:"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED",
      notice:"These are country-specific visa names in an external reference dataset. They are not a complete inventory of every permit and have not been independently verified by FLYSMARTGLOBAL. Confirm current legal names and conditions with the issuing authority."
    };
  }catch{
    return {ok:true,status:"REFERENCE_PROVIDER_UNAVAILABLE",issuerCountry:issuer,types:[],attribution:"TravelRequirements.info — Entry Requirements Dataset v1.3.0 (CC BY 4.0)."};
  }
}


/**
 * Assemble one traveler-facing reference bundle from the 199-country entry dataset,
 * its country-specific visa matrices, the issuing-country document catalogue, and
 * the government-portal directory. Every external record remains reference-only
 * until an FSG reviewer independently verifies and approves its exact legal facts.
 */
export async function getVisaIntelligenceBundle({ destination, passportNationality, transitCountry = "", transitCountries = [], documentIssuers = [] } = {}) {
  const transitCodes = [...(Array.isArray(transitCountries) ? transitCountries : []), transitCountry].filter(Boolean).map(value => String(value).trim().toUpperCase());
  const codes = [...new Set([destination, ...transitCodes].filter(Boolean).map(value => String(value).trim().toUpperCase()))];
  const passport = String(passportNationality || "").trim().toUpperCase();
  const issuers = [...new Set((Array.isArray(documentIssuers) ? documentIssuers : []).map(value => String(value || "").trim().toUpperCase()).filter(value => /^[A-Z]{2}$/.test(value)))].slice(0, 8);
  if (!codes.length || codes.some(code => !/^[A-Z]{2}$/.test(code)) || !/^[A-Z]{2}$/.test(passport)) {
    return { ok: false, status: "INVALID_TRAVEL_PROFILE", error: "Destination, passport nationality and optional transit country must be ISO-3166-1 alpha-2 codes." };
  }
  try {
    const index = await fetchCachedJson(INDEX_URL);
    const destinations = Array.isArray(index?.destinations) ? index.destinations : [];
    if (destinations.length < 120) throw new Error("Global reference coverage is below 120 destinations.");
    const jurisdictions = await Promise.all(codes.map(async countryCode => {
      const item = destinations.find(row => String(row?.iso2 || "").toUpperCase() === countryCode);
      if (!item) return { countryCode, status: "NO_DESTINATION_RECORD", assessment: null, visaTypes: [], primarySources: [] };
      const parsed = new URL(item.url);
      if (parsed.protocol !== "https:" || parsed.hostname !== SOURCE_HOST || !/^\/data\/destinations\/[a-z0-9-]+\.json$/.test(parsed.pathname)) {
        return { countryCode, status: "REFERENCE_URL_REJECTED", assessment: null, visaTypes: [], primarySources: [] };
      }
      const record = await fetchCachedJson(parsed.toString());
      if (String(record?.iso2 || "").toUpperCase() !== countryCode) throw new Error("Destination country mismatch for " + countryCode);
      const assessment = record?.visaPolicy?.byPassport?.[passport] || null;
      const visaIds = new Set(Array.isArray(assessment?.visaTypes) ? assessment.visaTypes : []);
      const visaTypes = (Array.isArray(record?.visaTypes) ? record.visaTypes : []).filter(item => visaIds.has(item?.id)).map(item => {
        let applyUrl = null;
        try {
          const candidate = new URL(item?.applyUrl || item?.applicationUrl || "");
          if (candidate.protocol === "https:" && !candidate.username && !candidate.password) applyUrl = candidate.toString();
        } catch {}
        return {
          id: String(item?.id || ""),
          name: String(item?.name || ""),
          category: String(item?.category || "other"),
          method: String(item?.method || "unknown"),
          stayDays: Number.isFinite(Number(item?.stayDays)) ? Number(item.stayDays) : null,
          validityDays: Number.isFinite(Number(item?.validityDays)) ? Number(item.validityDays) : null,
          entries: item?.entries ?? null,
          applyUrl,
          source: item?.source || item?.evidence || null
        };
      });
      const primarySources = (Array.isArray(record?.meta?.primarySources) ? record.meta.primarySources : []).map(source => ({
        name: String(source?.name || "Source"),
        type: ["government", "igo"].includes(source?.type) ? source.type : "other",
        url: String(source?.url || ""),
        lastVerified: source?.lastVerified || null,
        provenance: source?.provenance || null,
        unreadable: source?.unverifiable?.reason || null
      })).filter(source => /^https:\/\//i.test(source.url));
      return {
        countryCode,
        countryName: String(record?.names?.common || item.name),
        region: item.region || null,
        status: assessment ? "EXTERNAL_PASSPORT_ASSESSMENT_AVAILABLE" : "NO_PASSPORT_ASSESSMENT",
        passportAssessment: assessment,
        visaTypes,
        primarySources,
        datasetLastUpdated: record?.meta?.lastUpdated || item.lastUpdated || null,
        datasetLastVerified: item.oldestVerified || null,
        sourceUrl: item.page || item.url
      };
    }));
    const documentCatalogues = await Promise.all(issuers.map(async issuerCountry => {
      const result = await getVisaDocumentTypes(issuerCountry);
      return { issuerCountry, ...result };
    }));
    let portalIndex = null;
    try { portalIndex = await fetchCachedJson(PORTAL_INDEX_URL); } catch {}
    const portalCandidates = codes.flatMap(countryCode => {
      const country = (Array.isArray(portalIndex?.destinations) ? portalIndex.destinations : []).find(item => String(item?.iso2 || "").toUpperCase() === countryCode);
      return (Array.isArray(country?.programmes) ? country.programmes : []).map(programme => ({
        countryCode,
        name: String(programme?.site_label || programme?.name || "Visa application portal"),
        url: String(programme?.official_url || ""),
        siteType: String(programme?.site_type || "unknown"),
        status: String(programme?.status || "unknown"),
        classification: programme?.site_type === "government" ? "GOVERNMENT_PORTAL_CANDIDATE_NEEDS_REVIEW" : "THIRD_PARTY_PORTAL_NOT_OFFICIAL"
      })).filter(item => /^https:\/\//i.test(item.url));
    });
    const sources = [
      ...jurisdictions.flatMap(item => item.primarySources.map(source => ({ ...source, countryCode: item.countryCode }))),
      ...portalCandidates.map(item => ({ name: item.name, url: item.url, countryCode: item.countryCode, type: item.siteType, classification: item.classification }))
    ];
    return {
      ok: true,
      status: "REFERENCE_BUNDLE_READY",
      coverage: { providerDestinations: destinations.length, providerPassports: index.coverage?.passports || null, providerVisaMatrixRows: index.coverage?.matrixRows || null, providerSourceRecords: index.coverage?.sources || null, providerSourcesArchived: index.coverage?.sourcesArchived || null, providerSourcesUnreadable: index.coverage?.sourcesUnreadable || null, sourceProvenance: index.coverage?.sourcesByProvenance || {}, oldestVerified: index.coverage?.oldestVerified || null, newestVerified: index.coverage?.newestVerified || null, requestedJurisdictions: jurisdictions.length, returnedSourceLinks: sources.length },
      profile: { passportNationality: passport, destinationCountry: String(destination).toUpperCase(), transitCountries: transitCodes, documentIssuers: issuers },
      jurisdictions,
      documentCatalogues,
      portalCandidates,
      sources,
      providers: [
        { name: "TravelRequirements.info Entry Requirements Dataset", url: INDEX_URL, documentation: "https://travelrequirements.info/en/data/", methodology: "https://travelrequirements.info/en/methodology/", distributions: { visaMatrix: "https://travelrequirements.info/data/visa-matrix.csv", sources: "https://travelrequirements.info/data/sources.csv", passports: "https://travelrequirements.info/data/passports.json" }, license: "CC-BY-4.0", version: index.version || null, modified: index.dateModified || null },
        { name: "Passport Privilege official visa-site catalogue", url: PORTAL_INDEX_URL, license: "CC-BY-4.0", modified: portalIndex?.last_checked || null }
      ],
      attribution: "TravelRequirements.info — Entry Requirements Dataset v1.3.0, AXG Sp. z o.o., https://travelrequirements.info/data/ (CC BY 4.0); Passport Privilege, https://passportprivilege.co/data/official-visa-sites (CC BY 4.0).",
      classification: "EXTERNAL_REFERENCE_NOT_FSG_VERIFIED",
      warning: "This bundle combines external reference data and source links. It is not a legal decision and none of these records become FLYSMARTGLOBAL-verified merely by import. Missing passport assessments do not mean visa-free entry. Confirm every requirement, transit condition, fee, processing time and application route with the competent government authority."
    };
  } catch (error) {
    return { ok: false, status: "REFERENCE_PROVIDER_UNAVAILABLE", error: "One or more global reference providers could not be retrieved.", detail: String(error?.message || error).slice(0, 240) };
  }
}
