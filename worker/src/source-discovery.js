import { syncGlobalVisaSources } from "./global-visa-catalogue.js";

export const SOURCE_DISCOVERY_POLICY = "ZERO_COST_OFFICIAL_SOURCE_CATALOGUE_ONLY";

/* FLYSMARTGLOBAL zero-cost official immigration source discovery.
 * Paid search providers are intentionally not used for visa-source collection.
 * Free public government catalogues and the curated D1 source registry are the
 * discovery inputs; legal-monitor captures registered URLs directly.
 * Discovery candidates never become legal rules without human verification.
 */
function safeCandidateUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
    if (url.port && url.port !== "443") return null;
    if (url.hostname === "localhost" || url.hostname.endsWith(".localhost")) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
const now = () => new Date().toISOString();

export async function runGlobalSourceDiscovery(env, options = {}) {
  if (!env?.DB) return { configured: false, queried: false, added: 0, skipped: true, reason: "D1_NOT_CONFIGURED", policy: SOURCE_DISCOVERY_POLICY };
  const batchSize = Math.max(1, Math.min(12, Number(options.batchSize) || 12));
  try {
    const result = await syncGlobalVisaSources(env, { batchSize });
    const sourceLinksRegistered = Number(result.sourceLinksRegistered || 0);
    const portalLinksRegistered = Number(result.portalLinksRegistered || 0);
    return {
      configured: true, queried: true,
      added: sourceLinksRegistered + portalLinksRegistered,
      sourceLinksRegistered, portalLinksRegistered,
      countriesProcessed: Number(result.countriesProcessed || 0),
      totalDestinations: Number(result.totalDestinations || 0),
      failed: Number(result.failed || 0),
      failedCountries: result.failedCountries || [],
      nextIndex: result.nextIndex ?? null,
      cycleComplete: result.cycleComplete === true,
      skipped: result.skipped === true,
      reason: result.reason || null,
      classification: result.classification || "OFFICIAL_SOURCE_CANDIDATES_NEEDS_RECHECK_NOT_FSG_VERIFIED",
      policy: SOURCE_DISCOVERY_POLICY,
      sources: result.sources || []
    };
  } catch (error) {
    const detail = String(error?.message || error);
    if (/D1_DAILY_ROW_READ_LIMIT|daily row read limit|code:\s*7500/i.test(detail)) {
      return { configured: true, queried: false, added: 0, skipped: true, reason: "D1_DAILY_ROW_READ_LIMIT", policy: SOURCE_DISCOVERY_POLICY, error: "Cloudflare D1 daily row-read quota is exhausted. No source rows were captured; retry after quota reset." };
    }
    return { configured: true, queried: false, added: 0, failed: true, reason: "FREE_OFFICIAL_SOURCE_CATALOGUE_UNAVAILABLE", policy: SOURCE_DISCOVERY_POLICY, error: detail.slice(0, 240) };
  }
}
export async function adminLegalSourceCandidates(env) {
  const [state,newsState,history,rows]=await Promise.all([
    env.DB.prepare("SELECT last_run_at,last_success_at,next_attempt_at,consecutive_failures,last_http_status,last_error,last_region_index FROM legal_source_discovery_state WHERE id='global-official-visa-search'").first().catch(()=>null),
    env.DB.prepare("SELECT last_run_at,last_success_at,next_attempt_at,consecutive_failures,last_http_status,last_error,last_result_count FROM global_news_discovery_state WHERE id='global-travel-news'").first().catch(()=>null),
    env.DB.prepare("SELECT id,query_text,topic,language,provider,status,result_count,searched_at FROM global_search_queries ORDER BY searched_at DESC LIMIT 25").all().catch(()=>({results:[]})),
    env.DB.prepare("SELECT id,region,title,url,domain,snippet,discovered_at,ai_status,ai_model,ai_analysis_json,review_status FROM legal_source_discovery_candidates ORDER BY CASE review_status WHEN 'needs_review' THEN 0 ELSE 1 END,discovered_at DESC LIMIT 100").all()
  ]);
  return {ok:true,configured:false,freeCatalogueAvailable:true,paidSearchEnabled:false,discoveryMode:"FREE_OFFICIAL_SOURCE_CATALOGUE",policy:SOURCE_DISCOVERY_POLICY,state,newsState,searchHistory:history.results||[],candidates:(rows.results||[]).map(x=>({...x,ai_analysis:(()=>{try{return JSON.parse(x.ai_analysis_json||"null")}catch{return null}})()}))};
}
export async function reviewLegalSourceCandidate(env,admin,input) {
  if(!input||typeof input.candidateId!=="string"||!["approve","dismiss"].includes(input.decision)) return {ok:false,error:"Invalid source-candidate review request.",status:400};
  const candidate=await env.DB.prepare("SELECT id,title,url,domain,review_status FROM legal_source_discovery_candidates WHERE id=? AND review_status='needs_review'").bind(input.candidateId).first();
  if(!candidate) return {ok:false,error:"Candidate not found or already reviewed.",status:404};
  if(input.decision==="dismiss"){
    await env.DB.prepare("UPDATE legal_source_discovery_candidates SET review_status='dismissed',reviewed_by=?,reviewed_at=? WHERE id=?").bind(admin.id,now(),candidate.id).run();
    return {ok:true,decision:"dismissed"};
  }
  const code=String(input.countryCode||"").toUpperCase(),topic=String(input.topic||"");
  const agency=String(input.agency||"").trim(),jurisdiction=String(input.jurisdiction||"").trim();
  const verificationUrl=safeCandidateUrl(input.verificationUrl);
  const interval=Number(input.checkIntervalHours||24);
  const allowed=["visa","immigration","border_entry","consular_directory","fees","processing_times"];
  if(!/^[A-Z]{2}$/.test(code)||!agency||agency.length>180||!jurisdiction||jurisdiction.length>80||!allowed.includes(topic)||!verificationUrl||verificationUrl===candidate.url||input.confirmed!==true||!Number.isInteger(interval)||interval<6||interval>168) return {ok:false,error:"To approve, confirm official status and provide country, jurisdiction, authority, topic, a government verification URL and a 6–168 hour check interval.",status:400};
  const sourceId="discovered-"+crypto.randomUUID();
  try{
    // Insert and candidate transition must commit together. The FK from
    // candidates.source_id to legal_sources requires inserting the source first.
    // Both statements are guarded by needs_review so concurrent approvals cannot
    // create orphan/duplicate monitored sources after the first review wins.
    const committed=await env.DB.batch([
      env.DB.prepare("INSERT INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,active,check_interval_hours) SELECT ?,?,?,?,?,?,?,1,? WHERE EXISTS (SELECT 1 FROM legal_source_discovery_candidates WHERE id=? AND review_status='needs_review')").bind(sourceId,code,jurisdiction,topic,agency,String(candidate.title).slice(0,180),verificationUrl,interval,candidate.id),
      env.DB.prepare("UPDATE legal_source_discovery_candidates SET review_status='approved',reviewed_by=?,reviewed_at=?,source_id=?,verification_source_url=? WHERE id=? AND review_status='needs_review' AND EXISTS (SELECT 1 FROM legal_sources WHERE id=?)").bind(admin.id,now(),sourceId,verificationUrl,candidate.id,sourceId)
    ]);
    if(Number(committed?.[0]?.meta?.changes||0)!==1||Number(committed?.[1]?.meta?.changes||0)!==1){
      return {ok:false,error:"Candidate was already reviewed or could not be approved atomically.",status:409};
    }
    return {ok:true,decision:"approved",sourceId};
  }catch{return {ok:false,error:"The source URL may already exist or could not be added.",status:409};}
}
