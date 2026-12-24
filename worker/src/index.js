/**
 * FLYSMARTGLOBAL API — Cloudflare Worker + D1
 * Deploy only after creating the D1 binding and setting secrets.
 * All monetary values are stored as provider-reported minor units and original currency.
 */
import { runLegalMonitor, publicLegalSources, publicLegalUpdates, adminLegalChanges, adminLegalSources, reviewLegalChange } from "./legal-monitor.js";
import { handleSupportRequest } from "./support-center.js";
import { sendFreeEmail } from "./email.js";
import { handleAffiliateRedirect, handleAffiliateAdmin } from "./affiliate-links.js";
const SESSION_SECONDS = 60 *  60 * 24 * 14;

const COOKIE = "__Host-fsg_session";
const JSON_HEADERS = {"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status,headers:{...JSON_HEADERS,...headers}});
const fail = (message,status=400) => json({ok:false,error:message},status);
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
const randomId = () => crypto.randomUUID();
const hex = bytes => [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function sha(value){return hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));}
async function derive(password,salt){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:unb64(salt),iterations:210000,hash:"SHA-256"},key,256));}
async function sign(payload,secret){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload)));}
async function claimNominatimSlot(env){
  const gateKey=await sign("emergency-nominatim-global",env.SESSION_SECRET);
  try{
    const gate=await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM auth_attempts WHERE attempt_key=? AND julianday(attempted_at)>julianday('now','-1.2 seconds'))").bind(randomId(),gateKey,gateKey).run();
    return Number(gate?.meta?.changes||0)===1;
  }catch{return false;}
}
function cookieValue(request){const raw=request.headers.get("Cookie")||"";const part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));if(!part)return "";try{return decodeURIComponent(part.slice(COOKIE.length+1));}catch{return "";}}
function setCookie(token,maxAge){return COOKIE+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;}
function clearCookie(){return COOKIE+"=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";}
function allowedOrigins(env){return new Set([env.SITE_ORIGIN,...String(env.SITE_ORIGINS||"").split(",")].map(x=>x.trim()).filter(Boolean));}
function originAllowed(request,env){const origin=request.headers.get("Origin");return !origin || allowedOrigins(env).has(origin);}
function hasSessionCookie(request){return (request.headers.get("Cookie")||"").split(";").some(part=>part.trim().startsWith(COOKIE+"="));}
function cors(request,env){const origin=request.headers.get("Origin");const h={...JSON_HEADERS,"Vary":"Origin"};if(origin&&allowedOrigins(env).has(origin)){h["Access-Control-Allow-Origin"]=origin;h["Access-Control-Allow-Credentials"]="true";h["Access-Control-Allow-Headers"]="Content-Type, X-FSG-CSRF, X-Partner-Secret";h["Access-Control-Allow-Methods"]="GET, POST, PUT, DELETE, OPTIONS";}return h;}
function normalizePlaceText(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function rankGeocodeResults(query,results){
  const normalize=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const q=normalize(query),tokens=[...new Set(q.split(" ").filter(Boolean))];
  if(!tokens.length)return results;
  const score=place=>{
    const name=normalize(place.name),country=normalize(place.country),display=normalize(place.display_name);
    const all=[name,country,display,normalize(place.city),normalize(place.state)].join(" ");
    const countryWords=new Set(country.split(" ")),nameWords=new Set(name.split(" ")),allWords=new Set(all.split(" "));
    const countryMatches=tokens.filter(token=>countryWords.has(token)).length;
    const nameMatches=tokens.filter(token=>nameWords.has(token)).length;
    const allMatches=tokens.filter(token=>allWords.has(token)).length;
    let value=countryMatches*100+nameMatches*50+allMatches*10;
    if(country===q||(tokens.length===1&&country===tokens[0]))value+=500;
    if(name===q)value+=250;
    if(display===q)value+=200;
    if(name.startsWith(q+" ")||display.startsWith(q+" "))value+=100;
    if(allMatches===tokens.length)value+=50;
    return value;
  };
  return results.map((place,index)=>({place,index,score:score(place)})).sort((a,b)=>b.score-a.score||a.index-b.index).map(item=>item.place);
}
const MAX_JSON_BODY_BYTES = 1_048_576;
async function body(request){
  const declared=Number(request.headers.get("Content-Length")||0);
  if(Number.isFinite(declared)&&declared>MAX_JSON_BODY_BYTES)return null;
  if(!request.body)return null;
  const reader=request.body.getReader(),chunks=[];
  let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>MAX_JSON_BODY_BYTES){await reader.cancel("JSON request body exceeds 1 MiB.");return null;}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size);
    let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return JSON.parse(new TextDecoder().decode(bytes));
  }catch{
    try{await reader.cancel();}catch{}
    return null;
  }
}
async function currentUser(request,env){const token=cookieValue(request);if(!token)return null;const [sid,signature]=token.split(".");if(!sid||!signature)return null;const expected=await sign(sid,env.SESSION_SECRET);if(signature!==expected)return null;const row=await env.DB.prepare("SELECT u.id,u.email,u.role,u.status,s.id AS session_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.token_hash=? AND s.expires_at>?").bind(sid,await sha(token),new Date().toISOString()).first();if(!row||row.status!=="active")return null;await env.DB.prepare("UPDATE sessions SET last_seen_at=? WHERE id=? AND julianday(last_seen_at)<julianday('now','-5 minutes')").bind(new Date().toISOString(),row.session_id).run();return row;}
async function audit(env,actor,action,targetType=null,targetId=null,details={}){await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)").bind(randomId(),actor||null,action,targetType,targetId,JSON.stringify(details)).run();}
function validEmail(s){return typeof s==="string"&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);}
async function createAccountActionToken(env,userId,purpose,ttlSeconds){
  const token=hex(crypto.getRandomValues(new Uint8Array(32))),tokenHash=await sha(token);
  await env.DB.prepare("UPDATE account_action_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND purpose=? AND used_at IS NULL").bind(userId,purpose).run();
  await env.DB.prepare("INSERT INTO account_action_tokens(id,user_id,purpose,token_hash,expires_at) VALUES(?,?,?,?,?)").bind(randomId(),userId,purpose,tokenHash,new Date(Date.now()+ttlSeconds*1000).toISOString()).run();
  return token;
}
async function sendAccountActionEmail(env,user,purpose,token){
  const rawBase=String(env.SITE_ORIGIN||"");
  const base=rawBase.endsWith("/")?rawBase.slice(0,-1):rawBase,isVerify=purpose==="verify_email";
  const link=base+(isVerify?"/?verify_email=":"/?reset_password=")+encodeURIComponent(token);
  const subject=isVerify?"Verify your FLYSMARTGLOBAL email":"Reset your FLYSMARTGLOBAL password";
  const explanation=isVerify?"Confirm your email address to activate your account.":"Use this secure link to choose a new password. Your existing sessions will be signed out.";
  const action=isVerify?"Verify email address":"Reset password";
  return sendFreeEmail(env,{from:env.FSG_AUTH_FROM_EMAIL,to:user.email,subject,text:explanation+"\n\n"+action+": "+link+"\n\nThis link can be used once. If you did not request this, ignore this message."});
}
function validDate(s){if(!s)return true;if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const [y,m,d]=s.split("-").map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;}
async function handle(request,env){
  if(!env.DB||!env.SESSION_SECRET||!env.SITE_ORIGIN)return fail("API is not configured",503);
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/",method=request.method;
  if(method==="OPTIONS")return new Response(null,{status:204,headers:cors(request,env)});
  if(!originAllowed(request,env))return fail("Origin not allowed",403);
  if(["POST","PUT","PATCH","DELETE"].includes(method)&&hasSessionCookie(request)&&!request.headers.get("Origin"))return fail("Origin header required for authenticated changes.",403);
  const headers=cors(request,env);
  const affiliateRedirect=await handleAffiliateRedirect(request,env,path,headers);
  if(affiliateRedirect)return affiliateRedirect;
  if(path==="/api/health"&&method==="GET")return json({ok:true,service:"flysmartglobal-api",time:new Date().toISOString()},200,headers);
  
  // Public emergency location lookup. Coordinates are processed transiently and are never written to D1.
  // Public emergency location lookup. Request coordinates are transient and are never written to D1.
  if((path==="/api/emergency/geocode"||path==="/api/emergency/nearby")&&method==="POST"){
    const requestBody=await body(request);
    if(!requestBody||typeof requestBody!=="object")return fail("Invalid location search request.",400);
    const rateKey=await sign("emergency-location|"+(request.headers.get("CF-Connecting-IP")||"unknown"),env.SESSION_SECRET);
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=40)return fail("Emergency location search rate limit reached. Please wait a moment.",429);
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const userAgent=String(env.METNO_USER_AGENT||"FLYSMARTGLOBAL/1.0 (https://flysmartglobal.pages.dev)").slice(0,200);
    if(path==="/api/emergency/geocode"){
      const query=String(requestBody.q||"").trim().slice(0,160),rawLat=requestBody.lat,rawLon=requestBody.lon,lang=["en","es","vi"].includes(requestBody.lang)?requestBody.lang:"en";
      const hasCoordinates=(typeof rawLat==="number"||typeof rawLat==="string"&&rawLat.trim()!=="")&&(typeof rawLon==="number"||typeof rawLon==="string"&&rawLon.trim()!=="");
      if(query.length<2&&!hasCoordinates)return fail("Enter a city/address or share your location.",400);
      let endpoint,reverse=false,lat=NaN,lon=NaN;
      if(query.length>=2)endpoint="https://photon.komoot.io/api/?"+new URLSearchParams({q:query,limit:"8",lang}).toString();
      else{
        reverse=true;lat=Number(rawLat);lon=Number(rawLon);
        if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lon)||lon < -180||lon > 180)return fail("Invalid location coordinates.",400);
        endpoint="https://photon.komoot.io/reverse?"+new URLSearchParams({lat:String(lat),lon:String(lon),lang}).toString();
      }
      let photonResults=null;
      try{
        const response=await fetch(endpoint,{headers:{Accept:"application/json","User-Agent":userAgent},signal:AbortSignal.timeout(10000)});
        if(response.ok){
          const data=await response.json(),features=Array.isArray(data.features)?data.features:[];
          photonResults=features.map(feature=>{
            const p=feature.properties||{},coords=feature.geometry?.coordinates||[];
            return {lat:Number(coords[1]),lon:Number(coords[0]),name:p.name||p.city||p.county||p.state||p.country||"",display_name:[p.name,p.street,p.housenumber,p.city||p.town||p.village,p.state,p.country].filter(Boolean).join(", "),country:p.country||"",country_code:String(p.countrycode||"").toLowerCase(),location_type:String(p.type||p.osm_value||"").toLowerCase(),city:p.city||p.town||p.village||"",state:p.state||""};
          }).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));
          if(photonResults.length)return json({ok:true,results:rankGeocodeResults(query,photonResults),source:"Photon / Komoot"},200,{...headers,"Cache-Control":"no-store"});
        }
      }catch{}
      // Photon may be unavailable. Fall back to the public Nominatim service only
      // through an atomic D1 gate, keeping application-wide fallback traffic below 1 request/second.
      if(!await claimNominatimSlot(env))return fail("Location search is busy. Please wait a moment and try again.",429);
      const nominatimUrl=new URL(reverse?"https://nominatim.openstreetmap.org/reverse":"https://nominatim.openstreetmap.org/search");
      nominatimUrl.search=new URLSearchParams(reverse?{lat:String(lat),lon:String(lon),format:"jsonv2",addressdetails:"1",zoom:"10"}:{q:query,format:"jsonv2",addressdetails:"1",limit:"5","accept-language":lang}).toString();
      try{
        const response=await fetch(nominatimUrl.toString(),{headers:{Accept:"application/json","Accept-Language":lang,"User-Agent":"FLYSMARTGLOBAL/1.0 (https://flysmartglobal.pages.dev)"},signal:AbortSignal.timeout(10000)});
        if(!response.ok)return fail("Location search is temporarily unavailable.",502);
        const payload=await response.json(),items=Array.isArray(payload)?payload:(payload?[payload]:[]);
        const results=items.map(item=>{
          const address=item.address||{};
          return {lat:Number(item.lat),lon:Number(item.lon),name:item.name||String(item.display_name||"").split(",")[0],display_name:item.display_name||item.name||"",country:address.country||"",country_code:String(address.country_code||"").toLowerCase(),location_type:String(item.addresstype||item.type||"").toLowerCase(),city:address.city||address.town||address.village||"",state:address.state||""};
        }).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));
        if(!results.length)return fail("No matching location was found. Try a nearby city or a more specific address.",404);
        return json({ok:true,results:rankGeocodeResults(query,results),source:"OpenStreetMap Nominatim"},200,{...headers,"Cache-Control":"no-store"});
      }catch{return fail("Location search is temporarily unavailable.",502);}
    }
    const lat=Number(requestBody.lat),lon=Number(requestBody.lon),category=String(requestBody.category||"hospital"),requestedLang=String(requestBody.lang||"en").toLowerCase().slice(0,2),lang=["en","es","vi"].includes(requestedLang)?requestedLang:"en",nameTag=lang==="vi"?"name:vi":lang==="es"?"name:es":"name:en";
    const selectors={hospital:'["amenity"~"hospital|clinic"]',police:'["amenity"="police"]',ambulance:'["emergency"~"ambulance_station|ambulance_service"]',fire:'["amenity"="fire_station"]',pharmacy:'["amenity"="pharmacy"]',embassy:'["office"~"diplomatic|embassy|consulate"]',tourist:'["tourism"="information"]',alerts:'["emergency"="phone"]'};
    if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lon)||lon < -180||lon > 180||!selectors[category])return fail("Invalid emergency search parameters.",400);
    const selector=selectors[category],query='[out:json][timeout:20];(node(around:10000,'+lat+','+lon+')'+selector+';way(around:10000,'+lat+','+lon+')'+selector+';relation(around:10000,'+lat+','+lon+')'+selector+';);out center tags 50;';
    let data=null;
    for(const endpoint of ["https://overpass-api.de/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter","https://overpass.openstreetmap.ru/api/interpreter","https://overpass.private.coffee/api/interpreter"]){
      try{
        const response=await fetch(endpoint,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded;charset=UTF-8","User-Agent":userAgent},body:"data="+encodeURIComponent(query),signal:AbortSignal.timeout(6000)});
        if(response.ok){data=await response.json();if(Array.isArray(data?.elements))break;}
      }catch{}
    }
    let places=[],source="OpenStreetMap / Overpass community data";
    if(data&&Array.isArray(data.elements)){
      places=data.elements.map(element=>{
        const tag=element.tags||{},pLat=Number(element.lat??element.center?.lat),pLon=Number(element.lon??element.center?.lon);
        return {name:tag[nameTag]||tag.name||tag["name:en"]||tag.operator||"Nearby service",lat:pLat,lon:pLon,addr:[tag["addr:housenumber"],tag["addr:street"],tag["addr:city"]||tag["addr:town"]].filter(Boolean).join(", "),phone:tag.phone||tag["contact:phone"]||"",website:tag.website||tag["contact:website"]||"",hours:tag.opening_hours||""};
      }).filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lon)).slice(0,50);
    }
    if(!places.length){
      const terms={hospital:"hospital",police:"police station",ambulance:"ambulance station",fire:"fire station",pharmacy:"pharmacy",embassy:"embassy consulate",tourist:"tourist information",alerts:"emergency phone"};
      const distanceKm=(a,b,c,d)=>{const rad=Math.PI/180,da=(c-a)*rad,dl=(d-b)*rad,x=Math.sin(da/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin(dl/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));};
      // Photon can provide location-biased POI results without querying a public Overpass instance.
      try{
        const photonUrl=new URL("https://photon.komoot.io/api/");
        photonUrl.search=new URLSearchParams({q:terms[category],lat:String(lat),lon:String(lon),limit:"30",lang:["en","es","vi"].includes(requestBody.lang)?requestBody.lang:"en"}).toString();
        const response=await fetch(photonUrl.toString(),{headers:{Accept:"application/json","User-Agent":userAgent},signal:AbortSignal.timeout(8000)});
        if(response.ok){
          const payload=await response.json(),features=Array.isArray(payload.features)?payload.features:[];
          const photonPlaces=features.map(feature=>{
            const p=feature.properties||{},coords=feature.geometry?.coordinates||[],pLat=Number(coords[1]),pLon=Number(coords[0]);
            return {name:p.name||p.osm_value||"Nearby service",lat:pLat,lon:pLon,addr:[p.housenumber,p.street,p.city||p.town||p.village,p.state,p.country].filter(Boolean).join(", "),phone:p.phone||p["contact:phone"]||"",website:p.website||p["contact:website"]||"",hours:p.opening_hours||""};
          }).filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lon)&&distanceKm(lat,lon,place.lat,place.lon)<=10).slice(0,30);
          if(photonPlaces.length){places=photonPlaces;source="Photon / Komoot nearby POI fallback";}
        }
      }catch{}
      if(!places.length){
        // Last resort: one user-triggered bounded Nominatim search under the shared 1.2-second app-wide gate.
        if(!await claimNominatimSlot(env))return fail("Nearby search is busy. Please wait a moment and try again.",429);
        const deltaLat=0.09,deltaLon=Math.min(180,deltaLat/Math.max(0.1,Math.cos(lat*Math.PI/180)));
        const viewbox=[lon-deltaLon,lat+deltaLat,lon+deltaLon,lat-deltaLat].join(",");
        const fallbackUrl=new URL("https://nominatim.openstreetmap.org/search");
        fallbackUrl.search=new URLSearchParams({q:terms[category],format:"jsonv2",addressdetails:"1",extratags:"1",limit:"30",viewbox,bounded:"1"}).toString();
        try{
          const response=await fetch(fallbackUrl.toString(),{headers:{Accept:"application/json","Accept-Language":["en","es","vi"].includes(requestBody.lang)?requestBody.lang:"en","User-Agent":"FLYSMARTGLOBAL/1.0 (https://flysmartglobal.pages.dev)"},signal:AbortSignal.timeout(10000)});
          if(!response.ok)return fail("Nearby map data is temporarily unavailable. Try the map search link.",502);
          const payload=await response.json(),items=Array.isArray(payload)?payload:[];
          places=items.map(item=>{
            const extra=item.extratags||{},address=item.address||{},pLat=Number(item.lat),pLon=Number(item.lon);
            return {name:item.name||String(item.display_name||"").split(",")[0]||"Nearby service",lat:pLat,lon:pLon,addr:item.display_name||[address.road,address.suburb,address.city||address.town,address.country].filter(Boolean).join(", "),phone:extra.phone||extra["contact:phone"]||"",website:extra.website||extra["contact:website"]||"",hours:extra.opening_hours||""};
          }).filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lon)&&distanceKm(lat,lon,place.lat,place.lon)<=10).slice(0,30);
          source="OpenStreetMap Nominatim (fallback)";
        }catch{return fail("Nearby map data is temporarily unavailable. Try the map search link.",502);}
      }
    }
    return json({ok:true,source,retrievedAt:new Date().toISOString(),places},200,{...headers,"Cache-Control":"no-store"});
  }

  
  // Privacy-minimal outbound affiliate click measurement. No IP, email or booking data is stored.
  if(path==="/api/affiliate/click"&&method==="POST"){
    const b=await body(request);
    if(!b||typeof b.clickId!=="string"||!/^[0-9a-f-]{36}$/i.test(b.clickId)||typeof b.provider!=="string"||typeof b.category!=="string"||typeof b.language!=="string"||typeof b.sourcePath!=="string")return fail("Invalid affiliate click event.");
    const providers=["Aviasales","Airalo","Airalo eSIM","KKday","Klook","Tiqets","Localrent","Kiwitaxi","Agoda","Booking.com","Hotels.com","Trip.com","VisitorsCoverage","SafetyWing","InsureMyTrip"];
    const categories=["flights","hotels","cars","transfers","tours","esim","insurance","other"];
    if(!providers.includes(b.provider)||!categories.includes(b.category)||!["en","es","vi"].includes(b.language)||!b.sourcePath.startsWith("/")||b.sourcePath.startsWith("//")||b.sourcePath.length>180)return fail("Unsupported affiliate click event.");
    const rateKey=await sha("affiliate-click|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=60)return fail("Click event rate limit reached.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    try{await env.DB.prepare("INSERT INTO affiliate_clicks(click_id,provider,category,language,source_path) VALUES(?,?,?,?,?)").bind(b.clickId,b.provider,b.category,b.language,b.sourcePath).run();}
    catch{return json({ok:true,accepted:false,duplicate:true},200,headers);}
    return json({ok:true,accepted:true},202,headers);
  }


  // Public, jurisdiction-scoped official travel-safety source registry.
  if(path==="/api/travel-safety/sources"&&method==="GET"){
    try{
      const rows=await env.DB.prepare("SELECT s.id,s.active,s.audience,s.last_verified_at,s.verification_status,s.country_code,s.jurisdiction,s.topic,s.agency,s.title,s.url,s.check_interval_hours,s.last_checked_at,s.last_http_status,CASE WHEN s.active=0 OR s.verification_status='inactive' THEN 'inactive' WHEN s.verification_status='needs_recheck' OR s.last_error IS NOT NULL OR EXISTS(SELECT 1 FROM legal_source_changes c WHERE c.source_id=s.id AND c.review_status='needs_review') THEN 'attention' WHEN s.last_checked_at IS NULL THEN 'pending' ELSE 'checked' END AS monitor_status FROM legal_sources s WHERE s.topic LIKE 'travel_safety_%' ORDER BY s.country_code,s.jurisdiction,s.agency").all();
      return json({ok:true,sources:rows.results},200,{...headers,"Cache-Control":"public, max-age=300"});
    }catch{return fail("Travel safety source registry is not configured yet.",503);}
  }

  // Public legal source freshness and reviewed official updates.
  if(path==="/api/legal/sources"&&method==="GET"){
    try{return json(await publicLegalSources(env),200,{...headers,"Cache-Control":"public, max-age=300"});}catch{return fail("Legal source monitoring is not configured yet.",503);}
  }
  if(path==="/api/legal/updates"&&method==="GET"){
    try{return json(await publicLegalUpdates(env),200,{...headers,"Cache-Control":"public, max-age=300"});}catch{return fail("Legal updates are not configured yet.",503);}
  }


    // Public cached fare calendar. Prices are historical/cache-derived, not guaranteed live quotes.
  if(path==="/api/flights/price-calendar"&&method==="GET"){
    if(!env.TRAVELPAYOUTS_API_TOKEN)return json({ok:false,error:"Flight price data is not configured yet."},503,headers);
    const origin=String(url.searchParams.get("origin")||"").toUpperCase();
    const destination=String(url.searchParams.get("destination")||"").toUpperCase();
    const month=String(url.searchParams.get("month")||"");
    const currency=String(url.searchParams.get("currency")||"USD").toUpperCase();
    const market=String(url.searchParams.get("market")||"MX").toUpperCase();
    if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||origin===destination||!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)||!["USD","MXN","EUR","VND"].includes(currency)||!["US","MX","ES","VN"].includes(market))return json({ok:false,error:"Enter valid airport/city codes, month, currency and market."},400,headers);
    const endpoint=new URL("https://api.travelpayouts.com/v2/prices/month-matrix");
    endpoint.search=new URLSearchParams({origin,destination,month:month+"-01",currency,market,show_to_affiliates:"true",token:env.TRAVELPAYOUTS_API_TOKEN}).toString();
    let upstream;
    try{upstream=await fetch(endpoint.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});}catch{return json({ok:false,error:"Flight price source is temporarily unavailable."},502,headers);}
    if(!upstream.ok)return json({ok:false,error:"Flight price source did not return a usable response."},502,headers);
    let data;try{data=await upstream.json();}catch{return json({ok:false,error:"Flight price source returned invalid data."},502,headers);}
    if(data.success===false||!Array.isArray(data.prices))return json({ok:true,source:"Travelpayouts Aviasales Data API",cachedData:true,prices:[],message:"No matching cached fare data was returned for this route and month."},200,{...headers,"Cache-Control":"public, max-age=900"});
    const prices=data.prices.filter(p=>p&&p.show_to_affiliates===true&&p.actual===true&&Number.isFinite(Number(p.value))&&p.depart_date&&p.origin===origin&&p.destination===destination).slice(0,31).map(p=>({price:Number(p.value),currency,departureDate:String(p.depart_date),returnDate:p.return_date?String(p.return_date):null,stops:Number.isFinite(Number(p.number_of_changes))?Number(p.number_of_changes):null,foundAt:p.found_at?String(p.found_at):null,actual:p.actual===true}));
    return json({ok:true,source:"Travelpayouts Aviasales Data API",cachedData:true,prices},200,{...headers,"Cache-Control":"public, max-age=900"});
  }
  if(path==="/api/auth/register"&&method==="POST"){
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    const registrationKey=await sha("register|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const registrationAttempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(registrationKey).first();
    if(registrationAttempts.n>=5)return fail("Too many registration attempts. Try again later.",429);
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),registrationKey).run();
    const b=await body(request);if(!b||!validEmail(b.email)||typeof b.password!=="string"||b.password.length<12||b.password.length>128)return fail("Enter a valid email and a password of 12–128 characters.");
    const email=b.email.trim().toLowerCase();const salt=b64(crypto.getRandomValues(new Uint8Array(16)));const hash=await derive(b.password,salt);const id=randomId();
    try{
      await env.DB.prepare("INSERT INTO users(id,email,password_hash,password_salt) VALUES(?,?,?,?)").bind(id,email,hash,salt).run();
    }catch{
      // Keep registration responses indistinguishable for existing and new addresses.
      const existing=await env.DB.prepare("SELECT id,email,email_verified_at FROM users WHERE email=? AND status='active'").bind(email).first();
      if(existing&&!existing.email_verified_at){
        const verificationToken=await createAccountActionToken(env,existing.id,"verify_email",24*60*60);
        await sendAccountActionEmail(env,existing,"verify_email",verificationToken);
      }
      return json({ok:true,verificationRequired:true,message:"If this address can be registered, check your inbox for verification instructions."},202,headers);
    }
    const token=await createAccountActionToken(env,id,"verify_email",24*60*60);
    await sendAccountActionEmail(env,{id,email},"verify_email",token);
    return json({ok:true,verificationRequired:true,message:"If this address can be registered, check your inbox for verification instructions."},202,headers);
  }
  if(path==="/api/auth/verify-email"&&method==="POST"){
    const b=await body(request),token=typeof b?.token==="string"?b.token:"";
    if(!/^[a-f0-9]{64}$/.test(token))return fail("This verification link is invalid or expired.",400);
    const row=await env.DB.prepare("SELECT t.id,t.user_id FROM account_action_tokens t JOIN users u ON u.id=t.user_id WHERE t.purpose='verify_email' AND t.token_hash=? AND t.used_at IS NULL AND t.expires_at>?").bind(await sha(token),new Date().toISOString()).first();
    if(!row)return fail("This verification link is invalid or expired.",400);
    await env.DB.batch([
      env.DB.prepare("UPDATE account_action_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(row.id),
      env.DB.prepare("UPDATE users SET email_verified_at=COALESCE(email_verified_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(row.user_id)
    ]);
    await audit(env,row.user_id,"account.email.verify","user",row.user_id);
    return json({ok:true,verified:true,message:"Email verified. You can now sign in."},200,headers);
  }
  if(path==="/api/auth/resend-verification"&&method==="POST"){
    const b=await body(request);if(!b||!validEmail(b.email))return fail("Enter a valid email address.");
    const rateKey=await sha("resend-verification|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=5)return fail("Too many requests. Try again later.",429);
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const u=await env.DB.prepare("SELECT id,email,email_verified_at FROM users WHERE email=? AND status='active'").bind(b.email.trim().toLowerCase()).first();
    if(u&&!u.email_verified_at){const token=await createAccountActionToken(env,u.id,"verify_email",24*60*60);await sendAccountActionEmail(env,u,"verify_email",token);}
    return json({ok:true,message:"If the account needs verification, a new link will be sent."},200,headers);
  }
  if(path==="/api/auth/request-password-reset"&&method==="POST"){
    const b=await body(request);if(!b||!validEmail(b.email))return fail("Enter a valid email address.");
    const rateKey=await sha("password-reset|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=5)return fail("Too many requests. Try again later.",429);
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const u=await env.DB.prepare("SELECT id,email,email_verified_at FROM users WHERE email=? AND status='active'").bind(b.email.trim().toLowerCase()).first();
    if(u&&u.email_verified_at){const token=await createAccountActionToken(env,u.id,"reset_password",30*60);await sendAccountActionEmail(env,u,"reset_password",token);}
    return json({ok:true,message:"If a verified account exists for that address, a password-reset link will be sent."},200,headers);
  }
  if(path==="/api/auth/reset-password"&&method==="POST"){
    const b=await body(request),token=typeof b?.token==="string"?b.token:"",password=b?.password;
    if(!/^[a-f0-9]{64}$/.test(token)||typeof password!=="string"||password.length<12||password.length>128)return fail("Use a valid reset link and a password of 12–128 characters.");
    const row=await env.DB.prepare("SELECT id,user_id FROM account_action_tokens WHERE purpose='reset_password' AND token_hash=? AND used_at IS NULL AND expires_at>?").bind(await sha(token),new Date().toISOString()).first();
    if(!row)return fail("This password-reset link is invalid or expired.",400);
    const salt=b64(crypto.getRandomValues(new Uint8Array(16))),hash=await derive(password,salt);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash=?,password_salt=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(hash,salt,row.user_id),
      env.DB.prepare("UPDATE sessions SET expires_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=?").bind(row.user_id),
      env.DB.prepare("UPDATE account_action_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND purpose='reset_password' AND used_at IS NULL").bind(row.user_id)
    ]);
    await audit(env,row.user_id,"account.password.reset","user",row.user_id);
    return json({ok:true,message:"Password updated. Sign in with your new password."},200,{...headers,"Set-Cookie":clearCookie()});
  }
  if(path==="/api/auth/login"&&method==="POST"){
    const b=await body(request);if(!b||!validEmail(b.email)||typeof b.password!=="string"||b.password.length>128)return fail("Invalid email or password.",400);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    const attemptKey=await sha((request.headers.get("CF-Connecting-IP")||"unknown")+"|"+b.email.trim().toLowerCase());
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(attemptKey).first();
    if(attempts.n>=8)return fail("Too many login attempts. Try again in 15 minutes.",429);
    const u=await env.DB.prepare("SELECT id,email,password_hash,password_salt,role,status,email_verified_at FROM users WHERE email=?").bind(b.email.trim().toLowerCase()).first();
    if(!u||u.status!=="active"||await derive(b.password,u.password_salt)!==u.password_hash){
      await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),attemptKey).run();
      return fail("Invalid email or password.",401);
    }
    if(!u.email_verified_at)return fail("Verify your email before signing in. You can request a new verification link.",403);
    return createSession(u.id,u.email,u.role,env,headers);
  }
  if(path==="/api/auth/logout"&&method==="POST"){const user=await currentUser(request,env);if(user)await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(user.session_id).run();return json({ok:true},200,{...headers,"Set-Cookie":clearCookie()});}
  if(path==="/api/auth/me"&&method==="GET"){const u=await currentUser(request,env);return json({ok:true,user:u?{id:u.id,email:u.email,role:u.role}:null},200,headers);}
  if(path==="/api/admin/bootstrap"&&method==="POST"){
    if(!env.ADMIN_BOOTSTRAP_SECRET||request.headers.get("X-FSG-CSRF")!==env.ADMIN_BOOTSTRAP_SECRET)return fail("Bootstrap authorization failed.",403);
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin','super_admin')").first();
    if(count.n>0)return fail("An administrator has already been initialized.",409);
    const b=await body(request);if(!b||!validEmail(b.email)||typeof b.password!=="string"||b.password.length<16)return fail("Provide an email and a password of at least 16 characters.");
    const email=b.email.trim().toLowerCase(),salt=b64(crypto.getRandomValues(new Uint8Array(16))),hash=await derive(b.password,salt),id=randomId();
    try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,password_salt,role,email_verified_at) VALUES(?,?,?,?, 'super_admin',strftime('%Y-%m-%dT%H:%M:%fZ','now'))").bind(id,email,hash,salt).run();}catch{return fail("Could not create the administrator.",409);}
    await audit(env,id,"admin.bootstrap","user",id);return createSession(id,email,"super_admin",env,headers);
  }
  const supportUser=await currentUser(request,env);
  const supportResponse=await handleSupportRequest(request,env,supportUser,headers);
  if(supportResponse)return supportResponse;
  if(path==="/api/partner/apply"&&method==="POST"){
    const b=await body(request);
    if(!b||typeof b.businessName!=="string"||!b.businessName.trim()||b.businessName.length>180||typeof b.countryCode!=="string"||!/^[A-Z]{2}$/.test(b.countryCode)||typeof b.city!=="string"||!b.city.trim()||b.city.length>120||typeof b.businessAddress!=="string"||!b.businessAddress.trim()||b.businessAddress.length>300||typeof b.contactPerson!=="string"||!b.contactPerson.trim()||b.contactPerson.length>160||!validEmail(b.contactEmail)||!b.termsAccepted)return fail("Complete the required business, location, contact and consent fields.");
    const validCountry=await env.DB.prepare("SELECT country_code FROM country_registry WHERE country_code=? AND status='active'").bind(b.countryCode).first();
    if(!validCountry)return fail("Choose a valid ISO country code.");
    const category=await env.DB.prepare("SELECT id FROM service_categories WHERE id=? AND status='active'").bind(String(b.categoryId||"")).first();
    if(!category)return fail("Choose a valid business category.");
    const website=String(b.websiteUrl||"").trim();
    if(website){try{const u=new URL(website);if(!["http:","https:"].includes(u.protocol))return fail("Website must use HTTP or HTTPS.");}catch{return fail("Enter a valid website URL.");}}
    const rateKey=await sha("partner-application|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=5)return fail("Too many applications from this connection. Try again later.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const applicant=await currentUser(request,env);
    if(!applicant)return fail("Create an account or sign in before submitting a partner application.",401);
    const id=randomId();
    const details={businessAddress:b.businessAddress.trim(),description:String(b.description||"").slice(0,4000),services:Array.isArray(b.services)?b.services.slice(0,30).map(x=>String(x).slice(0,180)):[],licenseNotes:String(b.licenseNotes||"").slice(0,1000)};
    await env.DB.prepare("INSERT INTO partner_applications(id,applicant_user_id,business_name,country_code,city,category_id,contact_person,contact_email,contact_phone,website_url,application_json,document_reference_json,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,applicant?.id||null,b.businessName.trim(),b.countryCode,b.city.trim(),category.id,b.contactPerson.trim(),b.contactEmail.trim().toLowerCase(),String(b.contactPhone||"").slice(0,40)||null,website||null,JSON.stringify(details),"[]","pending").run();
    await audit(env,applicant?.id||null,"marketplace.partner_application.submit","partner_application",id,{status:"pending",country_code:b.countryCode,category_id:category.id});
    return json({ok:true,applicationId:id,status:"pending",publicListing:false},201,headers);
  }
  // Public, read-only Destination Marketplace discovery endpoints.
  if(path==="/api/marketplace/geocode"&&method==="POST"){
    const b=await body(request);
    const query=String(b?.query||"").trim().slice(0,180);
    const lang=["en","es","vi"].includes(b?.lang)?b.lang:"en";
    const countryCode=String(b?.countryCode||"").trim().toUpperCase();
    if(query.length<2||countryCode&&!/^[A-Z]{2}$/.test(countryCode))return fail("Enter a valid place name or address.");
    const rateKey=await sha("marketplace-geocode|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=20)return fail("Geocoding rate limit reached.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const searchUrl=new URL("https://photon.komoot.io/api/");
    searchUrl.searchParams.set("q",query);
    searchUrl.searchParams.set("lang",lang);
    searchUrl.searchParams.set("limit","5");
    let response;
    try{response=await fetch(searchUrl.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(7000)});}catch{return fail("Geocoding provider is temporarily unavailable.",502);}
    if(!response.ok)return fail("Geocoding provider is temporarily unavailable.",502);
    const data=await response.json();
    const places=(Array.isArray(data.features)?data.features:[]).map(feature=>{
      const coords=feature?.geometry?.coordinates||[];
      const p=feature?.properties||{};
      return {name:String(p.name||p.street||p.city||p.state||query),city:String(p.city||p.locality||""),region:String(p.state||""),country:String(p.country||""),countryCode:String(p.countrycode||"").toUpperCase(),latitude:Number(coords[1]),longitude:Number(coords[0]),type:String(p.type||"place")};
    }).filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&(!countryCode||!p.countryCode||p.countryCode===countryCode));
    return json({ok:true,language:lang,provider:"Photon / OpenStreetMap",places},200,headers);
  }
  if(path==="/api/marketplace/categories"&&method==="GET"){
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    const rows=await env.DB.prepare("SELECT c.id,c.parent_id,c.slug,c.sort_order,t.name,t.description FROM service_categories c LEFT JOIN service_category_translations t ON t.category_id=c.id AND t.language=? WHERE c.status='active' ORDER BY c.sort_order,c.slug").bind(lang).all();
    return json({ok:true,language:lang,categories:rows.results},200,headers);
  }
  if(path==="/api/marketplace/destinations"&&method==="GET"){
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    const q=String(url.searchParams.get("q")||"").trim().slice(0,100);
    const parentId=String(url.searchParams.get("parentId")||"").trim().slice(0,100);
    const countryCode=String(url.searchParams.get("countryCode")||"").trim().toUpperCase();
    const kind=String(url.searchParams.get("kind")||"").trim();
    if(countryCode&&!/^[A-Z]{2}$/.test(countryCode))return fail("Invalid country code.");
    if(kind&&!["country","region","city","neighborhood","airport","poi_area"].includes(kind))return fail("Invalid destination type.");
    if(kind==="country"&&!parentId&&!q){
      const displayNames=new Intl.DisplayNames([lang],{type:"region"});
      const registry=await env.DB.prepare("SELECT country_code FROM country_registry WHERE status='active' ORDER BY country_code").all();
      const allCountries=registry.results.map(row=>({id:"country-"+row.country_code.toLowerCase(),parent_id:null,kind:"country",country_code:row.country_code,slug:row.country_code.toLowerCase(),name:displayNames.of(row.country_code)||row.country_code}));
      return json({ok:true,language:lang,destinations:allCountries},200,headers);
    }
    let sql="SELECT d.id,d.parent_id,d.kind,d.country_code,d.slug,COALESCE(t.name,te.name,d.slug) AS name FROM destinations d LEFT JOIN destination_translations t ON t.destination_id=d.id AND t.language=? LEFT JOIN destination_translations te ON te.destination_id=d.id AND te.language='en' WHERE d.status='published'";
    const params=[lang];
    if(parentId){sql+=" AND d.parent_id=?";params.push(parentId);}
    if(countryCode){sql+=" AND d.country_code=?";params.push(countryCode);}
    if(kind){sql+=" AND d.kind=?";params.push(kind);}
    if(q){sql+=" AND (COALESCE(t.name,te.name,d.slug) LIKE ? OR d.slug LIKE ?)";params.push("%"+q+"%","%"+q.toLowerCase().replace(/\s+/g,"-")+"%");}
    sql+=" ORDER BY CASE d.kind WHEN 'country' THEN 0 WHEN 'region' THEN 1 WHEN 'city' THEN 2 ELSE 3 END, name LIMIT 100";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,language:lang,destinations:rows.results},200,headers);
  }
  if(path==="/api/marketplace/search"&&method==="GET"){
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    const countryCode=String(url.searchParams.get("countryCode")||"").trim().toUpperCase();
    const destinationId=String(url.searchParams.get("destinationId")||"").trim().slice(0,100);
    const categorySlug=String(url.searchParams.get("category")||"").trim().slice(0,100);
    const q=String(url.searchParams.get("q")||"").trim().slice(0,100);
    const area=String(url.searchParams.get("area")||"").trim().slice(0,100);
    if(countryCode&&!/^[A-Z]{2}$/.test(countryCode))return fail("Invalid country code.");
    let sql="SELECT DISTINCT b.id,b.public_slug,b.country_code,b.source_type,b.source_name,b.source_url,b.source_checked_at,b.verification_status,bt.display_name,bt.short_description,bl.address_line,bl.locality,bl.region,bl.latitude,bl.longitude,(SELECT GROUP_CONCAT(DISTINCT sc.slug) FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id WHERE bs.business_id=b.id AND bs.status='published') AS categories,(SELECT asset_url FROM business_media WHERE business_id=b.id AND status='approved' ORDER BY sort_order LIMIT 1) AS image_url,(SELECT hours_json FROM business_hours WHERE business_id=b.id LIMIT 1) AS hours_json,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='phone' LIMIT 1) AS phone,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='email' LIMIT 1) AS email,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='website' LIMIT 1) AS website FROM businesses b LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' LEFT JOIN business_locations bl ON bl.business_id=b.id AND bl.is_primary=1 WHERE b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed')";
    const params=[lang];
    if(countryCode){sql+=" AND b.country_code=?";params.push(countryCode);}
    if(destinationId){
      const selectedDestination=await env.DB.prepare("SELECT id,kind,parent_id FROM destinations WHERE id=?").bind(destinationId).first();
      if(selectedDestination&&selectedDestination.kind==="neighborhood"&&selectedDestination.parent_id){sql+=" AND bl.destination_id IN (?,?)";params.push(selectedDestination.id,selectedDestination.parent_id);}
      else if(selectedDestination){sql+=" AND bl.destination_id IN (WITH RECURSIVE scope(id) AS (SELECT ? UNION ALL SELECT d.id FROM destinations d JOIN scope s ON d.parent_id=s.id) SELECT id FROM scope)";params.push(destinationId);}
    }
    if(categorySlug){sql+=" AND EXISTS (SELECT 1 FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id WHERE bs.business_id=b.id AND bs.status='published' AND sc.slug=?)";params.push(categorySlug);}
    if(q){sql+=" AND (COALESCE(bt.display_name,bte.display_name,b.legal_name) LIKE ? OR COALESCE(bt.description,bte.description,'') LIKE ?)";params.push("%"+q+"%","%"+q+"%");}
    if(area){sql+=" AND (bl.locality LIKE ? OR bl.region LIKE ? OR bl.address_line LIKE ?)";params.push("%"+area+"%","%"+area+"%","%"+area+"%");}
    sql+=" ORDER BY CASE b.verification_status WHEN 'verified' THEN 0 WHEN 'data_provider_listed' THEN 1 ELSE 2 END, COALESCE(bt.display_name,bte.display_name,b.legal_name) LIMIT 50";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,language:lang,results:rows.results,count:rows.results.length,hasMore:false},200,headers);
  }
  if(path==="/api/marketplace/nearby"&&method==="POST"){
    const b=await body(request);
    const lat=Number(b?.latitude),lon=Number(b?.longitude),radius=Number(b?.radiusKm||25);
    const lang=["en","es","vi"].includes(b?.lang)?b.lang:"en";
    const categorySlug=typeof b?.category==="string"?b.category.slice(0,100):"";
    const countryCode=String(b?.countryCode||"").trim().toUpperCase();
    if(countryCode&&!/^[A-Z]{2}$/.test(countryCode))return fail("Invalid country code.");
    if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lon)||lon < -180||lon > 180||!Number.isFinite(radius)||radius<1||radius>100)return fail("Invalid nearby search coordinates or radius.");
    const rateKey=await sha("marketplace-nearby|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=30)return fail("Nearby search rate limit reached.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const latDelta=radius/110.574;
    const cos=Math.max(0.15,Math.abs(Math.cos(lat*Math.PI/180)));
    const lonDelta=radius/(111.320*cos);
    const sql="SELECT DISTINCT b.id,b.public_slug,b.country_code,b.source_type,b.source_name,b.source_url,b.source_checked_at,b.verification_status,COALESCE(bt.display_name,bte.display_name,b.legal_name) AS display_name,COALESCE(bt.short_description,bte.short_description,'') AS short_description,bl.address_line,bl.locality,bl.region,bl.latitude,bl.longitude,(SELECT GROUP_CONCAT(DISTINCT sc.slug) FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id WHERE bs.business_id=b.id AND bs.status='published') AS categories,(SELECT asset_url FROM business_media WHERE business_id=b.id AND status='approved' ORDER BY sort_order LIMIT 1) AS image_url,(SELECT hours_json FROM business_hours WHERE business_id=b.id LIMIT 1) AS hours_json,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='phone' LIMIT 1) AS phone,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='email' LIMIT 1) AS email,(SELECT contact_value FROM business_contacts WHERE business_id=b.id AND is_public=1 AND contact_type='website' LIMIT 1) AS website FROM businesses b JOIN business_locations bl ON bl.business_id=b.id LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' WHERE b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed') AND bl.latitude BETWEEN ? AND ? AND bl.longitude BETWEEN ? AND ?";
    const params=[lang,lat-latDelta,lat+latDelta,lon-lonDelta,lon+lonDelta];
    let query=sql;
    if(countryCode){query+=" AND b.country_code=?";params.push(countryCode);}
    if(categorySlug)query+=" AND EXISTS (SELECT 1 FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id WHERE bs.business_id=b.id AND bs.status='published' AND sc.slug=?)";
    const rows=await env.DB.prepare(query).bind(...(categorySlug?[...params,categorySlug]:params)).all();
    const radians=x=>x*Math.PI/180;
    const nearby=rows.results.map(row=>({...row,distanceKm:6371*2*Math.asin(Math.sqrt(Math.sin(radians(row.latitude-lat)/2)**2+Math.cos(radians(lat))*Math.cos(radians(row.latitude))*Math.sin(radians(row.longitude-lon)/2)**2))})).filter(row=>row.distanceKm<=radius).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,50);
    return json({ok:true,language:lang,radiusKm:radius,results:nearby,count:nearby.length,locationStored:false},200,headers);
  }
  if(path==="/api/marketplace/offers"&&method==="GET"){
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    const countryCode=String(url.searchParams.get("countryCode")||"").trim().toUpperCase();
    const categorySlug=String(url.searchParams.get("category")||"").trim().slice(0,100);
    const destinationId=String(url.searchParams.get("destinationId")||"").trim().slice(0,100);
    let sql="SELECT o.id,o.provider_name,COALESCE(o.title_"+lang+",o.title_en) AS title,COALESCE(o.description_"+lang+",o.description_en) AS description,o.offer_url,o.terms_text,o.discount_percent,o.price_amount_minor,o.price_currency,o.evidence_url,o.evidence_checked_at,o.valid_from,o.valid_until,o.sponsored,b.public_slug AS business_slug FROM marketplace_offers o LEFT JOIN businesses b ON b.id=o.business_id LEFT JOIN destinations d ON d.id=o.destination_id LEFT JOIN service_categories c ON c.id=o.category_id WHERE o.status='published' AND (o.business_id IS NULL OR (b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed'))) AND (o.valid_from IS NULL OR o.valid_from<=date('now')) AND (o.valid_until IS NULL OR o.valid_until>=date('now'))";
    const params=[];
    if(countryCode){sql+=" AND (d.country_code=? OR b.country_code=?)";params.push(countryCode,countryCode);}
    if(destinationId){
      const selected=await env.DB.prepare("SELECT id FROM destinations WHERE id=?").bind(destinationId).first();
      if(selected){
        const [descendants,ancestors]=await Promise.all([
          env.DB.prepare("WITH RECURSIVE scope(id) AS (SELECT ? UNION ALL SELECT d.id FROM destinations d JOIN scope s ON d.parent_id=s.id) SELECT id FROM scope").bind(destinationId).all(),
          env.DB.prepare("WITH RECURSIVE scope(id,parent_id) AS (SELECT id,parent_id FROM destinations WHERE id=? UNION ALL SELECT d.id,d.parent_id FROM destinations d JOIN scope s ON d.id=s.parent_id) SELECT id FROM scope").bind(destinationId).all()
        ]);
        const scopeIds=[...new Set([...descendants.results.map(x=>x.id),...ancestors.results.map(x=>x.id)])];
        if(scopeIds.length){sql+=" AND o.destination_id IN ("+scopeIds.map(()=>"?").join(",")+")";params.push(...scopeIds);}
      }
    }
    if(categorySlug){sql+=" AND c.slug=?";params.push(categorySlug);}
    sql+=" ORDER BY o.sponsored ASC,o.valid_until ASC LIMIT 50";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,language:lang,offers:rows.results,count:rows.results.length},200,headers);
  }
  const marketplaceBusinessMatch=path.match(/^\/api\/marketplace\/business\/([a-z0-9-]+)$/);
  if(marketplaceBusinessMatch&&method==="GET"){
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    const business=await env.DB.prepare("SELECT b.id,b.public_slug,b.country_code,b.source_type,b.source_name,b.source_url,b.source_checked_at,b.verification_status,CASE WHEN b.created_by_user_id IS NULL AND b.partner_application_id IS NULL THEN 1 ELSE 0 END AS claimable,COALESCE(bt.display_name,bte.display_name,b.legal_name) AS display_name,COALESCE(bt.description,bte.description,'') AS description FROM businesses b LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' WHERE b.public_slug=? AND b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed')").bind(lang,marketplaceBusinessMatch[1]).first();
    if(!business)return fail("Business not found.",404);
    const [locations,contacts,services,media,hours,offers,history]=await Promise.all([
      env.DB.prepare("SELECT address_line,locality,region,country_code,latitude,longitude FROM business_locations WHERE business_id=?").bind(business.id).all(),
      env.DB.prepare("SELECT contact_type,contact_value FROM business_contacts WHERE business_id=? AND is_public=1").bind(business.id).all(),
      env.DB.prepare("SELECT bs.id,sc.slug AS category,COALESCE(st.name,ste.name) AS name,COALESCE(st.description,ste.description,'') AS description,bs.booking_url FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id LEFT JOIN business_service_translations st ON st.service_id=bs.id AND st.language=? LEFT JOIN business_service_translations ste ON ste.service_id=bs.id AND ste.language='en' WHERE bs.business_id=? AND bs.status='published'").bind(lang,business.id).all(),
      env.DB.prepare("SELECT media_type,asset_url,alt_en,alt_es,alt_vi FROM business_media WHERE business_id=? AND status='approved' ORDER BY sort_order").bind(business.id).all(),
      env.DB.prepare("SELECT timezone,hours_json,source_url,source_checked_at FROM business_hours WHERE business_id=?").bind(business.id).all(),
      env.DB.prepare("SELECT provider_name,COALESCE(CASE WHEN ?='es' THEN title_es WHEN ?='vi' THEN title_vi ELSE title_en END,title_en) AS title,COALESCE(CASE WHEN ?='es' THEN description_es WHEN ?='vi' THEN description_vi ELSE description_en END,description_en) AS description,offer_url,terms_text,discount_percent,evidence_checked_at,valid_until FROM marketplace_offers WHERE business_id=? AND status='published' AND (valid_from IS NULL OR valid_from<=date('now')) AND (valid_until IS NULL OR valid_until>=date('now')) ORDER BY valid_until ASC LIMIT 20").bind(lang,lang,lang,lang,business.id).all()
      ,env.DB.prepare("SELECT event_type,created_at FROM business_listing_history WHERE business_id=? AND visibility='public' ORDER BY created_at DESC LIMIT 20").bind(business.id).all()
    ]);
    return json({ok:true,language:lang,business,locations:locations.results,contacts:contacts.results,services:services.results,media:media.results,hours:hours.results,offers:offers.results,history:history.results},200,headers);
  }

  const businessReportMatch=path.match(/^\/api\/marketplace\/business\/([a-z0-9-]+)\/report$/);
  if(businessReportMatch&&method==="POST"){
    const b=await body(request);
    const category=String(b?.category||"");
    const description=typeof b?.description==="string"?b.description.trim():"";
    const email=String(b?.email||"").trim().toLowerCase();
    const evidenceUrl=String(b?.evidenceUrl||"").trim();
    if(!["incorrect_info","closed","duplicate","fraud","safety","other"].includes(category))return fail("Choose a valid report category.");
    if(description.length<10||description.length>3000)return fail("Describe the issue in 10–3000 characters.");
    if(email&&!validEmail(email))return fail("Enter a valid contact email or leave it blank.");
    if(evidenceUrl.length>500)return fail("Evidence URL is too long.");
    if(evidenceUrl){try{const u=new URL(evidenceUrl);if(!["http:","https:"].includes(u.protocol))return fail("Evidence URL must use HTTP or HTTPS.");}catch{return fail("Enter a valid evidence URL.");}}
    const rateKey=await sha("business-listing-report|"+(request.headers.get("CF-Connecting-IP")||"unknown"));
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=5)return fail("Too many listing reports from this connection. Try again later.",429);
    const business=await env.DB.prepare("SELECT id FROM businesses WHERE public_slug=? AND listing_status='published' AND verification_status IN ('verified','data_provider_listed')").bind(businessReportMatch[1]).first();
    if(!business)return fail("Business not found.",404);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const id=randomId();
    await env.DB.prepare("INSERT INTO business_listing_reports(id,business_id,category,description,evidence_url,reporter_email) VALUES(?,?,?,?,?,?)").bind(id,business.id,category,description,evidenceUrl||null,email||null).run();
    return json({ok:true,reportId:id,status:"open"},201,headers);
  }
  const user=await currentUser(request,env);
  const affiliateAdmin=await handleAffiliateAdmin(request,env,path,method,headers,user,audit);
  if(affiliateAdmin)return affiliateAdmin;
  if(path==="/api/global-search"&&method==="GET"){
    const q=String(url.searchParams.get("q")||"").trim().slice(0,100);
    const lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
    if(q.length<2)return fail("Enter at least 2 characters to search.");
    const term="%"+q+"%",limit=8;
    const [destinations,businesses,services,offers,trips]=await Promise.all([
      env.DB.prepare("SELECT d.id,d.kind,d.country_code,d.slug,COALESCE(t.name,te.name,d.slug) AS title,COALESCE(t.intro,te.intro,'') AS description FROM destinations d LEFT JOIN destination_translations t ON t.destination_id=d.id AND t.language=? LEFT JOIN destination_translations te ON te.destination_id=d.id AND te.language='en' WHERE d.status='published' AND (COALESCE(t.name,te.name,d.slug) LIKE ? OR d.slug LIKE ?) ORDER BY CASE d.kind WHEN 'country' THEN 0 WHEN 'city' THEN 1 WHEN 'region' THEN 2 ELSE 3 END,title LIMIT ?").bind(lang,term,term,limit).all(),
      env.DB.prepare("SELECT b.public_slug,COALESCE(bt.display_name,bte.display_name,b.legal_name) AS title,COALESCE(bt.short_description,bte.short_description,'') AS description,b.country_code,bl.locality,bl.region,b.verification_status FROM businesses b LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' LEFT JOIN business_locations bl ON bl.business_id=b.id AND bl.is_primary=1 WHERE b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed') AND (COALESCE(bt.display_name,bte.display_name,b.legal_name) LIKE ? OR COALESCE(bt.description,bte.description,'') LIKE ? OR bl.locality LIKE ? OR bl.region LIKE ?) ORDER BY CASE b.verification_status WHEN 'verified' THEN 0 ELSE 1 END,title LIMIT ?").bind(lang,term,term,term,term,limit).all(),
      env.DB.prepare("SELECT bs.id AS service_id,b.public_slug,COALESCE(st.name,ste.name) AS title,COALESCE(st.description,ste.description,'') AS description,sc.slug AS category,COALESCE(bt.display_name,bte.display_name,b.legal_name) AS business_name,b.country_code FROM business_services bs JOIN businesses b ON b.id=bs.business_id JOIN service_categories sc ON sc.id=bs.category_id LEFT JOIN business_service_translations st ON st.service_id=bs.id AND st.language=? LEFT JOIN business_service_translations ste ON ste.service_id=bs.id AND ste.language='en' LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' WHERE bs.status='published' AND b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed') AND (COALESCE(st.name,ste.name) LIKE ? OR COALESCE(st.description,ste.description,'') LIKE ? OR COALESCE(bt.display_name,bte.display_name,b.legal_name) LIKE ?) ORDER BY title LIMIT ?").bind(lang,lang,term,term,term,limit).all(),
      env.DB.prepare("SELECT o.id,o.provider_name,COALESCE(CASE WHEN ?='es' THEN o.title_es WHEN ?='vi' THEN o.title_vi ELSE o.title_en END,o.title_en) AS title,COALESCE(CASE WHEN ?='es' THEN o.description_es WHEN ?='vi' THEN o.description_vi ELSE o.description_en END,o.description_en) AS description,o.offer_url,o.discount_percent,o.valid_until,b.public_slug,COALESCE(bt.display_name,bte.display_name,b.legal_name) AS business_name FROM marketplace_offers o JOIN businesses b ON b.id=o.business_id LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language=? LEFT JOIN business_translations bte ON bte.business_id=b.id AND bte.language='en' WHERE o.status='published' AND b.listing_status='published' AND b.verification_status IN ('verified','data_provider_listed') AND (o.valid_from IS NULL OR o.valid_from<=date('now')) AND (o.valid_until IS NULL OR o.valid_until>=date('now')) AND (o.title_en LIKE ? OR o.title_es LIKE ? OR o.title_vi LIKE ? OR o.description_en LIKE ? OR o.description_es LIKE ? OR o.description_vi LIKE ?) ORDER BY o.valid_until ASC LIMIT ?").bind(lang,lang,lang,lang,term,term,term,term,term,term,limit).all(),
      user?env.DB.prepare("SELECT id,origin,destination,start_date,end_date,updated_at FROM trips WHERE user_id=? AND (origin LIKE ? OR destination LIKE ?) ORDER BY start_date DESC,updated_at DESC LIMIT ?").bind(user.id,term,term,limit).all():Promise.resolve({results:[]})
    ]);
    return json({ok:true,language:lang,query:q,results:{destinations:destinations.results,businesses:businesses.results,services:services.results,offers:offers.results,myTrips:trips.results},shortcuts:[{type:"flights",title:"Search flights",url:"/#flights"},{type:"guides",title:"Travel guides",url:"/travel-guide/"}],personalResults:user?true:false},200,headers);
  }
  const businessClaimMatch=path.match(/^\/api\/marketplace\/business\/([a-z0-9-]+)\/claim$/);
  if(businessClaimMatch&&method==="POST"){
    if(!user)return fail("Authentication required. Sign in through the Partner Portal first.",401);
    const b=await body(request),evidenceUrl=String(b?.evidenceUrl||"").trim(),message=typeof b?.message==="string"?b.message.trim():"";
    if(!evidenceUrl||evidenceUrl.length>500)return fail("Provide a public HTTPS evidence URL (maximum 500 characters).");
    try{const evidence=new URL(evidenceUrl);if(evidence.protocol!=="https:")return fail("Claim evidence must use HTTPS.");}catch{return fail("Enter a valid evidence URL.");}
    if(message.length<20||message.length>3000)return fail("Explain your authority to represent this business in 20–3000 characters.");
    const application=await env.DB.prepare("SELECT id FROM partner_applications WHERE applicant_user_id=? AND status='approved' ORDER BY reviewed_at DESC LIMIT 1").bind(user.id).first();
    if(!application)return fail("An approved partner application is required before claiming a business.",403);
    const daily=await env.DB.prepare("SELECT COUNT(*) AS n FROM business_claim_requests WHERE claimant_user_id=? AND created_at>datetime('now','-1 day')").bind(user.id).first();
    if(Number(daily?.n||0)>=3)return fail("You have reached the daily business-claim limit. Try again tomorrow.",429);
    const business=await env.DB.prepare("SELECT id,created_by_user_id,partner_application_id FROM businesses WHERE public_slug=? AND listing_status='published' AND verification_status IN ('verified','data_provider_listed') AND created_by_user_id IS NULL AND partner_application_id IS NULL").bind(businessClaimMatch[1]).first();
    if(!business)return fail("Business not found.",404);
    if(business.created_by_user_id)return fail(business.created_by_user_id===user.id?"Your account already manages this business.":"This business already has an assigned owner and cannot be claimed through this form.",409);
    const id=randomId();
    try{await env.DB.prepare("INSERT INTO business_claim_requests(id,business_id,claimant_user_id,partner_application_id,evidence_url,message) VALUES(?,?,?,?,?,?)").bind(id,business.id,user.id,application.id,evidenceUrl,message).run();}
    catch{return fail("A claim is already pending for this business, or the request could not be saved.",409);}
    await audit(env,user.id,"marketplace.business.claim.submit","business_claim_request",id,{business_id:business.id});
    return json({ok:true,id,status:"pending",reviewRequired:true},201,headers);
  }

  // User-owned session management. Only session identifiers and timestamps are exposed; token hashes remain private.
  if(path==="/api/account/sessions"&&method==="GET"){
    if(!user)return fail("Authentication required.",401);
    const rows=await env.DB.prepare("SELECT id,created_at,last_seen_at,expires_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY last_seen_at DESC LIMIT 30").bind(user.id,new Date().toISOString()).all();
    return json({ok:true,sessions:rows.results.map(row=>({...row,current:row.id===user.session_id}))},200,headers);
  }
  if(path==="/api/account/sessions/revoke"&&method==="POST"){
    if(!user)return fail("Authentication required.",401);
    const b=await body(request);
    if(typeof b?.sessionId!=="string"||!b.sessionId)return fail("Choose a valid session.");
    const target=await env.DB.prepare("SELECT id FROM sessions WHERE id=? AND user_id=?").bind(b.sessionId,user.id).first();
    if(!target)return fail("Session not found.",404);
    await env.DB.prepare("DELETE FROM sessions WHERE id=? AND user_id=?").bind(target.id,user.id).run();
    await audit(env,user.id,"account.session.revoke","session",target.id);
    return json({ok:true,currentSessionRevoked:target.id===user.session_id},200,target.id===user.session_id?{...headers,"Set-Cookie":clearCookie()}:headers);
  }
  if(path==="/api/account/sessions/revoke-all"&&method==="POST"){
    if(!user)return fail("Authentication required.",401);
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(user.id).run();
    await audit(env,user.id,"account.sessions.revoke_all","user",user.id);
    return json({ok:true,revokedAll:true},200,{...headers,"Set-Cookie":clearCookie()});
  }

  // Partner self-service. Every query is scoped to the authenticated owner; partners cannot approve or publish their own records.
  if(path==="/api/partner/dashboard"&&method==="GET"){
    if(!user)return fail("Authentication required.",401);
    const [applications,businessRows,claims]=await Promise.all([
      env.DB.prepare("SELECT id,business_name,country_code,city,category_id,contact_person,contact_email,contact_phone,website_url,application_json,status,review_note,created_at,reviewed_at FROM partner_applications WHERE applicant_user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all(),
      env.DB.prepare("SELECT b.id,b.partner_application_id,b.public_slug,b.legal_name,b.country_code,b.source_url,b.verification_status,b.listing_status,b.created_at,bt.display_name,bl.address_line,bl.locality,bl.region FROM businesses b LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language='en' LEFT JOIN business_locations bl ON bl.business_id=b.id AND bl.is_primary=1 WHERE b.created_by_user_id=? ORDER BY b.created_at DESC LIMIT 50").bind(user.id).all(),
      env.DB.prepare("SELECT r.id,r.business_id,b.public_slug,COALESCE(bt.display_name,b.legal_name) AS business_name,r.evidence_url,r.message,r.status,r.admin_note,r.created_at,r.reviewed_at FROM business_claim_requests r JOIN businesses b ON b.id=r.business_id LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language='en' WHERE r.claimant_user_id=? ORDER BY r.created_at DESC LIMIT 50").bind(user.id).all()
    ]);
    const businesses=await Promise.all(businessRows.results.map(async row=>{
      const [translations,services,contacts]=await Promise.all([
        env.DB.prepare("SELECT language,display_name,short_description,description FROM business_translations WHERE business_id=?").bind(row.id).all(),
        env.DB.prepare("SELECT bs.id,bs.status,bs.booking_url,sc.slug AS category_slug,st.language,st.name,st.description FROM business_services bs JOIN service_categories sc ON sc.id=bs.category_id LEFT JOIN business_service_translations st ON st.service_id=bs.id WHERE bs.business_id=? ORDER BY bs.created_at DESC").bind(row.id).all(),
        env.DB.prepare("SELECT contact_type,contact_value,is_public FROM business_contacts WHERE business_id=? ORDER BY contact_type").bind(row.id).all()
      ]);
      return {...row,translations:translations.results,services:services.results,contacts:contacts.results};
    }));
    return json({ok:true,user:{id:user.id,email:user.email},applications:applications.results,businesses,claims:claims.results},200,headers);
  }
  if(path==="/api/partner/businesses"&&method==="POST"){
    if(!user)return fail("Authentication required.",401);
    const b=await body(request);
    if(!b||typeof b.applicationId!=="string")return fail("Choose an approved partner application.");
    const app=await env.DB.prepare("SELECT * FROM partner_applications WHERE id=? AND applicant_user_id=? AND status='approved'").bind(b.applicationId,user.id).first();
    if(!app)return fail("Only an approved application owned by your account can create a business profile.",403);
    const existing=await env.DB.prepare("SELECT id FROM businesses WHERE partner_application_id=?").bind(app.id).first();
    if(existing)return fail("A business profile already exists for this application.",409);
    const nameEn=String(b.nameEn||app.business_name).trim().slice(0,180);
    const address=String(b.addressLine||"").trim().slice(0,240);
    const city=String(b.city||app.city).trim().slice(0,120);
    if(!nameEn||!address||!city)return fail("English business name, full address and city are required.");
    const translations=b.translations&&typeof b.translations==="object"?b.translations:{};
    const slugBase=(String(b.publicSlug||nameEn).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,72)||"partner-business");
    const publicSlug=slugBase+"-"+app.country_code.toLowerCase()+"-"+randomId().slice(0,6);
    const id=randomId(),locationId=randomId();
    const sourceUrl=app.website_url||null;
    const stmts=[
      env.DB.prepare("INSERT INTO businesses(id,partner_application_id,public_slug,legal_name,country_code,source_type,source_name,source_url,verification_status,listing_status,created_by_user_id) VALUES(?,?,?,?,?,'partner','Partner submission',?,'pending_review','pending',?)").bind(id,app.id,publicSlug,app.business_name,app.country_code,sourceUrl,user.id),
      env.DB.prepare("INSERT INTO business_translations(business_id,language,display_name,short_description,description) VALUES(?,?,?,?,?)").bind(id,"en",nameEn,String(translations.en?.shortDescription||"").slice(0,300),String(translations.en?.description||"").slice(0,4000)),
      env.DB.prepare("INSERT INTO business_locations(id,business_id,address_line,locality,region,country_code,is_primary,source_url) VALUES(?,?,?,?,?,?,1,?)").bind(locationId,id,address,city,String(b.region||"").slice(0,120),app.country_code,sourceUrl)
    ];
    for(const language of ["es","vi"]){const item=translations[language];if(item&&typeof item.name==="string"&&item.name.trim())stmts.push(env.DB.prepare("INSERT INTO business_translations(business_id,language,display_name,short_description,description) VALUES(?,?,?,?,?)").bind(id,language,item.name.trim().slice(0,180),String(item.shortDescription||"").slice(0,300),String(item.description||"").slice(0,4000)));}
    if(app.contact_phone)stmts.push(env.DB.prepare("INSERT INTO business_contacts(id,business_id,contact_type,contact_value,is_public) VALUES(?,?, 'phone', ?,1)").bind(randomId(),id,app.contact_phone));
    if(app.website_url)stmts.push(env.DB.prepare("INSERT INTO business_contacts(id,business_id,contact_type,contact_value,is_public) VALUES(?,?, 'website', ?,1)").bind(randomId(),id,app.website_url));
    stmts.push(env.DB.prepare("INSERT INTO business_contacts(id,business_id,contact_type,contact_value,is_public) VALUES(?,?, 'email', ?,0)").bind(randomId(),id,app.contact_email));
    try{await env.DB.batch(stmts);}catch{return fail("Could not create the partner business profile. Please check the details and try again.",409);}
    await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) VALUES(?,?,?,?,?,?)").bind(randomId(),user.id,"business",id,"partner_profile_created","Partner profile created as pending review.").run();
    await audit(env,user.id,"marketplace.partner.business.create","business",id,{application_id:app.id});
    return json({ok:true,id,publicSlug,listingStatus:"pending",verificationStatus:"pending_review"},201,headers);
  }
  const partnerBusinessMatch=path.match(/^\/api\/partner\/businesses\/([A-Za-z0-9-]+)$/);
  if(partnerBusinessMatch&&method==="PUT"){
    if(!user)return fail("Authentication required.",401);
    const business=await env.DB.prepare("SELECT id,country_code,source_url FROM businesses WHERE id=? AND created_by_user_id=?").bind(partnerBusinessMatch[1],user.id).first();
    if(!business)return fail("Business profile not found.",404);
    const b=await body(request);
    if(!b||!b.translations||typeof b.translations.en?.name!=="string"||!b.translations.en.name.trim()||!b.location||typeof b.location.addressLine!=="string"||!b.location.addressLine.trim()||typeof b.location.city!=="string"||!b.location.city.trim())return fail("English business name, full address and city are required.");
    const stmts=[];
    for(const language of ["en","es","vi"]){const item=b.translations[language];if(!item||typeof item.name!=="string"||!item.name.trim())continue;stmts.push(env.DB.prepare("INSERT INTO business_translations(business_id,language,display_name,short_description,description) VALUES(?,?,?,?,?) ON CONFLICT(business_id,language) DO UPDATE SET display_name=excluded.display_name,short_description=excluded.short_description,description=excluded.description").bind(business.id,language,item.name.trim().slice(0,180),String(item.shortDescription||"").slice(0,300),String(item.description||"").slice(0,4000)));}
    stmts.push(env.DB.prepare("UPDATE business_locations SET address_line=?,locality=?,region=? WHERE business_id=? AND is_primary=1").bind(String(b.location.addressLine).trim().slice(0,240),String(b.location.city).trim().slice(0,120),String(b.location.region||"").slice(0,120),business.id));
    stmts.push(env.DB.prepare("UPDATE businesses SET listing_status='pending',verification_status='pending_review',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(business.id));
    if(Array.isArray(b.contacts)){
      stmts.push(env.DB.prepare("DELETE FROM business_contacts WHERE business_id=?").bind(business.id));
      for(const item of b.contacts.slice(0,8)){if(!item||!["phone","email","website","whatsapp","booking_url"].includes(item.type)||typeof item.value!=="string"||!item.value.trim()||item.value.length>500)continue;const publicFlag=item.type==="email"?item.isPublic===true:item.isPublic===true;stmts.push(env.DB.prepare("INSERT INTO business_contacts(id,business_id,contact_type,contact_value,is_public,source_url) VALUES(?,?,?,?,?,?)").bind(randomId(),business.id,item.type,item.value.trim(),publicFlag?1:0,business.source_url));}
    }
    try{await env.DB.batch(stmts);}catch{return fail("Could not save the profile. Please check the details.",409);}
    await audit(env,user.id,"marketplace.partner.business.update","business",business.id,{resubmitted_for_review:true});
    return json({ok:true,id:business.id,listingStatus:"pending",verificationStatus:"pending_review",reviewRequired:true},200,headers);
  }
  const partnerServiceMatch=path.match(/^\/api\/partner\/businesses\/([A-Za-z0-9-]+)\/services$/);
  if(partnerServiceMatch&&method==="POST"){
    if(!user)return fail("Authentication required.",401);
    const business=await env.DB.prepare("SELECT id FROM businesses WHERE id=? AND created_by_user_id=?").bind(partnerServiceMatch[1],user.id).first();
    if(!business)return fail("Business profile not found.",404);
    const b=await body(request);
    const category=await env.DB.prepare("SELECT id FROM service_categories WHERE slug=? AND status='active'").bind(String(b?.categorySlug||"")).first();
    const en=b?.translations?.en;
    if(!category||!en||typeof en.name!=="string"||!en.name.trim())return fail("Choose a service category and provide an English service name.");
    const bookingUrl=String(b.bookingUrl||"").trim();
    if(bookingUrl){try{const parsed=new URL(bookingUrl);if(!["http:","https:"].includes(parsed.protocol))return fail("Booking URL must use HTTP or HTTPS.");}catch{return fail("Enter a valid booking URL.");}}
    const id=randomId(),stmts=[env.DB.prepare("INSERT INTO business_services(id,business_id,category_id,status,booking_url) VALUES(?,?,?,'pending',?)").bind(id,business.id,category.id,bookingUrl.slice(0,500)||null)];
    for(const language of ["en","es","vi"]){const item=b.translations[language];if(item&&typeof item.name==="string"&&item.name.trim())stmts.push(env.DB.prepare("INSERT INTO business_service_translations(service_id,language,name,description) VALUES(?,?,?,?)").bind(id,language,item.name.trim().slice(0,180),String(item.description||"").slice(0,2000)));}
    try{await env.DB.batch(stmts);}catch{return fail("Could not save the service. Check the category and details.",409);}
    await env.DB.prepare("UPDATE businesses SET listing_status='pending',verification_status='pending_review',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(business.id).run();
    await audit(env,user.id,"marketplace.partner.service.create","business_service",id,{business_id:business.id,status:"pending"});
    return json({ok:true,id,status:"pending",reviewRequired:true},201,headers);
  }
  const partnerServiceDelete=path.match(/^\/api\/partner\/businesses\/([A-Za-z0-9-]+)\/services\/([A-Za-z0-9-]+)$/);
  if(partnerServiceDelete&&method==="DELETE"){
    if(!user)return fail("Authentication required.",401);
    const service=await env.DB.prepare("SELECT bs.id,bs.status FROM business_services bs JOIN businesses b ON b.id=bs.business_id WHERE bs.id=? AND b.id=? AND b.created_by_user_id=?").bind(partnerServiceDelete[2],partnerServiceDelete[1],user.id).first();
    if(!service)return fail("Service not found.",404);
    if(service.status==="published")return fail("Published services cannot be deleted. Ask an administrator to suspend them.",409);
    await env.DB.prepare("DELETE FROM business_services WHERE id=?").bind(service.id).run();
    await audit(env,user.id,"marketplace.partner.service.delete","business_service",service.id,{business_id:partnerServiceDelete[1]});
    return json({ok:true,id:service.id},200,headers);
  }

  if(path==="/api/admin/marketplace/claims"&&method==="GET"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const status=String(url.searchParams.get("status")||"").trim();
    let sql="SELECT r.id,r.business_id,b.public_slug,COALESCE(bt.display_name,b.legal_name) AS business_name,r.claimant_user_id,u.email AS claimant_email,r.partner_application_id,r.evidence_url,r.message,r.status,r.admin_note,r.created_at,r.reviewed_at FROM business_claim_requests r JOIN businesses b ON b.id=r.business_id JOIN users u ON u.id=r.claimant_user_id LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language='en'";
    const params=[];
    if(["pending","reviewing","approved","rejected"].includes(status)){sql+=" WHERE r.status=?";params.push(status);}
    sql+=" ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,r.created_at DESC LIMIT 200";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,claims:rows.results},200,headers);
  }
  const businessClaimReviewMatch=path.match(/^\/api\/admin\/marketplace\/claims\/([A-Za-z0-9-]+)$/);
  if(businessClaimReviewMatch&&method==="PUT"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||!["reviewing","approved","rejected"].includes(b.status))return fail("Choose a valid claim review status.");
    const claim=await env.DB.prepare("SELECT id,business_id,claimant_user_id,partner_application_id,status FROM business_claim_requests WHERE id=?").bind(businessClaimReviewMatch[1]).first();
    if(!claim)return fail("Business claim not found.",404);
    const note=String(b.note||"").trim().slice(0,1000);
    if(b.status==="approved"){
      const statements=[
        env.DB.prepare("UPDATE businesses SET created_by_user_id=?,partner_application_id=?,source_type='partner',source_name='Partner-claimed listing',verification_status='pending_review',listing_status='pending',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND created_by_user_id IS NULL AND partner_application_id IS NULL AND EXISTS(SELECT 1 FROM business_claim_requests WHERE id=? AND status IN ('pending','reviewing'))").bind(claim.claimant_user_id,claim.partner_application_id,claim.business_id,claim.id),
        env.DB.prepare("UPDATE business_claim_requests SET status='approved',admin_note=?,reviewed_by_user_id=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status IN ('pending','reviewing') AND EXISTS(SELECT 1 FROM businesses WHERE id=? AND created_by_user_id=?)").bind(note||null,user.id,claim.id,claim.business_id,claim.claimant_user_id),
        env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM business_claim_requests WHERE id=? AND status='approved')").bind(randomId(),user.id,"business_claim_request",claim.id,"claim_approved",note.slice(0,500),claim.id)
      ];
      const results=await env.DB.batch(statements);
      if(Number(results?.[0]?.meta?.changes||0)!==1||Number(results?.[1]?.meta?.changes||0)!==1)return fail("The business already has an owner or this claim is no longer reviewable.",409);
    }else{
      const updated=await env.DB.prepare("UPDATE business_claim_requests SET status=?,admin_note=?,reviewed_by_user_id=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status IN ('pending','reviewing')").bind(b.status,note||null,user.id,claim.id).run();
      if(Number(updated?.meta?.changes||0)!==1)return fail("This claim is no longer reviewable.",409);
      await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) VALUES(?,?,?,?,?,?)").bind(randomId(),user.id,"business_claim_request",claim.id,"claim_"+b.status,note.slice(0,500)).run();
    }
    await audit(env,user.id,"marketplace.business.claim.review","business_claim_request",claim.id,{status:b.status,business_id:claim.business_id});
    return json({ok:true,id:claim.id,status:b.status,ownershipAssigned:b.status==="approved",listingStatus:b.status==="approved"?"pending":undefined},200,headers);
  }

  if(path==="/api/admin/marketplace/reports"&&method==="GET"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const status=String(url.searchParams.get("status")||"").trim();
    let sql="SELECT r.id,r.business_id,b.public_slug,COALESCE(bt.display_name,b.legal_name) AS business_name,r.category,r.description,r.evidence_url,r.reporter_email,r.status,r.admin_note,r.created_at,r.reviewed_at FROM business_listing_reports r JOIN businesses b ON b.id=r.business_id LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language='en'";
    const params=[];
    if(["open","reviewing","resolved","dismissed"].includes(status)){sql+=" WHERE r.status=?";params.push(status);}
    sql+=" ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,r.created_at DESC LIMIT 200";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,reports:rows.results},200,headers);
  }
  const businessReportReviewMatch=path.match(/^\/api\/admin\/marketplace\/reports\/([A-Za-z0-9-]+)$/);
  if(businessReportReviewMatch&&method==="PUT"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||!["reviewing","resolved","dismissed"].includes(b.status))return fail("Choose a valid report review status.");
    const report=await env.DB.prepare("SELECT id,status FROM business_listing_reports WHERE id=?").bind(businessReportReviewMatch[1]).first();
    if(!report)return fail("Listing report not found.",404);
    const note=String(b.note||"").trim().slice(0,1000);
    await env.DB.prepare("UPDATE business_listing_reports SET status=?,admin_note=?,reviewed_by_user_id=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,note||null,user.id,report.id).run();
    await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) VALUES(?,?,?,?,?,?)").bind(randomId(),user.id,"business_listing_report",report.id,"report_"+b.status,note.slice(0,500)).run();
    await audit(env,user.id,"marketplace.business_report.review","business_listing_report",report.id,{status:b.status});
    return json({ok:true,id:report.id,status:b.status},200,headers);
  }

  if(path==="/api/admin/marketplace/partner-applications"&&method==="GET"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const rows=await env.DB.prepare("SELECT id,business_name,country_code,city,category_id,contact_person,contact_email,contact_phone,website_url,application_json,document_reference_json,status,created_at FROM partner_applications ORDER BY created_at DESC LIMIT 200").all();
    return json({ok:true,applications:rows.results},200,headers);
  }
  const partnerApplicationMatch=path.match(/^\/api\/admin\/marketplace\/partner-applications\/([A-Za-z0-9-]+)$/);
  if(partnerApplicationMatch&&method==="PUT"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||!["in_review","approved","rejected"].includes(b.status))return fail("Invalid application review status.");
    const current=await env.DB.prepare("SELECT id,status FROM partner_applications WHERE id=?").bind(partnerApplicationMatch[1]).first();
    if(!current)return fail("Partner application not found.",404);
    await env.DB.prepare("UPDATE partner_applications SET status=?,reviewed_by_user_id=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),review_note=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,user.id,String(b.note||"").slice(0,1000),current.id).run();
    await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) VALUES(?,?,?,?,?,?)").bind(randomId(),user.id,"partner_application",current.id,"application_"+b.status,String(b.note||"").slice(0,500)).run();
    await audit(env,user.id,"marketplace.partner_application.review","partner_application",current.id,{status:b.status});
    return json({ok:true,id:current.id,status:b.status,publicListing:false},200,headers);
  }

  // Admin-only directory and offer moderation. Public publication always requires an explicit admin action.
  if(path==="/api/admin/marketplace/businesses"&&method==="GET"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const status=String(url.searchParams.get("status")||"").trim();
    let sql="SELECT b.id,b.public_slug,b.legal_name,b.country_code,b.source_type,b.source_name,b.source_url,b.source_checked_at,b.verification_status,b.listing_status,b.created_at,bt.display_name,bl.locality,bl.region FROM businesses b LEFT JOIN business_translations bt ON bt.business_id=b.id AND bt.language='en' LEFT JOIN business_locations bl ON bl.business_id=b.id AND bl.is_primary=1";
    const params=[];
    if(["draft","pending","published","suspended","removed"].includes(status)){sql+=" WHERE b.listing_status=?";params.push(status);}
    sql+=" ORDER BY b.created_at DESC LIMIT 200";
    const rows=await env.DB.prepare(sql).bind(...params).all();
    return json({ok:true,businesses:rows.results},200,headers);
  }
  if(path==="/api/admin/marketplace/businesses"&&method==="POST"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||typeof b.publicSlug!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.publicSlug)||b.publicSlug.length>100||typeof b.countryCode!=="string"||!/^[A-Z]{2}$/.test(b.countryCode)||!["partner","data_provider","editorial"].includes(b.sourceType))return fail("Invalid business identity or source details.");
    const validCountry=await env.DB.prepare("SELECT country_code FROM country_registry WHERE country_code=? AND status='active'").bind(b.countryCode).first();
    if(!validCountry)return fail("Choose a valid ISO country code.");
    const translations=b.translations&&typeof b.translations==="object"?b.translations:{};
    if(!translations.en||typeof translations.en.name!=="string"||!translations.en.name.trim()||translations.en.name.length>180)return fail("An English business name is required.");
    const location=b.location&&typeof b.location==="object"?b.location:null;
    if(!location||typeof location.addressLine!=="string"||location.addressLine.length>240||typeof location.locality!=="string"||location.locality.length>120)return fail("A business address and city are required.");
    const lat=location.latitude==null?null:Number(location.latitude),lon=location.longitude==null?null:Number(location.longitude);
    if((lat!==null&&(!Number.isFinite(lat)||lat < -90||lat > 90))||(lon!==null&&(!Number.isFinite(lon)||lon < -180||lon > 180)))return fail("Invalid business coordinates.");
    const sourceUrl=typeof b.sourceUrl==="string"?b.sourceUrl.trim():"";
    if(sourceUrl){try{const u=new URL(sourceUrl);if(!["http:","https:"].includes(u.protocol))return fail("Invalid source URL.");}catch{return fail("Invalid source URL.");}}
    const sourceCheckedAt=String(b.sourceCheckedAt||"").slice(0,40)||null;
    if(sourceCheckedAt&&!validDate(sourceCheckedAt.slice(0,10)))return fail("Source check date must be a valid YYYY-MM-DD date.");
    const id=randomId();
    const verification=b.sourceType==="partner"?"pending_review":"unverified";
    try{
      await env.DB.prepare("INSERT INTO businesses(id,public_slug,legal_name,country_code,source_type,source_name,source_url,source_checked_at,verification_status,listing_status,created_by_user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,b.publicSlug,b.legalName?String(b.legalName).slice(0,180):null,b.countryCode,b.sourceType,String(b.sourceName||"").slice(0,120)||null,sourceUrl||null,sourceCheckedAt,verification,"pending",user.id).run();
      for(const language of ["en","es","vi"]){
        const item=translations[language];
        if(item&&typeof item.name==="string"&&item.name.trim()){
          await env.DB.prepare("INSERT INTO business_translations(business_id,language,display_name,short_description,description) VALUES(?,?,?,?,?)").bind(id,language,item.name.trim().slice(0,180),String(item.shortDescription||"").slice(0,300),String(item.description||"").slice(0,4000)).run();
        }
      }
      await env.DB.prepare("INSERT INTO business_locations(id,business_id,destination_id,address_line,locality,region,country_code,latitude,longitude,service_area_json,is_primary,source_url,source_checked_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(randomId(),id,location.destinationId||null,location.addressLine.slice(0,240),location.locality.slice(0,120),String(location.region||"").slice(0,120),b.countryCode,lat,lon,JSON.stringify(Array.isArray(location.serviceAreas)?location.serviceAreas.slice(0,20):[]),1,sourceUrl||null,sourceCheckedAt).run();
      if(Array.isArray(b.contacts)){
        for(const item of b.contacts.slice(0,10)){
          if(!item||!["phone","email","website","whatsapp","booking_url","social"].includes(item.type)||typeof item.value!=="string"||!item.value.trim()||item.value.length>500)continue;
          await env.DB.prepare("INSERT INTO business_contacts(id,business_id,contact_type,contact_value,is_public,source_url,source_checked_at) VALUES(?,?,?,?,?,?,?)").bind(randomId(),id,item.type,item.value.trim(),item.isPublic===true?1:0,sourceUrl||null,String(b.sourceCheckedAt||"").slice(0,40)||null).run();
        }
      }
      if(Array.isArray(b.services)){
        for(const service of b.services.slice(0,30)){
          const category=await env.DB.prepare("SELECT id FROM service_categories WHERE slug=? AND status='active'").bind(String(service?.categorySlug||"")).first();
          if(!category)continue;
          const serviceId=randomId();
          await env.DB.prepare("INSERT INTO business_services(id,business_id,category_id,destination_id,status,booking_url) VALUES(?,?,?,?,?,?)").bind(serviceId,id,category.id,service.destinationId||null,"pending",String(service.bookingUrl||"").slice(0,500)||null).run();
          const serviceTranslations=service.translations&&typeof service.translations==="object"?service.translations:{};
          for(const language of ["en","es","vi"]){const item=serviceTranslations[language];if(item&&typeof item.name==="string"&&item.name.trim())await env.DB.prepare("INSERT INTO business_service_translations(service_id,language,name,description) VALUES(?,?,?,?)").bind(serviceId,language,item.name.trim().slice(0,180),String(item.description||"").slice(0,2000)).run();}
        }
      }
    }catch{return fail("Could not create business record. Check for a duplicate public slug and valid related records.",409);}
    await audit(env,user.id,"marketplace.business.create","business",id,{source_type:b.sourceType,listing_status:"pending"});
    await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note) VALUES(?,?,?,?,?,?)").bind(randomId(),user.id,"business",id,"created_pending","New business record is pending review.").run();
    return json({ok:true,id,listingStatus:"pending",verificationStatus:verification},201,headers);
  }
  const adminBusinessStatusMatch=path.match(/^\/api\/admin\/marketplace\/businesses\/([A-Za-z0-9-]+)\/status$/);
  if(adminBusinessStatusMatch&&method==="PUT"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    const listingStatus=b?.listingStatus,verificationStatus=b?.verificationStatus;
    if(listingStatus&&!["draft","pending","published","suspended","removed"].includes(listingStatus))return fail("Invalid listing status.");
    if(verificationStatus&&!["unverified","pending_review","verified","data_provider_listed","rejected","expired"].includes(verificationStatus))return fail("Invalid verification status.");
    const current=await env.DB.prepare("SELECT id,source_url,source_checked_at,verification_status FROM businesses WHERE id=?").bind(adminBusinessStatusMatch[1]).first();
    if(!current)return fail("Business not found.",404);
    const sourceUrl=b.sourceUrl!==undefined?String(b.sourceUrl||"").trim():String(current.source_url||"");
    const sourceCheckedAt=b.sourceCheckedAt!==undefined?String(b.sourceCheckedAt||"").trim():String(current.source_checked_at||"");
    if(sourceUrl){try{const parsed=new URL(sourceUrl);if(!["http:","https:"].includes(parsed.protocol))return fail("Source URL must use HTTP or HTTPS.");}catch{return fail("Enter a valid source URL.");}}
    if(sourceCheckedAt&&!validDate(sourceCheckedAt.slice(0,10)))return fail("Source check date must be a valid YYYY-MM-DD date.");
    if(verificationStatus==="verified"&&(b.confirmed!==true||!sourceUrl||!sourceCheckedAt||!validDate(sourceCheckedAt.slice(0,10))))return fail("Confirm source review and provide a source URL with a valid source-check date before marking verified.");
    if(verificationStatus==="data_provider_listed"&&(b.confirmed!==true||!sourceUrl||!sourceCheckedAt||!validDate(sourceCheckedAt.slice(0,10))))return fail("Confirm the data-provider source and provide a source URL with a valid source-check date before listing.");
    const nextVerification=verificationStatus||current.verification_status;
    if(listingStatus==="published"&&!["verified","data_provider_listed"].includes(nextVerification))return fail("Only source-verified or approved data-provider businesses can be published.");
    if(listingStatus==="published"&&(!sourceUrl||!sourceCheckedAt||!validDate(sourceCheckedAt.slice(0,10))))return fail("A published business needs a source URL and a valid source-check date.");
    if(listingStatus==="published"){
      const ready=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM business_translations WHERE business_id=? AND language='en' AND display_name<>'') AS names,(SELECT COUNT(*) FROM business_locations WHERE business_id=?) AS locations").bind(current.id,current.id).first();
      if(!ready.names||!ready.locations)return fail("A published business needs an English display name and a location.");
    }
    await env.DB.prepare("UPDATE businesses SET source_url=?,source_checked_at=?,listing_status=CASE WHEN ? IN ('unverified','pending_review','rejected','expired') THEN 'suspended' ELSE COALESCE(?,listing_status) END,verification_status=COALESCE(?,verification_status),approved_by_user_id=CASE WHEN ?='published' THEN ? ELSE approved_by_user_id END,approved_at=CASE WHEN ?='published' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE approved_at END,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(sourceUrl||null,sourceCheckedAt||null,verificationStatus||"",listingStatus||null,verificationStatus||null,listingStatus||"",user.id,listingStatus||"",current.id).run();
    if(listingStatus==="published")await env.DB.prepare("UPDATE business_services SET status='published',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE business_id=? AND status IN ('draft','pending')").bind(current.id).run();
    if(listingStatus==="suspended"||listingStatus==="removed")await env.DB.prepare("UPDATE business_services SET status='suspended',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE business_id=? AND status='published'").bind(current.id).run();
    await env.DB.prepare("INSERT INTO marketplace_moderation_events(id,actor_user_id,entity_type,entity_id,action,note,details_json) VALUES(?,?,?,?,?,?,?)").bind(randomId(),user.id,"business",current.id,"status_updated",String(b.note||"").slice(0,500),JSON.stringify({listingStatus:listingStatus||null,verificationStatus:verificationStatus||null})).run();
    await audit(env,user.id,"marketplace.business.status.update","business",current.id,{listing_status:listingStatus||null,verification_status:verificationStatus||null});
    return json({ok:true,id:current.id,listingStatus:listingStatus||null,verificationStatus:verificationStatus||null},200,headers);
  }
  if(path==="/api/admin/marketplace/offers"&&method==="GET"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const rows=await env.DB.prepare("SELECT id,provider_name,title_en,offer_url,evidence_url,evidence_checked_at,valid_from,valid_until,status,sponsored FROM marketplace_offers ORDER BY created_at DESC LIMIT 200").all();
    return json({ok:true,offers:rows.results},200,headers);
  }
  if(path==="/api/admin/marketplace/offers"&&method==="POST"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||typeof b.providerName!=="string"||!b.providerName.trim()||typeof b.titleEn!=="string"||!b.titleEn.trim()||typeof b.offerUrl!=="string"||typeof b.evidenceUrl!=="string"||!b.evidenceCheckedAt||!validDate(b.evidenceCheckedAt)||!validDate(b.validFrom)||!validDate(b.validUntil))return fail("Offer provider, English title, URLs, source-check date and valid dates are required.");
    if(b.validFrom&&b.validUntil&&b.validUntil<b.validFrom)return fail("Offer end date cannot be before its start date.");
    if(b.discountPercent!=null&&(!Number.isFinite(Number(b.discountPercent))||Number(b.discountPercent)<0||Number(b.discountPercent)>100))return fail("Discount must be between 0 and 100 percent.");
    if(b.priceAmountMinor!=null&&(!Number.isSafeInteger(b.priceAmountMinor)||b.priceAmountMinor<0))return fail("Offer price must be a non-negative integer in minor currency units.");
    if(b.priceCurrency&&!/^[A-Z]{3}$/.test(b.priceCurrency))return fail("Price currency must be a three-letter ISO currency code.");
    for(const [table,id] of [["businesses",b.businessId],["business_services",b.serviceId],["destinations",b.destinationId],["service_categories",b.categoryId]])if(id){const exists=await env.DB.prepare("SELECT id FROM "+table+" WHERE id=?").bind(id).first();if(!exists)return fail("An offer reference does not exist: "+table+".");}
    for(const value of [b.offerUrl,b.evidenceUrl]){try{const u=new URL(value);if(!["http:","https:"].includes(u.protocol))return fail("Offer and evidence URLs must use HTTP or HTTPS.");}catch{return fail("Offer and evidence URLs must be valid.");}}
    const id=randomId();
    await env.DB.prepare("INSERT INTO marketplace_offers(id,business_id,service_id,destination_id,category_id,provider_name,title_en,title_es,title_vi,description_en,description_es,description_vi,offer_url,terms_text,discount_percent,price_amount_minor,price_currency,evidence_url,evidence_checked_at,valid_from,valid_until,status,sponsored) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,b.businessId||null,b.serviceId||null,b.destinationId||null,b.categoryId||null,b.providerName.trim().slice(0,180),b.titleEn.trim().slice(0,180),String(b.titleEs||"").slice(0,180)||null,String(b.titleVi||"").slice(0,180)||null,String(b.descriptionEn||"").slice(0,3000),String(b.descriptionEs||"").slice(0,3000)||null,String(b.descriptionVi||"").slice(0,3000)||null,b.offerUrl,String(b.termsText||"").slice(0,2000),Number.isFinite(Number(b.discountPercent))?Number(b.discountPercent):null,Number.isSafeInteger(b.priceAmountMinor)?b.priceAmountMinor:null,String(b.priceCurrency||"").slice(0,3)||null,b.evidenceUrl,b.evidenceCheckedAt,b.validFrom||null,b.validUntil||null,"pending",b.sponsored===true?1:0).run();
    await audit(env,user.id,"marketplace.offer.create","offer",id,{status:"pending"});
    return json({ok:true,id,status:"pending"},201,headers);
  }
  const adminOfferStatusMatch=path.match(/^\/api\/admin\/marketplace\/offers\/([A-Za-z0-9-]+)\/status$/);
  if(adminOfferStatusMatch&&method==="PUT"){
    if(!user||!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const b=await body(request);
    if(!b||!["draft","pending","published","suspended","expired"].includes(b.status))return fail("Invalid offer status.");
    const offer=await env.DB.prepare("SELECT id,evidence_url,evidence_checked_at,valid_until FROM marketplace_offers WHERE id=?").bind(adminOfferStatusMatch[1]).first();
    if(!offer)return fail("Offer not found.",404);
    if(b.status==="published"&&(!offer.evidence_url||!offer.evidence_checked_at||!validDate(offer.evidence_checked_at)||(offer.valid_until&&offer.valid_until<new Date().toISOString().slice(0,10))))return fail("An offer needs current evidence and a non-expired validity period before publication.");
    await env.DB.prepare("UPDATE marketplace_offers SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,offer.id).run();
    await audit(env,user.id,"marketplace.offer.status.update","offer",offer.id,{status:b.status});
    return json({ok:true,id:offer.id,status:b.status},200,headers);
  }



  // Non-custodial wallet account directory: informational fiat ledgers only.
  // No deposits, withdrawals, payments, FX execution, crypto or token transfers.
  if(path==="/api/wallet"&&method==="GET"){
    if(!user)return fail("Authentication required.",401);
    const [assets,wallets]=await Promise.all([
      env.DB.prepare("SELECT asset_code,asset_name,asset_kind,decimals,enabled,transferable,redeemable,legal_review_required FROM wallet_assets WHERE enabled=1 AND asset_kind='fiat' ORDER BY CASE asset_code WHEN 'USD' THEN 1 WHEN 'MXN' THEN 2 WHEN 'EUR' THEN 3 WHEN 'VND' THEN 4 ELSE 5 END").all(),
      env.DB.prepare("SELECT w.id,w.asset_code,a.asset_name,a.decimals,COALESCE((SELECT SUM(CASE e.direction WHEN 'credit' THEN e.amount_minor ELSE -e.amount_minor END) FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id WHERE e.account_id=w.available_account_id AND t.status='posted'),0) AS available_minor,COALESCE((SELECT SUM(CASE e.direction WHEN 'credit' THEN e.amount_minor ELSE -e.amount_minor END) FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id WHERE e.account_id=w.pending_account_id AND t.status='posted'),0) AS pending_minor,w.created_at FROM user_wallets w JOIN wallet_assets a ON a.asset_code=w.asset_code WHERE w.user_id=? ORDER BY w.created_at").bind(user.id).all()
    ]);
    return json({ok:true,assets:assets.results,wallets:wallets.results,mode:"informational_only",moneyMovementEnabled:false,cryptoEnabled:false},200,headers);
  }
  if(path==="/api/wallet"&&method==="POST"){
    if(!user)return fail("Authentication required.",401);
    const b=await body(request);
    const assetCode=typeof b?.assetCode==="string"?b.assetCode.toUpperCase():"";
    if(!/^(USD|MXN|EUR|VND)$/.test(assetCode))return fail("Choose an available display currency: USD, MXN, EUR or VND.");
    const asset=await env.DB.prepare("SELECT asset_code FROM wallet_assets WHERE asset_code=? AND enabled=1 AND asset_kind='fiat'").bind(assetCode).first();
    if(!asset)return fail("This wallet asset is not enabled.",403);
    const existing=await env.DB.prepare("SELECT id,asset_code FROM user_wallets WHERE user_id=? AND asset_code=?").bind(user.id,assetCode).first();
    if(existing)return json({ok:true,wallet:existing,created:false,moneyMovementEnabled:false},200,headers);
    const walletId=randomId(),availableId=randomId(),pendingId=randomId();
    try{
      await env.DB.batch([
        env.DB.prepare("INSERT INTO ledger_accounts(id,owner_user_id,asset_code,account_code,account_type) VALUES(?,?,?,?, 'user_available')").bind(availableId,user.id,assetCode,"default"),
        env.DB.prepare("INSERT INTO ledger_accounts(id,owner_user_id,asset_code,account_code,account_type) VALUES(?,?,?,?, 'user_pending')").bind(pendingId,user.id,assetCode,"default"),
        env.DB.prepare("INSERT INTO user_wallets(id,user_id,asset_code,available_account_id,pending_account_id) VALUES(?,?,?,?,?)").bind(walletId,user.id,assetCode,availableId,pendingId)
      ]);
    }catch{
      const raced=await env.DB.prepare("SELECT id,asset_code FROM user_wallets WHERE user_id=? AND asset_code=?").bind(user.id,assetCode).first();
      if(raced)return json({ok:true,wallet:raced,created:false,moneyMovementEnabled:false},200,headers);
      return fail("Could not create this wallet account.",409);
    }
    await audit(env,user.id,"wallet.account.created","wallet",walletId,{assetCode});
    return json({ok:true,wallet:{id:walletId,asset_code:assetCode},created:true,moneyMovementEnabled:false},201,headers);
  }
  if(path.startsWith("/api/")&&!user&&!(path==="/api/partner/postback"&&method==="POST"))return fail("Authentication required.",401);

  // Trusted contacts and consent-based live Safe Trip sharing.
  if(path==="/api/safe-trip/contacts"&&method==="GET"){
    const rows=await env.DB.prepare("SELECT MIN(c.id) id,CASE WHEN SUM(CASE WHEN c.status='accepted' THEN 1 ELSE 0 END)>0 THEN 'accepted' ELSE 'pending' END status,u.email,MAX(c.created_at) created_at,MAX(CASE WHEN c.contact_user_id=? THEN 1 ELSE 0 END) incoming FROM trusted_contacts c JOIN users u ON u.id=CASE WHEN c.owner_id=? THEN c.contact_user_id ELSE c.owner_id END WHERE c.owner_id=? OR c.contact_user_id=? GROUP BY u.id ORDER BY MAX(c.created_at) DESC").bind(user.id,user.id,user.id,user.id).all();
    return json({ok:true,contacts:rows.results.map(x=>({...x,incoming:!!x.incoming}))},200,headers);
  }
  if(path==="/api/safe-trip/invite"&&method==="POST"){
    const b=await body(request);if(!b||!validEmail(b.email)||b.email.trim().toLowerCase()===user.email.toLowerCase())return fail("Enter another registered user's valid email.");
    const target=await env.DB.prepare("SELECT id FROM users WHERE email=? AND status='active'").bind(b.email.trim().toLowerCase()).first();
    if(!target)return fail("No active FLYSMARTGLOBAL account found for that email.",404);
    const existing=await env.DB.prepare("SELECT id,status FROM trusted_contacts WHERE (owner_id=? AND contact_user_id=?) OR (owner_id=? AND contact_user_id=?)").bind(user.id,target.id,target.id,user.id).first();
    if(existing)return fail("A contact request or connection already exists.",409);
    await env.DB.prepare("INSERT INTO trusted_contacts(id,owner_id,contact_user_id,status) VALUES(?,?,?,'pending')").bind(randomId(),user.id,target.id).run();
    await audit(env,user.id,"safe_trip.contact.invite","user",target.id);
    return json({ok:true},201,headers);
  }
  const contactMatch=path.match(/^\/api\/safe-trip\/contacts\/([\w-]+)\/accept$/);
  if(contactMatch&&method==="POST"){
    const invite=await env.DB.prepare("SELECT owner_id,contact_user_id FROM trusted_contacts WHERE id=? AND contact_user_id=? AND status='pending'").bind(contactMatch[1],user.id).first();
    if(!invite)return fail("Invitation not found.",404);
    await env.DB.prepare("UPDATE trusted_contacts SET status='accepted',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(contactMatch[1]).run();
    const reciprocal=await env.DB.prepare("SELECT id FROM trusted_contacts WHERE owner_id=? AND contact_user_id=?").bind(user.id,invite.owner_id).first();
    if(!reciprocal)await env.DB.prepare("INSERT INTO trusted_contacts(id,owner_id,contact_user_id,status) VALUES(?,?,?,'accepted')").bind(randomId(),user.id,invite.owner_id).run();
    await audit(env,user.id,"safe_trip.contact.accept","contact",contactMatch[1]);return json({ok:true},200,headers);
  }
  const rejectMatch=path.match(/^\/api\/safe-trip\/contacts\/([\w-]+)$/);
  if(rejectMatch&&method==="DELETE"){
    const r=await env.DB.prepare("DELETE FROM trusted_contacts WHERE id=? AND (owner_id=? OR contact_user_id=?)").bind(rejectMatch[1],user.id,user.id).run();
    return json({ok:true,changed:!!r.meta.changes},200,headers);
  }
  if(path==="/api/safe-trip/share/start"&&method==="POST"){
    const b=await body(request);if(!b||![0,30,60,240].includes(Number(b.durationMinutes??240)))return fail("Choose a valid sharing duration.");
    const allowed=await env.DB.prepare("SELECT COUNT(*) n FROM trusted_contacts WHERE status='accepted' AND (owner_id=? OR contact_user_id=?)").bind(user.id,user.id).first();
    if(!allowed.n)return fail("Add and accept at least one trusted contact before sharing.",400);
    const raw=b.rideDetails&&typeof b.rideDetails==="object"?b.rideDetails:{};
    const clean=k=>typeof raw[k]==="string"?raw[k].trim().slice(0,({company:80,plate:24,color:40,model:80,driver:80,pickup:180,destination:180}[k]||0)):"";
    const ride={company:clean("company"),plate:clean("plate"),color:clean("color"),model:clean("model"),driver:clean("driver"),pickup:clean("pickup"),destination:clean("destination")};
    const minutes=Number(b.durationMinutes),durationMs=minutes===0?4*60*60*1000:minutes*60*1000;
    await env.DB.prepare("UPDATE live_shares SET active=0,stopped_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ride_company='',vehicle_plate='',vehicle_color='',vehicle_model='',driver_name='',pickup='',destination='' WHERE owner_id=? AND active=1").bind(user.id).run();
    await env.DB.prepare("DELETE FROM live_locations WHERE share_id IN (SELECT id FROM live_shares WHERE owner_id=? AND active=0)").bind(user.id).run();
    const id=randomId(),expiresAt=new Date(Date.now()+durationMs).toISOString();
    await env.DB.prepare("INSERT INTO live_shares(id,owner_id,active,expires_at,share_minutes,ride_company,vehicle_plate,vehicle_color,vehicle_model,driver_name,pickup,destination) VALUES(?,?,1,?,?,?,?,?,?,?,?,?)").bind(id,user.id,expiresAt,minutes,ride.company,ride.plate,ride.color,ride.model,ride.driver,ride.pickup,ride.destination).run();
    await audit(env,user.id,"safe_trip.share.start","live_share",id,{expiresAt,shareMinutes:minutes});
    return json({ok:true,shareId:id,expiresAt},201,headers);
  }
  if(path==="/api/safe-trip/share/location"&&method==="POST"){
    const b=await body(request);if(!b||typeof b.shareId!=="string"||!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude)||Math.abs(b.latitude)>90||Math.abs(b.longitude)>180)return fail("Invalid location.");
    const active=await env.DB.prepare("SELECT id FROM live_shares WHERE id=? AND owner_id=? AND active=1 AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(b.shareId,user.id).first();if(!active){await env.DB.prepare("UPDATE live_shares SET active=0,stopped_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ride_company='',vehicle_plate='',vehicle_color='',vehicle_model='',driver_name='',pickup='',destination='' WHERE id=? AND owner_id=?").bind(b.shareId,user.id).run();await env.DB.prepare("DELETE FROM live_locations WHERE share_id=?").bind(b.shareId).run();return fail("Sharing session has expired or is no longer active.",409);}
    await env.DB.prepare("INSERT INTO live_locations(share_id,latitude,longitude,accuracy,updated_at) VALUES(?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(share_id) DO UPDATE SET latitude=excluded.latitude,longitude=excluded.longitude,accuracy=excluded.accuracy,updated_at=excluded.updated_at").bind(b.shareId,b.latitude,b.longitude,Number.isFinite(b.accuracy)?b.accuracy:null).run();
    return json({ok:true},200,headers);
  }
  if(path==="/api/safe-trip/share/stop"&&method==="POST"){
    const b=await body(request);if(!b||typeof b.shareId!=="string")return fail("Invalid sharing session.");
    await env.DB.prepare("UPDATE live_shares SET active=0,stopped_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ride_company='',vehicle_plate='',vehicle_color='',vehicle_model='',driver_name='',pickup='',destination='' WHERE id=? AND owner_id=? AND active=1").bind(b.shareId,user.id).run();
    await env.DB.prepare("DELETE FROM live_locations WHERE share_id=?").bind(b.shareId).run();
    await audit(env,user.id,"safe_trip.share.stop","live_share",b.shareId);return json({ok:true},200,headers);
  }
  if(path==="/api/safe-trip/shares"&&method==="GET"){
    await env.DB.prepare("UPDATE live_shares SET active=0,stopped_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ride_company='',vehicle_plate='',vehicle_color='',vehicle_model='',driver_name='',pickup='',destination='' WHERE active=1 AND expires_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')").run();
    await env.DB.prepare("DELETE FROM live_locations WHERE share_id IN (SELECT id FROM live_shares WHERE active=0)").run();
    const rows=await env.DB.prepare("SELECT s.id,u.email,l.latitude,l.longitude,l.accuracy,l.updated_at,s.ride_company,s.vehicle_plate,s.vehicle_color,s.vehicle_model,s.driver_name,s.pickup,s.destination,s.share_minutes FROM live_shares s JOIN users u ON u.id=s.owner_id JOIN trusted_contacts c ON c.owner_id=s.owner_id AND c.contact_user_id=? AND c.status='accepted' LEFT JOIN live_locations l ON l.share_id=s.id WHERE s.active=1 AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND l.updated_at>datetime('now','-2 minutes') ORDER BY l.updated_at DESC").bind(user.id).all();
    return json({ok:true,shares:rows.results.map(x=>({...x,ride_details:{company:x.ride_company,plate:x.vehicle_plate,color:x.vehicle_color,model:x.vehicle_model,driver:x.driver_name,pickup:x.pickup,destination:x.destination}}))},200,headers);
  }
  if(path==="/api/trips"&&method==="GET"){
    const rows=await env.DB.prepare("SELECT id,client_id,origin,destination,start_date AS start,end_date AS end,notes,created_at,updated_at FROM trips WHERE user_id=? ORDER BY start_date,created_at DESC").bind(user.id).all();return json({ok:true,trips:rows.results},200,headers);
  }
  if(path==="/api/trips"&&method==="POST"){
    const b=await body(request);if(!b||typeof b.destination!=="string"||!b.destination.trim()||b.destination.length>120||!validDate(b.start)||!validDate(b.end)||b.notes?.length>1500)return fail("Invalid trip details.");
    if(b.start&&b.end&&b.end<b.start)return fail("Return date cannot be before departure.");
    const clientId=b.clientId==null?null:(typeof b.clientId==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(b.clientId)?b.clientId:null);
    if(b.clientId!=null&&!clientId)return fail("Invalid trip sync identifier.");
    const origin=String(b.origin||"").slice(0,120),destination=b.destination.trim(),start=b.start||"",end=b.end||"",notes=String(b.notes||"").slice(0,1500);
    if(clientId){
      const existing=await env.DB.prepare("SELECT id FROM trips WHERE user_id=? AND client_id=?").bind(user.id,clientId).first();
      if(existing){
        await env.DB.prepare("UPDATE trips SET origin=?,destination=?,start_date=?,end_date=?,notes=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND user_id=?").bind(origin,destination,start,end,notes,existing.id,user.id).run();
        return json({ok:true,id:existing.id,updated:true},200,headers);
      }
    }
    const id=randomId();
    try{
      await env.DB.prepare("INSERT INTO trips(id,user_id,client_id,origin,destination,start_date,end_date,notes) VALUES(?,?,?,?,?,?,?,?)").bind(id,user.id,clientId,origin,destination,start,end,notes).run();
    }catch(error){
      if(clientId){
        const existing=await env.DB.prepare("SELECT id FROM trips WHERE user_id=? AND client_id=?").bind(user.id,clientId).first();
        if(existing){
          await env.DB.prepare("UPDATE trips SET origin=?,destination=?,start_date=?,end_date=?,notes=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND user_id=?").bind(origin,destination,start,end,notes,existing.id,user.id).run();
          return json({ok:true,id:existing.id,updated:true},200,headers);
        }
      }
      return fail("Could not save trip. Try again.",500);
    }
    return json({ok:true,id},201,headers);
  }
  const tripMatch=path.match(/^\/api\/trips\/([\w-]+)$/);
  if(tripMatch&&method==="PUT"){
    const b=await body(request);if(!b||typeof b.destination!=="string"||!b.destination.trim()||b.destination.length>120||!validDate(b.start)||!validDate(b.end)||b.notes?.length>1500)return fail("Invalid trip details.");
    if(b.start&&b.end&&b.end<b.start)return fail("Return date cannot be before departure.");
    const r=await env.DB.prepare("UPDATE trips SET origin=?,destination=?,start_date=?,end_date=?,notes=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND user_id=?").bind(String(b.origin||"").slice(0,120),b.destination.trim(),b.start||"",b.end||"",String(b.notes||"").slice(0,1500),tripMatch[1],user.id).run();return json({ok:true,changed:!!r.meta.changes},200,headers);
  }
  if(tripMatch&&method==="DELETE"){const r=await env.DB.prepare("DELETE FROM trips WHERE id=? AND user_id=?").bind(tripMatch[1],user.id).run();return json({ok:true,changed:!!r.meta.changes},200,headers);}
  if(path==="/api/admin/legal/sources"&&method==="GET"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    return json(await adminLegalSources(env),200,headers);
  }
  const travelSafetySourceMatch=path.match(/^\/api\/admin\/legal\/sources\/([a-z0-9-]+)$/);
  if(travelSafetySourceMatch&&method==="PUT"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const input=await body(request),status=input?.verificationStatus;
    if(!["verified","needs_recheck","inactive"].includes(status))return fail("Invalid source verification status.",400);
    const source=await env.DB.prepare("SELECT id,audience FROM legal_sources WHERE id=? AND topic LIKE 'travel_safety_%'").bind(travelSafetySourceMatch[1]).first();
    if(!source)return fail("Travel safety source not found.",404);
    const audience=typeof input.audience==="string"?input.audience.trim():source.audience;
    if(!audience||audience.length>500)return fail("A clear audience and jurisdiction scope is required.",400);
    if(status==="verified"&&input.confirmed!==true)return fail("Confirm that the official URL, page content and audience were reviewed.",400);
    const active=status==="inactive"?0:1,verifiedAt=status==="verified"?new Date().toISOString():null;
    await env.DB.prepare("UPDATE legal_sources SET active=?,verification_status=?,audience=?,last_verified_at=COALESCE(?,last_verified_at),last_error=CASE WHEN ?='verified' THEN NULL ELSE last_error END WHERE id=?").bind(active,status,audience,verifiedAt,status,source.id).run();
    await audit(env,user.id,"travel_safety.source_status.update","legal_source",source.id,{verification_status:status});
    return json({ok:true,id:source.id,verificationStatus:status,lastVerifiedAt:verifiedAt},200,headers);
  }
  if(path==="/api/admin/legal/changes"&&method==="GET"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    return json(await adminLegalChanges(env),200,headers);
  }
  if(path==="/api/admin/legal/changes/review"&&method==="POST"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const result=await reviewLegalChange(env,user,await body(request));
    if(!result.ok)return fail(result.error,result.status||400);
    await audit(env,user.id,"legal.source_change.review","legal_source_change",null,{decision:"reviewed"});
    return json({ok:true},200,headers);
  }
  if(path==="/api/admin/legal/check"&&method==="POST"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const result=await runLegalMonitor(env);
    await audit(env,user.id,"legal.source_monitor.run","legal_source_monitor",null,result);
    return json({ok:true,...result},200,headers);
  }


    if(path==="/api/admin/overview"&&method==="GET"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const [users,trips,events,commissions,clicks,clicksByProvider]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) n FROM users").first(),env.DB.prepare("SELECT COUNT(*) n FROM trips").first(),
      env.DB.prepare("SELECT COUNT(*) n FROM affiliate_events").first(),
      env.DB.prepare("SELECT currency,SUM(amount_minor) amount_minor,COUNT(*) events FROM affiliate_events WHERE status IN ('approved','confirmed','paid') GROUP BY currency").all(),
      env.DB.prepare("SELECT COUNT(*) n FROM affiliate_clicks").first(),
      env.DB.prepare("SELECT provider,category,COUNT(*) clicks FROM affiliate_clicks GROUP BY provider,category ORDER BY clicks DESC,provider LIMIT 30").all()
    ]);
    return json({ok:true,users:users.n,trips:trips.n,affiliateEvents:events.n,affiliateClicks:clicks.n,clicksByProvider:clicksByProvider.results,confirmedCommissions:commissions.results},200,headers);
  }
  if(path==="/api/admin/users"&&method==="GET"){
    if(!["admin","super_admin"].includes(user.role))return fail("Administrator access required.",403);
    const rows=await env.DB.prepare("SELECT id,email,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 200").all();return json({ok:true,users:rows.results},200,headers);
  }
  if(path==="/api/admin/users/role"&&method==="POST"){
    if(user.role!=="super_admin")return fail("Super Admin access required.",403);
    const b=await body(request);if(!b||!b.userId||!["user","admin"].includes(b.role))return fail("Invalid role change.");
    await env.DB.prepare("UPDATE users SET role=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.role,b.userId).run();await audit(env,user.id,"user.role.change","user",b.userId,{role:b.role});return json({ok:true},200,headers);
  }
  if(path==="/api/partner/postback"&&method==="POST"){
    if(!env.AFFILIATE_INGEST_SECRET||request.headers.get("X-Partner-Secret")!==env.AFFILIATE_INGEST_SECRET)return fail("Partner authorization failed.",403);
    const b=await body(request);if(!b||typeof b.provider!=="string"||typeof b.eventId!=="string"||typeof b.eventType!=="string")return fail("Missing provider event fields.");
    const amount=Number.isSafeInteger(b.amountMinor)?b.amountMinor:null;const id=randomId();
    try{await env.DB.prepare("INSERT INTO affiliate_events(id,provider,event_type,provider_event_id,click_id,sub_id,currency,amount_minor,status,occurred_at,raw_json) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,b.provider.slice(0,80),b.eventType.slice(0,60),b.eventId.slice(0,180),String(b.clickId||"").slice(0,180)||null,String(b.subId||"").slice(0,180)||null,String(b.currency||"").slice(0,3)||null,amount,String(b.status||"pending").slice(0,40),String(b.occurredAt||"").slice(0,40)||null,JSON.stringify(b).slice(0,10000)).run();}catch{return fail("Duplicate or invalid partner event.",409);}
    return json({ok:true,accepted:true},201,headers);
  }
  return fail("Not found.",404);
}
async function createSession(userId,email,role,env,headers){const sid=randomId(),token=sid+"."+await sign(sid,env.SESSION_SECRET),expires=new Date(Date.now()+SESSION_SECONDS*1000).toISOString();await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(sid,userId,await sha(token),expires).run();return json({ok:true,user:{id:userId,email,role}},200,{...headers,"Set-Cookie":setCookie(token,SESSION_SECONDS)});}
async function runMaintenance(env){
  if(!env.DB)return;
  const now=new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now),
    env.DB.prepare("DELETE FROM account_action_tokens WHERE expires_at<=? OR used_at IS NOT NULL").bind(now),
    env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')")
  ]);
}
export default {async fetch(request,env){try{return await handle(request,env);}catch(e){return json({ok:false,error:"Internal server error."},500,JSON_HEADERS);}},async scheduled(controller,env,ctx){ctx.waitUntil(Promise.allSettled([runLegalMonitor(env),runMaintenance(env)]));}};
