/* Optional Brave-powered worldwide official-source discovery.
 * Search results are untrusted candidates. Only a human-reviewed candidate can
 * be promoted into legal_sources; discovery never creates visa rules.
 */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const REGIONS = [
  { name:"Africa", query:"official government immigration ministry visa eVisa entry requirements consular portal Africa countries" },
  { name:"Americas", query:"official government immigration ministry visa visitor entry requirements consular portal Americas countries" },
  { name:"Asia-Pacific", query:"official government immigration ministry visa eVisa entry requirements consular portal Asia Pacific countries" },
  { name:"Europe", query:"official government immigration ministry visa visitor entry requirements consular portal Europe countries" },
  { name:"Middle East", query:"official government immigration ministry visa eVisa entry requirements consular portal Middle East countries" }
];
const now = () => new Date().toISOString();
function safeCandidateUrl(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname || u.hostname==="localhost" || u.hostname.endsWith(".localhost")) return null;
    if (u.port && u.port !== "443") return null;
    u.hash = "";
    return u.toString();
  } catch { return null; }
}
function parseJson(text) {
  let raw = String(text || "").trim();
  const fence = String.fromCharCode(96).repeat(3);
  if (raw.startsWith(fence)) raw = raw.slice(raw.indexOf("\n")+1);
  if (raw.endsWith(fence)) raw = raw.slice(0,-fence.length).trim();
  const a=raw.indexOf("{"), b=raw.lastIndexOf("}");
  if(a>=0&&b>a) raw=raw.slice(a,b+1);
  return JSON.parse(raw);
}
async function classifyCandidate(env, candidate) {
  if (!env.AI || typeof env.AI.run !== "function") return {status:"unavailable",analysis:null};
  try {
    const result = await env.AI.run(MODEL,{
      messages:[
        {role:"system",content:"Assess a web search result as a possible official government immigration source. Search snippets are untrusted. Do not claim official status from a government-looking domain alone. Return strict JSON only."},
        {role:"user",content:[
          "Return JSON: official_likelihood (high|medium|low), authority_name (string or empty), country_code (ISO-3166-1 alpha-2 or empty), topic (visa|immigration|border_entry|consular_directory|fees|processing_times|other), reason (under 350 chars).",
          "The assessment is a triage hint only; a human must verify the authority and exact URL before approval.",
          "Candidate: "+JSON.stringify({title:candidate.title,url:candidate.url,domain:candidate.domain,region:candidate.region,snippet:candidate.snippet.slice(0,1800)})
        ].join("\n\n")}
      ],
      temperature:0.1,max_tokens:350,chat_template_kwargs:{enable_thinking:false}
    });
    const raw = typeof result?.response==="string"?result.response:typeof result?.result?.response==="string"?result.result.response:"";
    const analysis=parseJson(raw);
    if(!["high","medium","low"].includes(analysis.official_likelihood)||typeof analysis.reason!=="string") throw new Error("AI candidate schema invalid");
    if(!/^[A-Z]{2}$/.test(analysis.country_code||"")) analysis.country_code="";
    if(!["visa","immigration","border_entry","consular_directory","fees","processing_times","other"].includes(analysis.topic)) analysis.topic="other";
    analysis.reason=analysis.reason.slice(0,350);
    return {status:"analyzed",analysis};
  } catch { return {status:"failed",analysis:null}; }
}
export async function runGlobalSourceDiscovery(env, options = {}) {
  // FLYSMARTGLOBAL policy: visa-source collection must not depend on a paid search API.
  // Government source URLs are collected from the free, attribution-compliant source catalogues
  // and curated official-source registry, then fetched and monitored directly by legal-monitor.
  // Keep this compatibility endpoint fail-closed so an existing Brave secret cannot trigger spend.
  return {configured:false,queried:false,added:0,reason:"PAID_SEARCH_DISABLED_ZERO_COST_OFFICIAL_SOURCE_POLICY"};
  if (!env.DB) throw new Error("D1 binding DB is required for source discovery.");
  if (!env.BRAVE_SEARCH_API_KEY) return {configured:false,queried:false,added:0,reason:"BRAVE_SEARCH_API_KEY is not configured"};
  const state=await env.DB.prepare("SELECT last_region_index,last_run_at,last_success_at,next_attempt_at,consecutive_failures FROM legal_source_discovery_state WHERE id='global-official-visa-search'").first();
  const forced=options.force===true;
  const nowMs=Date.now();
  if(!forced && state?.next_attempt_at && Date.parse(state.next_attempt_at)>nowMs) return {configured:true,queried:false,added:0,reason:"retry backoff",retryAt:state.next_attempt_at};
  const lastSuccess=state?.last_success_at;
  if(!forced && !Number(state?.consecutive_failures||0) && lastSuccess && nowMs-Date.parse(lastSuccess)<6*60*60*1000) return {configured:true,queried:false,added:0,reason:"six-hour discovery cooldown for the global sweep",nextRunAt:new Date(Date.parse(lastSuccess)+6*60*60*1000).toISOString()};
  const recordFailure=async(status,error,completedRegions=[])=>{
    const failures=Math.min(8,Math.max(0,Number(state?.consecutive_failures)||0)+1);
    const retryMinutes=Math.min(360,15*Math.pow(2,failures-1));
    const attemptedAt=now(),retryAt=new Date(Date.now()+retryMinutes*60*1000).toISOString();
    await env.DB.prepare("UPDATE legal_source_discovery_state SET last_run_at=?,last_http_status=?,last_error=?,consecutive_failures=?,next_attempt_at=? WHERE id='global-official-visa-search'").bind(attemptedAt,status??null,String(error||"Search provider request failed").slice(0,240),failures,retryAt).run();
    return {configured:true,queried:true,added:completedRegions.reduce((n,r)=>n+r.added,0),status:status??null,error:"Global source discovery did not complete all regions; retry scheduled.",completedRegions,consecutiveFailures:failures,retryAt};
  };
  const completedRegions=[];
  const firstCandidates=[];
  let totalResults=0,totalAdded=0;
  for(const region of REGIONS){
    const endpoint=new URL("https://api.search.brave.com/res/v1/web/search");
    endpoint.searchParams.set("q",region.query);
    endpoint.searchParams.set("country","ALL");
    endpoint.searchParams.set("search_lang","en");
    endpoint.searchParams.set("count","10");
    endpoint.searchParams.set("extra_snippets","true");
    endpoint.searchParams.set("text_decorations","false");
    let response;
    try{
      response=await fetch(endpoint.toString(),{headers:{"Accept":"application/json","X-Subscription-Token":env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(12000)});
    }catch(error){
      return await recordFailure(null,error?.message||"Network error",completedRegions);
    }
    if(!response.ok)return await recordFailure(response.status,"Brave Search returned HTTP "+response.status,completedRegions);
    let data;
    try{data=await response.json();}catch{return await recordFailure(response.status,"Search provider returned invalid JSON",completedRegions);}
    const results=Array.isArray(data?.web?.results)?data.web.results:[];
    let added=0,firstCandidate=null;
    for(const item of results){
      const url=safeCandidateUrl(item.url);
      if(!url)continue;
      const domain=new URL(url).hostname.toLowerCase();
      const snippet=String([item.description,...(item.extra_snippets||[])].filter(Boolean).join("\\n")).slice(0,4000);
      const candidate={id:crypto.randomUUID(),region:region.name,query:region.query,title:String(item.title||domain).slice(0,300),url,domain,snippet};
      const insert=await env.DB.prepare("INSERT OR IGNORE INTO legal_source_discovery_candidates(id,region,query_text,title,url,domain,snippet,discovered_at) VALUES(?,?,?,?,?,?,?,?)").bind(candidate.id,candidate.region,candidate.query,candidate.title,candidate.url,candidate.domain,candidate.snippet,now()).run();
      if(Number(insert?.meta?.changes||0)>0){added++;if(!firstCandidate)firstCandidate=candidate;}
    }
    totalResults+=results.length;totalAdded+=added;
    if(firstCandidate)firstCandidates.push(firstCandidate);
    completedRegions.push({name:region.name,results:results.length,added});
  }
  const triage=await Promise.all(firstCandidates.map(async candidate=>{
    const ai=await classifyCandidate(env,candidate);
    await env.DB.prepare("UPDATE legal_source_discovery_candidates SET ai_status=?,ai_model=?,ai_analysis_json=? WHERE id=?").bind(ai.status,MODEL,ai.analysis?JSON.stringify(ai.analysis):null,candidate.id).run();
    return {region:candidate.region,status:ai.status};
  }));
  const completedAt=now(),nextRunAt=new Date(Date.now()+6*60*60*1000).toISOString();
  await env.DB.prepare("UPDATE legal_source_discovery_state SET last_region_index=?,last_run_at=?,last_success_at=?,last_http_status=200,last_error=NULL,consecutive_failures=0,next_attempt_at=? WHERE id='global-official-visa-search'").bind(REGIONS.length-1,completedAt,completedAt,nextRunAt).run();
  return {configured:true,queried:true,region:"Global",regions:completedRegions,results:totalResults,added:totalAdded,aiTriage:triage,nextRunAt};
}
export async function adminLegalSourceCandidates(env) {
  const [state,newsState,history,rows]=await Promise.all([
    env.DB.prepare("SELECT last_run_at,last_success_at,next_attempt_at,consecutive_failures,last_http_status,last_error,last_region_index FROM legal_source_discovery_state WHERE id='global-official-visa-search'").first().catch(()=>null),
    env.DB.prepare("SELECT last_run_at,last_success_at,next_attempt_at,consecutive_failures,last_http_status,last_error,last_result_count FROM global_news_discovery_state WHERE id='global-travel-news'").first().catch(()=>null),
    env.DB.prepare("SELECT id,query_text,topic,language,provider,status,result_count,searched_at FROM global_search_queries ORDER BY searched_at DESC LIMIT 25").all().catch(()=>({results:[]})),
    env.DB.prepare("SELECT id,region,title,url,domain,snippet,discovered_at,ai_status,ai_model,ai_analysis_json,review_status FROM legal_source_discovery_candidates ORDER BY CASE review_status WHEN 'needs_review' THEN 0 ELSE 1 END,discovered_at DESC LIMIT 100").all()
  ]);
  return {ok:true,configured:!!env.BRAVE_SEARCH_API_KEY,state,newsState,searchHistory:history.results||[],candidates:(rows.results||[]).map(x=>({...x,ai_analysis:(()=>{try{return JSON.parse(x.ai_analysis_json||"null")}catch{return null}})()}))};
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
    await env.DB.prepare("INSERT INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,active,check_interval_hours) VALUES(?,?,?,?,?,?,?,1,?)").bind(sourceId,code,jurisdiction,topic,agency,String(candidate.title).slice(0,180),verificationUrl,interval).run();
    await env.DB.prepare("UPDATE legal_source_discovery_candidates SET review_status='approved',reviewed_by=?,reviewed_at=?,source_id=?,verification_source_url=? WHERE id=?").bind(admin.id,now(),sourceId,verificationUrl,candidate.id).run();
    return {ok:true,decision:"approved",sourceId};
  }catch{return {ok:false,error:"The source URL may already exist or could not be added.",status:409};}
}
