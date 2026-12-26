/* Scheduled global travel and immigration news collection.
 * Search results are stored as unverified news references with original URLs.
 * They are never promoted into verified visa rules or official legal sources.
 */
const REGIONS=[
  {name:"Africa",query:"Africa travel news visa immigration airline airport border travel advisory latest"},
  {name:"Americas",query:"Americas travel news visa immigration airline airport border travel advisory latest"},
  {name:"Asia-Pacific",query:"Asia Pacific travel news visa immigration airline airport border travel advisory latest"},
  {name:"Europe",query:"Europe travel news visa immigration airline airport border travel advisory latest"},
  {name:"Middle East",query:"Middle East travel news visa immigration airline airport border travel advisory latest"}
];
const now=()=>new Date().toISOString();
function safeNewsUrl(value){
  try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||!u.hostname||u.port&&u.port!=="443")return null;u.hash="";return u.toString();}catch{return null;}
}
export async function runGlobalNewsCollection(env){
  if(!env.DB)throw new Error("D1 binding DB is required for global news collection.");
  if(!env.BRAVE_SEARCH_API_KEY)return {configured:false,queried:false,added:0,reason:"BRAVE_SEARCH_API_KEY is not configured"};
  const state=await env.DB.prepare("SELECT last_success_at,next_attempt_at,consecutive_failures FROM global_news_discovery_state WHERE id='global-travel-news'").first();
  const nowMs=Date.now();
  if(state?.next_attempt_at&&Date.parse(state.next_attempt_at)>nowMs)return {configured:true,queried:false,added:0,reason:"retry backoff",retryAt:state.next_attempt_at};
  if(!Number(state?.consecutive_failures||0)&&state?.last_success_at&&nowMs-Date.parse(state.last_success_at)<6*60*60*1000)return {configured:true,queried:false,added:0,reason:"six-hour news collection cadence",nextRunAt:new Date(Date.parse(state.last_success_at)+6*60*60*1000).toISOString()};
  let added=0,failed=0,lastStatus=200,lastError=null;
  for(const region of REGIONS){
    const queryId=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO global_search_queries(id,query_text,country_code,passport_country_code,traveler_profile,topic,language,provider,status) VALUES(?,?,?,?,?,?,?,?,?)").bind(queryId,region.query,null,null,"global","news","en","Brave News","pending").run();
    const endpoint=new URL("https://api.search.brave.com/res/v1/news/search");
    endpoint.searchParams.set("q",region.query);endpoint.searchParams.set("country","ALL");endpoint.searchParams.set("search_lang","en");endpoint.searchParams.set("count","10");endpoint.searchParams.set("freshness","pw");endpoint.searchParams.set("text_decorations","false");
    let response=null;
    for(let attempt=1;attempt<=2;attempt++){
      try{response=await fetch(endpoint.toString(),{headers:{Accept:"application/json","X-Subscription-Token":env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(12000)});}catch{response=null;}
      if(response&&(response.ok||![429,500,502,503,504].includes(response.status)))break;
      if(attempt<2)await new Promise(resolve=>setTimeout(resolve,300));
    }
    let provider="Brave News";
    if(response&&!response.ok&&[400,403].includes(response.status)){
      const fallback=new URL("https://api.search.brave.com/res/v1/web/search");
      fallback.searchParams.set("q",region.query);fallback.searchParams.set("country","ALL");fallback.searchParams.set("search_lang","en");fallback.searchParams.set("count","10");fallback.searchParams.set("freshness","pw");fallback.searchParams.set("text_decorations","false");
      try{const fallbackResponse=await fetch(fallback.toString(),{headers:{Accept:"application/json","X-Subscription-Token":env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(12000)});if(fallbackResponse.ok){response=fallbackResponse;provider="Brave Web Search (news fallback)";await env.DB.prepare("UPDATE global_search_queries SET provider=? WHERE id=?").bind(provider,queryId).run();}}catch{}
    }
    if(!response||!response.ok){
      failed++;lastStatus=response?.status||null;lastError=response?"Brave News and web-search fallback returned HTTP "+response.status:"Brave News request failed";
      await env.DB.prepare("UPDATE global_search_queries SET status='provider_error' WHERE id=?").bind(queryId).run();
      continue;
    }
    let data;try{data=await response.json();}catch{failed++;lastError="Brave News search returned invalid JSON";await env.DB.prepare("UPDATE global_search_queries SET status='provider_error' WHERE id=?").bind(queryId).run();continue;}
    const rows=Array.isArray(data?.results)?data.results:Array.isArray(data?.news?.results)?data.news.results:Array.isArray(data?.web?.results)?data.web.results:[];
    const seen=new Set();let count=0;
    for(const item of rows){
      const link=safeNewsUrl(item.url);if(!link||seen.has(link))continue;seen.add(link);
      const domain=new URL(link).hostname.toLowerCase(),title=String(item.title||domain).slice(0,240),snippet=String(item.description||item.snippet||"").replace(/<[^>]*>/g," ").slice(0,1200),published=String(item.page_age||item.page_fetched||item.age||"").slice(0,80);
      await env.DB.prepare("INSERT OR IGNORE INTO global_search_results(id,query_id,title,url,domain,snippet,published_at,provider,is_official_verified) VALUES(?,?,?,?,?,?,?,?,0)").bind(crypto.randomUUID(),queryId,title,link,domain,snippet,published||null,provider).run();
      count++;added++;
      if(count>=10)break;
    }
    await env.DB.prepare("UPDATE global_search_queries SET status=?,result_count=? WHERE id=?").bind(count?"success":"empty",count,queryId).run();
  }
  const completed=now();
  if(failed){
    const failures=Math.min(8,Math.max(0,Number(state?.consecutive_failures)||0)+1),minutes=Math.min(360,15*Math.pow(2,failures-1)),retryAt=new Date(Date.now()+minutes*60000).toISOString();
    await env.DB.prepare("UPDATE global_news_discovery_state SET last_run_at=?,next_attempt_at=?,consecutive_failures=?,last_http_status=?,last_error=?,last_result_count=? WHERE id='global-travel-news'").bind(completed,retryAt,failures,lastStatus,String(lastError||"One or more regional news queries failed").slice(0,240),added).run();
    return {configured:true,queried:true,regions:REGIONS.length,added,failed,consecutiveFailures:failures,retryAt};
  }
  const nextRunAt=new Date(Date.now()+6*60*60*1000).toISOString();
  await env.DB.prepare("UPDATE global_news_discovery_state SET last_run_at=?,last_success_at=?,next_attempt_at=?,consecutive_failures=0,last_http_status=200,last_error=NULL,last_result_count=? WHERE id='global-travel-news'").bind(completed,completed,nextRunAt,added).run();
  return {configured:true,queried:true,regions:REGIONS.length,added,failed:0,nextRunAt};
}
