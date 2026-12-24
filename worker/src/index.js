/**
 * FLYSMARTGLOBAL API — Cloudflare Worker + D1
 * Deploy only after creating the D1 binding and setting secrets.
 * All monetary values are stored as provider-reported minor units and original currency.
 */
import { runLegalMonitor, publicLegalSources, publicLegalUpdates, adminLegalChanges, adminLegalSources, reviewLegalChange } from "./legal-monitor.js";
import { checkFlightPriceAlerts } from "./price-alerts.js";
import { handleSupportRequest } from "./support-center.js";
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
function safeEqual(a,b){if(typeof a!=="string"||typeof b!=="string")return false;let diff=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
function cookieValue(request){const raw=request.headers.get("Cookie")||"";const part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));return part?decodeURIComponent(part.slice(COOKIE.length+1)):"";}
function setCookie(token,maxAge){return COOKIE+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;}
function clearCookie(){return COOKIE+"=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";}
function allowedOrigins(env){return new Set([env.SITE_ORIGIN,...String(env.SITE_ORIGINS||"").split(",")].map(x=>x.trim()).filter(Boolean));}
function originAllowed(request,env){const origin=request.headers.get("Origin");return !origin || allowedOrigins(env).has(origin);}
function cors(request,env){const origin=request.headers.get("Origin");const h={...JSON_HEADERS,"Vary":"Origin"};if(origin&&allowedOrigins(env).has(origin)){h["Access-Control-Allow-Origin"]=origin;h["Access-Control-Allow-Credentials"]="true";h["Access-Control-Allow-Headers"]="Content-Type, X-FSG-CSRF, X-Partner-Secret";h["Access-Control-Allow-Methods"]="GET, POST, PUT, DELETE, OPTIONS";}return h;}
async function body(request){try{const length=Number(request.headers.get("content-length")||0);if(length>65536)return null;const raw=await request.text();if(raw.length>65536)return null;return JSON.parse(raw);}catch{return null;}}
async function currentUser(request,env){const token=cookieValue(request);if(!token)return null;const [sid,signature]=token.split(".");if(!sid||!signature)return null;const expected=await sign(sid,env.SESSION_SECRET);if(!safeEqual(signature,expected))return null;const row=await env.DB.prepare("SELECT u.id,u.email,u.role,u.status,s.id AS session_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.token_hash=? AND s.expires_at>?").bind(sid,await sha(token),new Date().toISOString()).first();return row&&row.status==="active"?row:null;}
async function audit(env,actor,action,targetType=null,targetId=null,details={}){await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)").bind(randomId(),actor||null,action,targetType,targetId,JSON.stringify(details)).run();}
function validEmail(s){return typeof s==="string"&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);}
function validDate(s){if(!s)return true;if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const [y,m,d]=s.split("-").map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;}
async function handle(request,env){
  if(!env.DB||!env.SESSION_SECRET||!env.SITE_ORIGIN)return fail("API is not configured",503);
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/",method=request.method;
  if(method==="OPTIONS")return new Response(null,{status:204,headers:cors(request,env)});
  if(!originAllowed(request,env))return fail("Origin not allowed",403);
  const headers=cors(request,env);
  if(path==="/api/health"&&method==="GET")return json({ok:true,service:"flysmartglobal-api",time:new Date().toISOString()},200,headers);
    // Public emergency location lookup. Coordinates are processed transiently and are never written to D1.
  if((path==="/api/emergency/geocode"||path==="/api/emergency/nearby")&&method==="GET"){
    const userAgent=String(env.METNO_USER_AGENT||"FLYSMARTGLOBAL/1.0 (https://flysmartglobal.pages.dev)").slice(0,200);
    if(path==="/api/emergency/geocode"){
      const query=String(url.searchParams.get("q")||"").trim().slice(0,160);
      const rawLat=url.searchParams.get("lat"),rawLon=url.searchParams.get("lon");
      if(query.length<2&&(!rawLat||!rawLon))return fail("Enter a city/address or share your location.",400);
      let endpoint;
      if(query.length>=2)endpoint="https://photon.komoot.io/api/?"+new URLSearchParams({q:query,limit:"5"}).toString();
      else{
        const lat=Number(rawLat),lon=Number(rawLon);
        if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lon)||lon < -180||lon > 180)return fail("Invalid location coordinates.",400);
        endpoint="https://photon.komoot.io/reverse?"+new URLSearchParams({lat:String(lat),lon:String(lon)}).toString();
      }
      try{
        const response=await fetch(endpoint,{headers:{Accept:"application/json","User-Agent":userAgent},signal:AbortSignal.timeout(10000)});
        if(!response.ok)return fail("Location search is temporarily unavailable.",502);
        const data=await response.json();
        const features=Array.isArray(data.features)?data.features:[];
        const results=features.map(feature=>{
          const p=feature.properties||{},coords=feature.geometry?.coordinates||[];
          return {lat:Number(coords[1]),lon:Number(coords[0]),name:p.name||p.city||p.county||p.state||p.country||"",display_name:[p.name,p.street,p.housenumber,p.city||p.town||p.village,p.state,p.country].filter(Boolean).join(", "),country:p.country||"",country_code:String(p.countrycode||"").toLowerCase()};
        }).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon));
        return json({ok:true,results},200,{...headers,"Cache-Control":"public, max-age=300"});
      }catch{return fail("Location search is temporarily unavailable.",502);}
    }
    const lat=Number(url.searchParams.get("lat")),lon=Number(url.searchParams.get("lon")),category=String(url.searchParams.get("category")||"hospital");
    const selectors={hospital:'["amenity"~"hospital|clinic"]',police:'["amenity"="police"]',ambulance:'["emergency"~"ambulance_station|ambulance_service"]',fire:'["amenity"="fire_station"]',pharmacy:'["amenity"="pharmacy"]',embassy:'["office"~"diplomatic|embassy|consulate"]',tourist:'["tourism"="information"]',alerts:'["emergency"="phone"]'};
    if(!Number.isFinite(lat)||lat < -90||lat > 90||!Number.isFinite(lon)||lon < -180||lon > 180||!selectors[category])return fail("Invalid emergency search parameters.",400);
    const cacheUrl=new URL("/api/emergency/nearby?lat="+lat.toFixed(3)+"&lon="+lon.toFixed(3)+"&category="+category,env.SITE_ORIGIN);
    const cacheKey=new Request(cacheUrl.toString(),{method:"GET"}),edgeCache=globalThis.caches?.default;
    if(edgeCache){try{const cached=await edgeCache.match(cacheKey);if(cached)return new Response(cached.body,cached);}catch{}}
    const rateKey=await sign("emergency-nearby|"+(request.headers.get("CF-Connecting-IP")||"unknown"),env.SESSION_SECRET);
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=30)return fail("Emergency map search rate limit reached. Please wait a moment.",429);
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const selector=selectors[category],query='[out:json][timeout:20];(node(around:10000,'+lat+','+lon+')'+selector+';way(around:10000,'+lat+','+lon+')'+selector+';relation(around:10000,'+lat+','+lon+')'+selector+';);out center tags 50;';
    let data=null;
    for(const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter","https://overpass.private.coffee/api/interpreter"]){
      try{
        const response=await fetch(endpoint,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded;charset=UTF-8","User-Agent":userAgent},body:"data="+encodeURIComponent(query),signal:AbortSignal.timeout(15000)});
        if(response.ok){data=await response.json();if(Array.isArray(data?.elements))break;}
      }catch{}
    }
    if(!data||!Array.isArray(data.elements))return fail("Nearby map data is temporarily unavailable. Try the map search link.",502);
    const places=data.elements.map(element=>{
      const tag=element.tags||{},pLat=Number(element.lat??element.center?.lat),pLon=Number(element.lon??element.center?.lon);
      return {name:tag.name||tag["name:en"]||tag.operator||"Nearby service",lat:pLat,lon:pLon,addr:[tag["addr:housenumber"],tag["addr:street"],tag["addr:city"]||tag["addr:town"]].filter(Boolean).join(", "),phone:tag.phone||tag["contact:phone"]||"",website:tag.website||tag["contact:website"]||"",hours:tag.opening_hours||""};
    }).filter(place=>Number.isFinite(place.lat)&&Number.isFinite(place.lon)).slice(0,50);
    const result=json({ok:true,source:"OpenStreetMap / Overpass community data",retrievedAt:new Date().toISOString(),places},200,{...headers,"Cache-Control":"public, max-age=300"});
    if(edgeCache){try{await edgeCache.put(cacheKey,result.clone());}catch{}}
    return result;
  }

  if(path==="/api/weather/forecast"&&method==="GET"){
    const rawLat=url.searchParams.get("lat"),rawLon=url.searchParams.get("lon");
    if(rawLat===null||rawLon===null||rawLat.trim()===""||rawLon.trim()==="")return fail("Enter valid weather coordinates.",400);
    const lat=Number(rawLat),lon=Number(rawLon);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat > 90||lon < -180||lon > 180)return fail("Enter valid weather coordinates.",400);
    const roundedLat=Number(lat.toFixed(2)),roundedLon=Number(lon.toFixed(2));
    const cacheUrl=new URL("/api/weather/forecast?lat="+roundedLat+"&lon="+roundedLon,env.SITE_ORIGIN);
    const cacheKey=new Request(cacheUrl.toString(),{method:"GET"});
    const edgeCache=globalThis.caches?.default;
    if(edgeCache){
      try{const cached=await edgeCache.match(cacheKey);if(cached)return new Response(cached.body,cached);}catch{}
    }
    const rateKey=await sign("weather-forecast|"+(request.headers.get("CF-Connecting-IP")||"unknown"),env.SESSION_SECRET);
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=20)return fail("Weather lookup rate limit reached. Please wait before trying again.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const userAgent=String(env.METNO_USER_AGENT||"").trim();
    if(userAgent.length<12||userAgent.length>200)return fail("Weather provider identification is not configured.",503);
    const upstreamUrl=new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");
    upstreamUrl.search=new URLSearchParams({lat:String(roundedLat),lon:String(roundedLon)}).toString();
    let upstream;
    try{upstream=await fetch(upstreamUrl.toString(),{headers:{Accept:"application/json","User-Agent":userAgent},signal:AbortSignal.timeout(12000)});}
    catch{return fail("Weather provider is temporarily unavailable.",502);}
    if(!upstream.ok)return fail("Weather provider did not return a usable forecast.",502);
    let forecast;try{forecast=await upstream.json();}catch{return fail("Weather provider returned invalid data.",502);}
    if(!Array.isArray(forecast?.properties?.timeseries)||!forecast.properties.timeseries.length||!forecast?.properties?.meta?.updated_at)return fail("Weather provider returned incomplete forecast data.",502);
    const response=json({ok:true,source:"MET Norway Locationforecast 2.0",license:"CC BY 4.0",updatedAt:forecast.properties.meta.updated_at,forecast},200,{...headers,"Cache-Control":"public, max-age=10800"});
    if(edgeCache){try{await edgeCache.put(cacheKey,response.clone());}catch{}}
    return response;
  }

  // Privacy-minimal outbound affiliate click measurement. Raw IP, email and booking data are not stored; a secret-keyed HMAC rate-limit token derived from the network IP is stored temporarily in auth_attempts.
  if(path==="/api/affiliate/click"&&method==="POST"){
    const b=await body(request);
    if(!b||typeof b.clickId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.clickId)||typeof b.provider!=="string"||typeof b.category!=="string"||typeof b.language!=="string"||typeof b.sourcePath!=="string")return fail("Invalid affiliate click event.");
    const providers=["Aviasales","Airalo","Airalo eSIM","KKday","Klook","Tiqets","Localrent","Kiwitaxi","Agoda","Booking.com","Hotels.com","Trip.com","VisitorsCoverage","SafetyWing","InsureMyTrip"];
    const categories=["flights","hotels","cars","transfers","tours","esim","insurance","other"];
    const providerCategory={Aviasales:"flights",Airalo:"esim","Airalo eSIM":"esim",KKday:"tours",Klook:"tours",Tiqets:"tours",Localrent:"cars",Kiwitaxi:"transfers",Agoda:"hotels","Booking.com":"hotels","Hotels.com":"hotels","Trip.com":"hotels",VisitorsCoverage:"insurance",SafetyWing:"insurance",InsureMyTrip:"insurance"};
    if(!providers.includes(b.provider)||!categories.includes(b.category)||providerCategory[b.provider]!==b.category||!["en","es","vi"].includes(b.language)||!b.sourcePath.startsWith("/")||b.sourcePath.startsWith("//")||b.sourcePath.length>180)return fail("Unsupported affiliate click event.");
    const rateKey=await sign("affiliate-click|"+(request.headers.get("CF-Connecting-IP")||"unknown"),env.SESSION_SECRET);
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 minute')").bind(rateKey).first();
    if(Number(attempts?.n||0)>=60)return fail("Click event rate limit reached.",429);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),rateKey).run();
    const cleanAttribution=value=>typeof value==="string"?value.normalize("NFKC").replace(/[^A-Za-z0-9._-]/g,"").slice(0,80)||null:null;
    const rawCountry=String(request.headers.get("CF-IPCountry")||"").toUpperCase();
    const countryCode=/^[A-Z]{2}$/.test(rawCountry)&&rawCountry!=="XX"?rawCountry:null;
    const campaign=cleanAttribution(b.campaign);
    const utmSource=cleanAttribution(b.utmSource);
    const utmMedium=cleanAttribution(b.utmMedium);
    try{await env.DB.prepare("INSERT INTO affiliate_clicks(click_id,provider,category,language,source_path,country_code,campaign,utm_source,utm_medium) VALUES(?,?,?,?,?,?,?,?,?)").bind(b.clickId,b.provider,b.category,b.language,b.sourcePath,countryCode,campaign,utmSource,utmMedium).run();}
    catch{
      const existing=await env.DB.prepare("SELECT click_id FROM affiliate_clicks WHERE click_id=?").bind(b.clickId).first().catch(()=>null);
      if(existing)return json({ok:true,accepted:false,duplicate:true},200,headers);
      return fail("Affiliate click storage is not ready. Please retry later.",503);
    }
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
    if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||origin===destination||!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)||!["USD","MXN","EUR","VND"].includes(currency))return json({ok:false,error:"Enter valid airport/city codes, month and currency."},400,headers);
    const endpoint=new URL("https://api.travelpayouts.com/v2/prices/month-matrix");
    endpoint.search=new URLSearchParams({origin,destination,month:month+"-01",currency,show_to_affiliates:"true"}).toString();
    let upstream;
    try{upstream=await fetch(endpoint.toString(),{headers:{Accept:"application/json","x-access-token":env.TRAVELPAYOUTS_API_TOKEN},signal:AbortSignal.timeout(12000)});}catch{return json({ok:false,error:"Flight price source is temporarily unavailable."},502,headers);}
    if(!upstream.ok)return json({ok:false,error:"Flight price source did not return a usable response."},502,headers);
    let data;try{data=await upstream.json();}catch{return json({ok:false,error:"Flight price source returned invalid data."},502,headers);}
    if(data?.success===false)return json({ok:false,error:"Flight price source rejected the request."},502,headers);
    if(!Array.isArray(data.data)&&!Array.isArray(data.prices))return json({ok:false,error:"Flight price source returned an unexpected response."},502,headers);
    const providerPrices=Array.isArray(data.data)?data.data:data.prices;
    if(!providerPrices.length)return json({ok:true,source:"Travelpayouts Aviasales Data API",cachedData:true,prices:[],message:"No matching cached fare data was returned for this route and month."},200,{...headers,"Cache-Control":"public, max-age=900"});
    const prices=providerPrices.filter(p=>p&&p.show_to_affiliates===true&&p.actual===true&&Number.isFinite(Number(p.value))&&Number(p.value)>0&&p.depart_date&&p.origin===origin&&p.destination===destination).slice(0,31).map(p=>({price:Number(p.value),currency,departureDate:String(p.depart_date),returnDate:p.return_date?String(p.return_date):null,stops:Number.isFinite(Number(p.number_of_changes))?Number(p.number_of_changes):null,foundAt:p.found_at?String(p.found_at):null,actual:p.actual===true}));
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
    try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,password_salt) VALUES(?,?,?,?)").bind(id,email,hash,salt).run();}catch{return fail("An account with this email may already exist.",409);}
    return createSession(id,email,"user",env,headers);
  }
  if(path==="/api/auth/login"&&method==="POST"){
    const b=await body(request);if(!b||!validEmail(b.email)||typeof b.password!=="string"||b.password.length<1||b.password.length>128)return fail("Invalid email or password.",400);
    await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
    const attemptKey=await sign((request.headers.get("CF-Connecting-IP")||"unknown")+"|"+b.email.trim().toLowerCase(),env.SESSION_SECRET);
    const attempts=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes')").bind(attemptKey).first();
    if(attempts.n>=8)return fail("Too many login attempts. Try again in 15 minutes.",429);
    const u=await env.DB.prepare("SELECT id,email,password_hash,password_salt,role,status FROM users WHERE email=?").bind(b.email.trim().toLowerCase()).first();
    const candidateHash=await derive(b.password,u?.password_salt||"AAECAwQFBgcICQoLDA0ODw");
    if(!u||u.status!=="active"||!safeEqual(candidateHash,u.password_hash)){
      await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(randomId(),attemptKey).run();
      return fail("Invalid email or password.",401);
    }
    return createSession(u.id,u.email,u.role,env,headers);
  }
  if(path==="/api/auth/logout"&&method==="POST"){const user=await currentUser(request,env);if(user)await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(user.session_id).run();return json({ok:true},200,{...headers,"Set-Cookie":clearCookie()});}
  if(path==="/api/auth/me"&&method==="GET"){const u=await currentUser(request,env);return json({ok:true,user:u?{id:u.id,email:u.email,role:u.role}:null},200,headers);}
  if(path==="/api/admin/bootstrap"&&method==="POST"){
    if(!env.ADMIN_BOOTSTRAP_SECRET||!safeEqual(request.headers.get("X-FSG-CSRF")||"",env.ADMIN_BOOTSTRAP_SECRET))return fail("Bootstrap authorization failed.",403);
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin','super_admin')").first();
    if(count.n>0)return fail("An administrator has already been initialized.",409);
    const b=await body(request);if(!b||!validEmail(b.email)||typeof b.password!=="string"||b.password.length<16)return fail("Provide an email and a password of at least 16 characters.");
    const email=b.email.trim().toLowerCase(),salt=b64(crypto.getRandomValues(new Uint8Array(16))),hash=await derive(b.password,salt),id=randomId();
    try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,password_salt,role) VALUES(?,?,?,?, 'super_admin')").bind(id,email,hash,salt).run();}catch{return fail("Could not create the administrator.",409);}
    await audit(env,id,"admin.bootstrap","user",id);return createSession(id,email,"super_admin",env,headers);
  }
  const user=await currentUser(request,env);
  const supportResponse=await handleSupportRequest(request,env,user,headers);
  if(supportResponse)return supportResponse;

  // Private flight-price alerts. Each record is scoped to the authenticated account.
  if(path.startsWith("/api/flights/price-alerts")&&!user)return fail("Authentication required.",401);
  if(path==="/api/flights/price-alerts"&&method==="GET"){
    const rows=await env.DB.prepare("SELECT id,origin,destination,travel_month AS travelMonth,currency,target_price_minor AS targetPriceMinor,active,last_checked_at AS lastCheckedAt,last_price_minor AS lastPriceMinor,last_notified_price_minor AS lastNotifiedPriceMinor,last_error AS lastError,created_at AS createdAt FROM flight_price_alerts WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all();
    return json({ok:true,alerts:rows.results,fareSourceConfigured:!!env.TRAVELPAYOUTS_API_TOKEN,emailConfigured:!!(env.RESEND_API_KEY&&env.FSG_ALERT_FROM_EMAIL)},200,headers);
  }
  if(path==="/api/flights/price-alerts"&&method==="POST"){
    const b=await body(request),origin=String(b?.origin||"").toUpperCase(),destination=String(b?.destination||"").toUpperCase(),month=String(b?.month||""),currency=String(b?.currency||"USD").toUpperCase(),target=Number(b?.targetPrice);
    if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||origin===destination||!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)||month<new Date().toISOString().slice(0,7)||!["USD","MXN","EUR","VND"].includes(currency)||!Number.isFinite(target)||target<=0||target>10000000)return fail("Enter a valid route, future/current month, currency and target price.");
    const existing=await env.DB.prepare("SELECT id FROM flight_price_alerts WHERE user_id=? AND origin=? AND destination=? AND travel_month=? AND currency=? AND active=1").bind(user.id,origin,destination,month,currency).first();
    if(existing)return json({ok:true,id:existing.id,existing:true},200,headers);
    const activeCount=await env.DB.prepare("SELECT COUNT(*) AS n FROM flight_price_alerts WHERE user_id=? AND active=1").bind(user.id).first();
    if(Number(activeCount?.n||0)>=20)return fail("You can have up to 20 active flight price alerts.",429);
    const id=randomId(),minor=Math.round(target*(currency==="VND"?1:100));
    try{await env.DB.prepare("INSERT INTO flight_price_alerts(id,user_id,origin,destination,travel_month,currency,target_price_minor) VALUES(?,?,?,?,?,?,?)").bind(id,user.id,origin,destination,month,currency,minor).run();}
    catch(error){const duplicate=await env.DB.prepare("SELECT id FROM flight_price_alerts WHERE user_id=? AND origin=? AND destination=? AND travel_month=? AND currency=? AND active=1").bind(user.id,origin,destination,month,currency).first();if(duplicate)return json({ok:true,id:duplicate.id,existing:true},200,headers);throw error;}
    await audit(env,user.id,"flight.price_alert.created","flight_price_alert",id,{origin,destination,month,currency,targetPriceMinor:minor});
    return json({ok:true,id,fareSourceConfigured:!!env.TRAVELPAYOUTS_API_TOKEN,emailConfigured:!!(env.RESEND_API_KEY&&env.FSG_ALERT_FROM_EMAIL)},201,headers);
  }
  const priceAlertMatch=path.match(/^\/api\/flights\/price-alerts\/([0-9a-f-]{36})$/i);
  if(priceAlertMatch&&method==="DELETE"){
    const result=await env.DB.prepare("UPDATE flight_price_alerts SET active=0,updated_at=? WHERE id=? AND user_id=? AND active=1").bind(new Date().toISOString(),priceAlertMatch[1],user.id).run();
    if(result.meta.changes)await audit(env,user.id,"flight.price_alert.disabled","flight_price_alert",priceAlertMatch[1]);
    return json({ok:true,changed:!!result.meta.changes},200,headers);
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
    const contact=await env.DB.prepare("SELECT owner_id,contact_user_id FROM trusted_contacts WHERE id=? AND (owner_id=? OR contact_user_id=?)").bind(rejectMatch[1],user.id,user.id).first();
    if(!contact)return json({ok:true,changed:false},200,headers);
    // Accepted connections are represented in both directions; revocation must remove both grants.
    const r=await env.DB.prepare("DELETE FROM trusted_contacts WHERE (owner_id=? AND contact_user_id=?) OR (owner_id=? AND contact_user_id=?)").bind(contact.owner_id,contact.contact_user_id,contact.contact_user_id,contact.owner_id).run();
    await audit(env,user.id,"safe_trip.contact.revoke","user",contact.owner_id===user.id?contact.contact_user_id:contact.owner_id);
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
    const [users,trips,events,commissions,clicks,clicksByProvider,clicksByCountry,clicksByCampaign]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) n FROM users").first(),env.DB.prepare("SELECT COUNT(*) n FROM trips").first(),
      env.DB.prepare("SELECT COUNT(*) n FROM affiliate_events").first(),
      env.DB.prepare("SELECT currency,SUM(amount_minor) amount_minor,COUNT(*) events FROM affiliate_events WHERE status IN ('approved','confirmed','paid') GROUP BY currency").all(),
      env.DB.prepare("SELECT COUNT(*) n FROM affiliate_clicks").first(),
      env.DB.prepare("SELECT provider,category,COUNT(*) clicks FROM affiliate_clicks GROUP BY provider,category ORDER BY clicks DESC,provider LIMIT 30").all(),
      env.DB.prepare("SELECT country_code,COUNT(*) clicks FROM affiliate_clicks WHERE country_code IS NOT NULL GROUP BY country_code ORDER BY clicks DESC,country_code LIMIT 30").all(),
      env.DB.prepare("SELECT campaign,utm_source,utm_medium,COUNT(*) clicks FROM affiliate_clicks WHERE campaign IS NOT NULL OR utm_source IS NOT NULL OR utm_medium IS NOT NULL GROUP BY campaign,utm_source,utm_medium ORDER BY clicks DESC LIMIT 30").all()
    ]);
    return json({ok:true,users:users.n,trips:trips.n,affiliateEvents:events.n,affiliateClicks:clicks.n,clicksByProvider:clicksByProvider.results,clicksByCountry:clicksByCountry.results,clicksByCampaign:clicksByCampaign.results,confirmedCommissions:commissions.results},200,headers);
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
    if(!env.AFFILIATE_INGEST_SECRET||!env.AFFILIATE_ALLOWED_PROVIDERS)return fail("Partner event ingestion is not configured.",503);
    if(!safeEqual(request.headers.get("X-Partner-Secret")||"",env.AFFILIATE_INGEST_SECRET))return fail("Partner authorization failed.",403);
    const b=await body(request);
    const provider=typeof b?.provider==="string"?b.provider.trim():"";
    const eventId=typeof b?.eventId==="string"?b.eventId.trim():"";
    const eventType=typeof b?.eventType==="string"?b.eventType.trim():"";
    const allowedProviders=new Set(String(env.AFFILIATE_ALLOWED_PROVIDERS).split(",").map(x=>x.trim()).filter(Boolean));
    const statuses=["pending","approved","confirmed","rejected","reversed","cancelled"];
    const status=b?.status==null?"pending":b.status;
    const amount=b?.amountMinor==null?null:b.amountMinor;
    const currency=b?.currency==null?null:(typeof b.currency==="string"?b.currency.toUpperCase():"");
    const clickId=b?.clickId==null?null:(typeof b.clickId==="string"?b.clickId.trim():"");
    const subId=b?.subId==null?null:(typeof b.subId==="string"?b.subId.trim():"");
    const occurredAt=b?.occurredAt==null?null:(typeof b.occurredAt==="string"?b.occurredAt.trim():"");
    if(!provider||provider.length>80||!allowedProviders.has(provider)||!eventId||eventId.length>180||!eventType||eventType.length>60||!/^[A-Za-z0-9._-]+$/.test(eventType)||!statuses.includes(status))return fail("Invalid or unapproved partner event.",400);
    if(amount!==null&&(!Number.isSafeInteger(amount)||amount<0||amount>1000000000000||!currency||!/^[A-Z]{3}$/.test(currency)))return fail("Partner commission amount and currency are invalid.",400);
    if(currency!==null&&!/^[A-Z]{3}$/.test(currency))return fail("Partner currency must be a three-letter ISO code.",400);
    if(clickId!==null&&(!clickId||clickId.length>180)||subId!==null&&(!subId||subId.length>180))return fail("Partner attribution identifiers are invalid.",400);
    if(occurredAt!==null&&(!occurredAt||occurredAt.length>40||!Number.isFinite(Date.parse(occurredAt))))return fail("Partner event timestamp is invalid.",400);
    const safeEvent={provider,eventId,eventType,clickId,subId,currency,amountMinor:amount,status,occurredAt};
    const id=randomId();
    try{await env.DB.prepare("INSERT INTO affiliate_events(id,provider,event_type,provider_event_id,click_id,sub_id,currency,amount_minor,status,occurred_at,raw_json) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,provider,eventType,eventId,clickId,subId,currency,amount,status,occurredAt,JSON.stringify(safeEvent)).run();}catch{return fail("Duplicate or invalid partner event.",409);}
    return json({ok:true,accepted:true},201,headers);
  }
  return fail("Not found.",404);
}
async function createSession(userId,email,role,env,headers){const sid=randomId(),token=sid+"."+await sign(sid,env.SESSION_SECRET),expires=new Date(Date.now()+SESSION_SECONDS*1000).toISOString();await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(sid,userId,await sha(token),expires).run();return json({ok:true,user:{id:userId,email,role}},200,{...headers,"Set-Cookie":setCookie(token,SESSION_SECONDS)});}
export default {async fetch(request,env){try{return await handle(request,env);}catch(e){return json({ok:false,error:"Internal server error."},500,JSON_HEADERS);}},async scheduled(controller,env,ctx){ctx.waitUntil(runLegalMonitor(env));ctx.waitUntil(checkFlightPriceAlerts(env));}};
