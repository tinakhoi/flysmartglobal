/**
 * FLYSMARTGLOBAL Partner Hub API.
 * D1-backed pilot foundation: tenant-scoped partner operations, listing approval,
 * referral click persistence, signed conversion postbacks, append-only commission entries.
 * Money is tracked only; this module does not hold or transfer partner funds.
 */
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:JSON_HEADERS});
const fail=(error,status=400)=>json({ok:false,error},status);
const rid=()=>crypto.randomUUID();
const enc=new TextEncoder();
const b64url=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function digest(s){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function digestB64(s){return b64url(await crypto.subtle.digest("SHA-256",enc.encode(s)));}
async function hmac(s,key){const k=await crypto.subtle.importKey("raw",enc.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64url(await crypto.subtle.sign("HMAC",k,enc.encode(s)));}
function safeEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function cookie(request){const s=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-fsg_session="));return s?decodeURIComponent(s.slice(19)):"";}
async function getUser(request,env){const token=cookie(request);const [sid,sig]=token.split(".");if(!sid||!sig||!env.SESSION_SECRET)return null;if(!safeEqual(sig,await hmac(sid,env.SESSION_SECRET)))return null;return await env.DB.prepare("SELECT u.id,u.email,u.role,u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.token_hash=? AND s.expires_at>? AND u.status='active'").bind(sid,await digest(token),new Date().toISOString()).first();}
async function audit(env,partnerId,userId,action,type=null,target=null,details={}){await env.DB.prepare("INSERT INTO partner_audit_logs(id,partner_id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?,?)").bind(rid(),partnerId,userId,action,type,target,JSON.stringify(details)).run();}
async function partnerFor(env,userId){return env.DB.prepare("SELECT p.* FROM partners p JOIN partner_members m ON m.partner_id=p.id WHERE m.user_id=? ORDER BY CASE m.member_role WHEN 'owner' THEN 0 ELSE 1 END LIMIT 1").bind(userId).first();}
function validUrl(value){try{const u=new URL(value),host=u.hostname.toLowerCase();return u.protocol==="https:"&&!u.username&&!u.password&&!/[\s\u0000-\u0020]/.test(value)&&!["localhost","127.0.0.1","::1"].includes(host)&&!host.endsWith(".localhost")&&!host.endsWith(".local")&&!host.endsWith(".internal")&&!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)&&!host.startsWith("[");}catch{return false;}}
function validCode(s){return typeof s==="string"&&/^[A-Z]{2}$/.test(s);}
async function postback(request,env){
  const raw=await request.text();if(raw.length>20000)return fail("Payload too large.",413);
  const timestamp=request.headers.get("X-FSG-Timestamp")||"",nonce=request.headers.get("X-FSG-Nonce")||"",signature=request.headers.get("X-FSG-Signature")||"",partnerId=request.headers.get("X-FSG-Partner")||"";
  if(!/^(?:\d{10}|\d{13})$/.test(timestamp)||!/^[-A-Za-z0-9_]{12,100}$/.test(nonce)||!partnerId||!signature)return fail("Missing signed postback headers.",401);
  const ts=Number(timestamp.length===13?timestamp:timestamp+"000");if(Math.abs(Date.now()-ts)>5*60*1000)return fail("Postback timestamp outside allowed window.",401);
  const p=await env.DB.prepare("SELECT id,status,tier,postback_secret_hash FROM partners WHERE id=?").bind(partnerId).first();
  if(!p||p.status!=="approved"||p.tier!=="A"||!p.postback_secret_hash)return fail("Partner is not authorized for API postbacks.",403);
  // Per-partner secret is provisioned out-of-band and hashed in D1; signature uses
  // the server-side root secret plus partner hash to avoid storing plaintext credentials.
  if(!env.PARTNER_POSTBACK_ROOT)return fail("Postback verification is not configured.",503);
  const derived=await hmac(p.postback_secret_hash,env.PARTNER_POSTBACK_ROOT);
  const expected=await hmac(timestamp+"."+nonce+"."+raw,derived);
  if(!safeEqual(signature,expected))return fail("Invalid postback signature.",401);
  try{await env.DB.prepare("INSERT INTO partner_api_nonces(partner_id,nonce) VALUES(?,?)").bind(partnerId,nonce).run();}catch{return fail("Replayed postback nonce.",409);}
  let b;try{b=JSON.parse(raw);}catch{return fail("Invalid JSON body.");}
  if(!b||typeof b.transactionId!=="string"||b.transactionId.length>180||typeof b.clickId!=="string"||!Number.isSafeInteger(b.orderValueMinor)||b.orderValueMinor<0||! /^[A-Z]{3}$/.test(b.currency||"")||!["booked","cancelled","refunded","disputed"].includes(b.eventType))return fail("Invalid conversion event.");
  const click=await env.DB.prepare("SELECT click_id,partner_id,listing_id,clicked_at,click_status FROM partner_clicks WHERE click_id=? AND partner_id=?").bind(b.clickId,partnerId).first();
  if(!click)return fail("Click attribution could not be verified.",422);if(click.click_status!=="recorded")return fail("Click was flagged for review and cannot be attributed automatically.",422);
  const listing=await env.DB.prepare("SELECT id FROM partner_listings WHERE id=? AND partner_id=?").bind(click.listing_id,partnerId).first();if(!listing)return fail("Listing ownership mismatch.",403);
  const existing=await env.DB.prepare("SELECT id,status FROM partner_conversions WHERE partner_id=? AND transaction_id=?").bind(partnerId,b.transactionId).first();
  if(existing){
    const status=b.eventType==="cancelled"?"cancelled":b.eventType==="refunded"?"refunded":b.eventType==="disputed"?"disputed":existing.status;
    if(status!==existing.status){await env.DB.prepare("UPDATE partner_conversions SET status=? WHERE id=? AND partner_id=?").bind(status,existing.id,partnerId).run();await env.DB.prepare("INSERT INTO partner_conversion_events(id,conversion_id,event_type,payload_json) VALUES(?,?,?,?)").bind(rid(),existing.id,b.eventType,JSON.stringify({source:"signed_postback"})).run();if(["cancelled","refunded"].includes(status)){const cv=await env.DB.prepare("SELECT commission_minor,commission_currency FROM partner_conversions WHERE id=?").bind(existing.id).first();if(Number(cv?.commission_minor)>0)await env.DB.prepare("INSERT OR IGNORE INTO partner_commission_ledger(id,partner_id,conversion_id,entry_type,amount_minor,currency,memo) SELECT ?,?,?, 'reversal',?,?,? WHERE NOT EXISTS (SELECT 1 FROM partner_commission_ledger WHERE conversion_id=? AND entry_type='reversal')").bind(rid(),partnerId,existing.id,-Math.abs(cv.commission_minor),cv.commission_currency,"Commission reversal after "+status,existing.id).run();}}
    return json({ok:true,duplicate:true,conversionId:existing.id});
  }
  if(b.eventType!=="booked")return fail("A first event must be booked.",409);
  const rule=await env.DB.prepare("SELECT rate_bps,currency,attribution_window_days FROM partner_commission_rules WHERE partner_id=? AND (listing_id=? OR listing_id IS NULL) AND effective_from<=? AND (effective_to IS NULL OR effective_to>?) ORDER BY CASE WHEN listing_id IS NULL THEN 1 ELSE 0 END,effective_from DESC LIMIT 1").bind(partnerId,click.listing_id,new Date().toISOString(),new Date().toISOString()).first();
  const windowDays=Number(rule?.attribution_window_days||30);if(Date.parse(click.clicked_at)<Date.now()-windowDays*86400000)return fail("Click is outside the partner attribution window.",422);if(rule&&rule.currency!==b.currency)return fail("Commission rule currency must match reported order currency; FX conversion is not enabled.",422);
  const commission=Math.floor(b.orderValueMinor*Number(rule?.rate_bps||0)/10000),commissionCurrency=rule?.currency||b.currency;
  const id=rid();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO partner_conversions(id,partner_id,listing_id,click_id,transaction_id,order_value_minor,order_currency,commission_minor,commission_currency,status,occurred_at,source_type) VALUES(?,?,?,?,?,?,?,?,?,'pending',?,'postback')").bind(id,partnerId,click.listing_id,b.clickId,b.transactionId,b.orderValueMinor,b.currency,commission,commissionCurrency,String(b.occurredAt||new Date().toISOString()).slice(0,40)),
    env.DB.prepare("INSERT INTO partner_conversion_events(id,conversion_id,event_type,payload_json) VALUES(?,?,?,?)").bind(rid(),id,"booked",JSON.stringify({source:"signed_postback"})),
    env.DB.prepare("INSERT INTO partner_commission_ledger(id,partner_id,conversion_id,entry_type,amount_minor,currency,memo) VALUES(?,?,?,'accrual',?,?,?)").bind(rid(),partnerId,id,commission,commissionCurrency,"Pending commission accrual")
  ]);
  return json({ok:true,accepted:true,conversionId:id},201);
}
async function runPartnerAiReview(env,input){const flags=[];let score=0;if(!input.websiteUrl)flags.push("website_not_provided");if(/gmail\\.com|yahoo\\.com|outlook\\.com|hotmail\\.com/i.test(input.contactEmail))flags.push("free_email_domain_manual_check");if(!input.websiteUrl)score+=15;if(flags.includes("free_email_domain_manual_check"))score+=10;let ai={configured:false,summary:"AI review unavailable; manual review required."};if(env.AI?.run){try{const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[{role:"system",content:"You are a cautious partner-onboarding screening assistant. Identify inconsistencies and missing evidence only. Never decide approval, infer criminality, or claim legal verification. Return JSON with summary (max 300 chars) and flags (array of short snake_case strings)."},{"role":"user",content:JSON.stringify({legalName:input.legalName,displayName:input.displayName,countryCode:input.countryCode,websiteUrl:input.websiteUrl||"",contactEmail:input.contactEmail,category:input.category})}]});const raw=result?.response||result?.result||"";const parsed=typeof raw==="string"?JSON.parse(raw):raw;if(parsed&&typeof parsed.summary==="string"){ai={configured:true,summary:parsed.summary.slice(0,300)};for(const flag of Array.isArray(parsed.flags)?parsed.flags.slice(0,8):[])if(typeof flag==="string"&&/^[a-z0-9_]{2,50}$/.test(flag))flags.push("ai_"+flag);}}catch{ai={configured:true,summary:"AI screening did not return a valid result; manual review required."};flags.push("ai_review_error");}}return{score:Math.min(100,score),flags:[...new Set(flags)],ai};}
async function sendPartnerEmail(env,to,subject,message){if(!env.RESEND_API_KEY||!env.FSG_PARTNER_FROM_EMAIL)return false;try{const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.FSG_PARTNER_FROM_EMAIL,to:[to],subject,text:message})});return r.ok;}catch{return false;}}
export async function handlePartnerHub(request,env){
  if(!env.DB)return fail("Database unavailable.",503);
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/",method=request.method;
  if(path==="/api/partners/verify-email"&&method==="GET"){
    const token=url.searchParams.get("token")||"";
    if(!/^[A-Za-z0-9_-]{32,100}$/.test(token))return fail("Invalid or expired verification link.",400);
    const tokenHash=await digest(token);
    const row=await env.DB.prepare("SELECT partner_id FROM partner_email_verification_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tokenHash).first();
    if(!row)return fail("This verification link is invalid, expired or already used.",410);
    await env.DB.batch([
      env.DB.prepare("UPDATE partner_email_verification_tokens SET used_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE token_hash=? AND used_at IS NULL").bind(tokenHash),
      env.DB.prepare("UPDATE partners SET email_verified_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(row.partner_id)
    ]);
    return json({ok:true,message:"Business contact email verified. Your application is still pending manual review."});
  }
  if(path==="/api/partners/catalog"&&method==="GET"){
    const category=url.searchParams.get("category")||"",country=(url.searchParams.get("country")||"").toUpperCase(),destination=(url.searchParams.get("destination")||"").slice(0,100);
    const rows=await env.DB.prepare("SELECT l.id,l.partner_id,p.display_name AS partner_name,l.category,l.title,l.description,l.destination_country,l.destination_name,l.currency,l.price_minor,l.price_type,l.language,l.sponsored,l.attributes_json FROM partner_listings l JOIN partners p ON p.id=l.partner_id WHERE l.status='approved' AND p.status='approved' AND (?='' OR l.category=?) AND (?='' OR l.destination_country=?) AND (?='' OR lower(l.destination_name) LIKE lower(?)) ORDER BY CASE WHEN ?<>'' AND lower(l.destination_name)=lower(?) THEN 0 WHEN ?<>'' AND lower(l.destination_name) LIKE lower(?) THEN 1 ELSE 2 END,l.sponsored DESC,l.title LIMIT 100").bind(category,category,country,country,destination,"%"+destination+"%",destination,destination,destination,"%"+destination+"%").all();
    return json({ok:true,rankingPolicy:"relevance_then_labelled_sponsorship; never commission_bid",listings:rows.results.map(x=>({...x,attributes:JSON.parse(x.attributes_json||"{}"),attributes_json:undefined,bookingUrl:"/api/go/"+x.id}))});
  }
  if(path==="/api/partners/postback"&&method==="POST")return postback(request,env);
  const go=path.match(/^\/api\/go\/([A-Za-z0-9_-]{8,80})$/);
  if(go&&method==="GET"){
    const listing=await env.DB.prepare("SELECT l.id,l.partner_id,l.target_url,p.status partner_status,p.tier FROM partner_listings l JOIN partners p ON p.id=l.partner_id WHERE l.id=? AND l.status='approved'").bind(go[1]).first();
    if(!listing||listing.partner_status!=="approved"||!validUrl(listing.target_url))return fail("Listing unavailable.",404);
    const clickId=rid(),source=(url.searchParams.get("src")||"").slice(0,80),campaign=(url.searchParams.get("campaign")||"").slice(0,100),sub=(url.searchParams.get("sub")||"").slice(0,120);
    const recent=await env.DB.prepare("SELECT COUNT(*) n FROM partner_clicks WHERE partner_id=? AND clicked_at>datetime('now','-1 minute')").bind(listing.partner_id).first();const clickStatus=Number(recent?.n||0)>100?"suspected_fraud":"recorded";
    await env.DB.prepare("INSERT INTO partner_clicks(click_id,partner_id,listing_id,source,campaign,sub_id,click_status) VALUES(?,?,?,?,?,?,?)").bind(clickId,listing.partner_id,listing.id,source,campaign,sub,clickStatus).run();
    const destination=new URL(listing.target_url);destination.searchParams.set("click_id",clickId);if(source)destination.searchParams.set("fsg_source",source);if(campaign)destination.searchParams.set("fsg_campaign",campaign);return Response.redirect(destination.toString(),302);
  }
  const user=await getUser(request,env);
  const admin=user&&["admin","super_admin"].includes(user.role);
  const readBody=async()=>{try{return await request.json();}catch{return null;}};
  if(path==="/api/partners/register"&&method==="POST"){
    if(!user)return fail("Sign in before registering as a partner.",401);
    const b=await readBody();if(!b||typeof b.legalName!=="string"||!b.legalName.trim()||b.legalName.length>180||typeof b.displayName!=="string"||!b.displayName.trim()||b.displayName.length>120||!validCode(String(b.countryCode||"").toUpperCase())||typeof b.contactEmail!=="string"||b.contactEmail.length>254||!/^\S+@\S+\.\S+$/.test(b.contactEmail)||!["hotel","esim","tour","transport","car_rental","insurance","other"].includes(b.category))return fail("Complete the required partner business details.");
    const website=b.websiteUrl?String(b.websiteUrl):"";if(website&&!validUrl(website))return fail("Website must be a valid public HTTPS URL.");if(b.agreementAccepted!==true||b.agreementVersion!=="partner-standards-v1.0-2026-12-23")return fail("Accept the current Partner Agreement and Partner Standards before submitting.");
    const id=rid();try{await env.DB.batch([env.DB.prepare("INSERT INTO partners(id,owner_user_id,legal_name,display_name,country_code,website_url,contact_email,category,agreement_version,agreement_accepted_at) VALUES(?,?,?,?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))").bind(id,user.id,b.legalName.trim(),b.displayName.trim(),b.countryCode.toUpperCase(),website,b.contactEmail.trim().toLowerCase(),b.category,b.agreementVersion),env.DB.prepare("INSERT INTO partner_members(partner_id,user_id,member_role) VALUES(?,?,'owner')").bind(id,user.id)]);}catch{return fail("A partner account already exists or the details could not be saved.",409);}
    const screening=await runPartnerAiReview(env,{legalName:b.legalName.trim(),displayName:b.displayName.trim(),countryCode:b.countryCode.toUpperCase(),websiteUrl:website,contactEmail:b.contactEmail.trim().toLowerCase(),category:b.category});await env.DB.prepare("UPDATE partners SET review_score=?,review_flags_json=?,review_notes=? WHERE id=?").bind(screening.score,JSON.stringify(screening.flags),screening.ai.summary,id).run();await audit(env,id,user.id,"partner.registration.created","partner",id,{agreementVersion:b.agreementVersion,agreementAccepted:true,aiReviewConfigured:screening.ai.configured,reviewFlags:screening.flags});const token="fsgv_"+rid().replace(/-/g,"")+rid().replace(/-/g,"");await env.DB.prepare("INSERT INTO partner_email_verification_tokens(id,partner_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(rid(),id,await digest(token),new Date(Date.now()+24*60*60*1000).toISOString()).run();const verifyUrl=new URL("/partner-hub/verify.html",url.origin);verifyUrl.searchParams.set("token",token);const emailSent=await sendPartnerEmail(env,b.contactEmail.trim().toLowerCase(),"Verify your FLYSMARTGLOBAL partner email","Please verify your business contact email using this one-time link (valid for 24 hours): "+verifyUrl.toString()+"\n\nYour application remains pending until manual business review. Verification does not mean approval.");return json({ok:true,emailSent,partner:{id,status:"pending",tier:"C",emailVerification:"sent_or_provider_not_configured"}},201);
  }
  if(!user)return fail("Authentication required.",401);
  const partner=await partnerFor(env,user.id);
  if(path==="/api/partners/me"&&method==="GET")return json({ok:true,partner:partner?{id:partner.id,legalName:partner.legal_name,displayName:partner.display_name,countryCode:partner.country_code,category:partner.category,tier:partner.tier,status:partner.status}:null});
  if(path==="/api/partners/listings"&&method==="POST"){
    if(!partner)return fail("Register a partner account first.",403);if(partner.status!=="approved")return fail("Partner account must be approved before listings can be published.",403);
    const b=await readBody();if(!b||typeof b.title!=="string"||!b.title.trim()||b.title.length>180||!["hotel","esim","tour","transport","car_rental","insurance","other"].includes(b.category)||!validUrl(String(b.targetUrl||""))||!/^[A-Z]{3}$/.test(b.currency||"")||!["en","es","vi"].includes(b.language||"en"))return fail("Invalid listing fields.");
    const id=rid();await env.DB.prepare("INSERT INTO partner_listings(id,partner_id,category,title,description,destination_country,destination_name,target_url,currency,price_minor,price_type,attributes_json,language,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')").bind(id,partner.id,b.category,b.title.trim(),String(b.description||"").slice(0,3000),String(b.destinationCountry||"").slice(0,2).toUpperCase(),String(b.destinationName||"").slice(0,120),b.targetUrl,b.currency,b.priceMinor==null?null:Number.isSafeInteger(b.priceMinor)&&b.priceMinor>=0?b.priceMinor:null,b.priceType==="verified"?"verified":"indicative",JSON.stringify(b.attributes||{}).slice(0,5000),b.language||"en").run();
    await audit(env,partner.id,user.id,"listing.created","listing",id);return json({ok:true,id,status:"pending"},201);
  }
  if(path==="/api/partners/listings"&&method==="GET"){
    if(!partner)return fail("Partner account not found.",404);
    const rows=await env.DB.prepare("SELECT id,category,title,description,destination_country,destination_name,currency,price_minor,price_type,language,status,sponsored,created_at FROM partner_listings WHERE partner_id=? ORDER BY created_at DESC LIMIT 200").bind(partner.id).all();return json({ok:true,listings:rows.results});
  }
  if(path==="/api/partners/dashboard"&&method==="GET"){
    if(!partner)return fail("Partner account not found.",404);
    const [clicks,conversions,commission]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) n FROM partner_clicks WHERE partner_id=?").bind(partner.id).first(),
      env.DB.prepare("SELECT status,COUNT(*) n FROM partner_conversions WHERE partner_id=? GROUP BY status").bind(partner.id).all(),
      env.DB.prepare("SELECT currency,SUM(amount_minor) amount_minor FROM partner_commission_ledger WHERE partner_id=? GROUP BY currency").bind(partner.id).all()
    ]);return json({ok:true,tier:partner.tier,status:partner.status,clicks:clicks.n,conversions:conversions.results,ledger:commission.results,conversionTracking:partner.tier==="C"?"click_only":"partner_reported"});
  }
  if(path==="/api/partners/conversions"&&method==="GET"){
    if(!partner)return fail("Partner account not found.",404);const rows=await env.DB.prepare("SELECT id,listing_id,click_id,transaction_id,order_value_minor,order_currency,commission_minor,commission_currency,status,occurred_at,reported_at,source_type FROM partner_conversions WHERE partner_id=? ORDER BY reported_at DESC LIMIT 500").bind(partner.id).all();return json({ok:true,conversions:rows.results});
  }
  if(path==="/api/partners/commissions"&&method==="GET"){
    if(!partner)return fail("Partner account not found.",404);const rows=await env.DB.prepare("SELECT id,conversion_id,entry_type,amount_minor,currency,memo,created_at FROM partner_commission_ledger WHERE partner_id=? ORDER BY created_at DESC LIMIT 500").bind(partner.id).all();return json({ok:true,ledger:rows.results});
  }
  if(path==="/api/partners/reports/import"&&method==="POST"){
    if(!partner)return fail("Partner account not found.",404);if(!["A","B"].includes(partner.tier))return fail("Tier C partners have click-only tracking and cannot submit conversion reports as verified.",403);
    const b=await readBody();if(!b||!Array.isArray(b.rows)||b.rows.length>1000)return fail("Provide up to 1,000 parsed report rows.");
    let accepted=0,unverified=0,duplicates=0;for(const row of b.rows){if(!row||typeof row.transactionId!=="string"||typeof row.clickId!=="string"||!Number.isSafeInteger(row.orderValueMinor)||row.orderValueMinor<0||!/^[A-Z]{3}$/.test(row.currency||"")){unverified++;continue;}
      const click=await env.DB.prepare("SELECT listing_id FROM partner_clicks WHERE click_id=? AND partner_id=?").bind(row.clickId,partner.id).first();if(!click){unverified++;continue;}
      try{const id=rid();await env.DB.prepare("INSERT INTO partner_conversions(id,partner_id,listing_id,click_id,transaction_id,order_value_minor,order_currency,commission_currency,status,source_type) VALUES(?,?,?,?,?,?,?,?,'unverified','report_import')").bind(id,partner.id,click.listing_id,row.clickId,row.transactionId,row.orderValueMinor,row.currency,row.currency).run();accepted++;}catch{duplicates++;}
    }
    await audit(env,partner.id,user.id,"conversion.report.import","report",null,{accepted,unverified,duplicates});return json({ok:true,accepted,unverified,duplicates,status:"unverified_until_reconciled"});
  }
  if(path==="/api/admin/partners/credential/rotate"&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);
    const b=await readBody();if(typeof b?.partnerId!=="string")return fail("Partner ID required.");
    const target=await env.DB.prepare("SELECT id,status,tier FROM partners WHERE id=?").bind(b.partnerId).first();if(!target||target.status!=="approved"||target.tier!=="A")return fail("Only approved Tier A partners can receive postback credentials.",403);
    const secret="fsgp_"+rid().replace(/-/g,"")+rid().replace(/-/g,"");
    await env.DB.prepare("UPDATE partners SET postback_secret_hash=? WHERE id=?").bind(await digestB64(secret),target.id).run();
    await audit(env,target.id,user.id,"admin.partner.credential.rotate","partner",target.id);
    return json({ok:true,partnerId:target.id,secret,warning:"Copy this secret now. It is shown once and cannot be retrieved later."},201);
  }
  if(path==="/api/admin/partners/listings"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);
    const rows=await env.DB.prepare("SELECT l.id,l.partner_id,p.display_name partner_name,l.title,l.category,l.status,l.target_url,l.currency,l.price_minor,l.price_type,l.created_at FROM partner_listings l JOIN partners p ON p.id=l.partner_id ORDER BY l.created_at DESC LIMIT 500").all();
    return json({ok:true,listings:rows.results});
  }
  const listingAdmin=path.match(/^\/api\/admin\/listings\/([\w-]+)\/status$/);
  if(listingAdmin&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const b=await readBody();
    if(!["approved","rejected","paused"].includes(b?.status))return fail("Invalid listing status.");
    const row=await env.DB.prepare("SELECT id,partner_id FROM partner_listings WHERE id=?").bind(listingAdmin[1]).first();if(!row)return fail("Listing not found.",404);
    await env.DB.prepare("UPDATE partner_listings SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,row.id).run();
    await audit(env,row.partner_id,user.id,"admin.listing.status","listing",row.id,{status:b.status});return json({ok:true});
  }
  if(path==="/api/admin/partners/commission-adjustment"&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const b=await readBody();
    if(typeof b?.partnerId!=="string"||typeof b?.conversionId!=="string"||!Number.isSafeInteger(b.amountMinor)||!b.amountMinor||! /^[A-Z]{3}$/.test(b.currency||"")||typeof b.memo!=="string"||!b.memo.trim())return fail("Provide partner, conversion, non-zero minor-unit amount, currency and reason.");
    const cv=await env.DB.prepare("SELECT id FROM partner_conversions WHERE id=? AND partner_id=?").bind(b.conversionId,b.partnerId).first();if(!cv)return fail("Conversion not found for this partner.",404);
    await env.DB.prepare("INSERT INTO partner_commission_ledger(id,partner_id,conversion_id,entry_type,amount_minor,currency,memo,created_by) VALUES(?,?,?,'adjustment',?,?,?,?)").bind(rid(),b.partnerId,b.conversionId,b.amountMinor,b.currency,b.memo.trim().slice(0,500),user.id).run();
    await audit(env,b.partnerId,user.id,"admin.commission.adjustment","conversion",b.conversionId,{amountMinor:b.amountMinor,currency:b.currency});return json({ok:true,appendOnly:true});
  }
  if(path==="/api/admin/partners/payment-record"&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const b=await readBody();
    if(typeof b?.partnerId!=="string"||!Number.isSafeInteger(b.amountMinor)||b.amountMinor<=0||! /^[A-Z]{3}$/.test(b.currency||"")||typeof b.reference!=="string"||!b.reference.trim())return fail("Invalid payment record.");
    const id=rid();await env.DB.prepare("INSERT INTO partner_payments(id,partner_id,amount_minor,currency,payment_reference,received_at,proof_url,status) VALUES(?,?,?,?,?,?,?,'recorded')").bind(id,b.partnerId,b.amountMinor,b.currency,b.reference.trim().slice(0,180),String(b.receivedAt||"").slice(0,40)||null,String(b.proofUrl||"").slice(0,500)).run();
    await audit(env,b.partnerId,user.id,"admin.payment.record","payment",id,{amountMinor:b.amountMinor,currency:b.currency});return json({ok:true,id,status:"recorded_not_paid"});
  }
  const paymentConfirm=path.match(/^\/api\/admin\/partners\/payments\/([\w-]+)\/confirm$/);
  if(paymentConfirm&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const r=await env.DB.prepare("UPDATE partner_payments SET status='confirmed',confirmed_by=? WHERE id=? AND status='recorded'").bind(user.id,paymentConfirm[1]).run();
    if(!r.meta.changes)return fail("Payment record not found or already processed.",409);
    const p=await env.DB.prepare("SELECT partner_id FROM partner_payments WHERE id=?").bind(paymentConfirm[1]).first();await audit(env,p.partner_id,user.id,"admin.payment.confirm","payment",paymentConfirm[1]);return json({ok:true,status:"confirmed"});
  }
  if(path==="/api/partners/disputes"&&method==="POST"){
    if(!partner)return fail("Partner account not found.",404);const b=await readBody();
    if(typeof b?.reason!=="string"||!b.reason.trim()||b.reason.length>180)return fail("A dispute reason is required.");
    if(b.conversionId){const cv=await env.DB.prepare("SELECT id FROM partner_conversions WHERE id=? AND partner_id=?").bind(b.conversionId,partner.id).first();if(!cv)return fail("Conversion not found.",404);}
    const id=rid();await env.DB.prepare("INSERT INTO partner_disputes(id,partner_id,conversion_id,reason,details) VALUES(?,?,?,?,?)").bind(id,partner.id,b.conversionId||null,b.reason.trim(),String(b.details||"").slice(0,3000)).run();
    if(b.conversionId)await env.DB.prepare("UPDATE partner_conversions SET status='disputed' WHERE id=? AND partner_id=?").bind(b.conversionId,partner.id).run();
    await audit(env,partner.id,user.id,"partner.dispute.created","dispute",id);return json({ok:true,id,status:"open"},201);
  }
  if(path==="/api/admin/partners/disputes"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);const rows=await env.DB.prepare("SELECT d.*,p.display_name partner_name FROM partner_disputes d JOIN partners p ON p.id=d.partner_id ORDER BY d.created_at DESC LIMIT 500").all();return json({ok:true,disputes:rows.results});
  }
  const disputeReview=path.match(/^\/api\/admin\/partners\/disputes\/([\w-]+)\/resolve$/);
  if(disputeReview&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const b=await readBody();if(!["resolved","rejected"].includes(b?.status)||typeof b.resolution!=="string"||!b.resolution.trim())return fail("Resolution and final status are required.");
    const d=await env.DB.prepare("SELECT id,partner_id FROM partner_disputes WHERE id=?").bind(disputeReview[1]).first();if(!d)return fail("Dispute not found.",404);
    await env.DB.prepare("UPDATE partner_disputes SET status=?,resolution=?,resolved_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,b.resolution.trim().slice(0,3000),d.id).run();
    await audit(env,d.partner_id,user.id,"admin.dispute.resolve","dispute",d.id,{status:b.status});return json({ok:true});
  }
  if(path==="/api/admin/partners"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);const rows=await env.DB.prepare("SELECT id,legal_name,display_name,country_code,contact_email,category,tier,status,email_verified_at,agreement_version,review_score,review_flags_json,review_notes,created_at FROM partners ORDER BY created_at DESC LIMIT 500").all();return json({ok:true,partners:rows.results});
  }
  const partnerAdmin=path.match(/^\/api\/admin\/partners\/([\w-]+)\/(approve|status|tier|commission)$/);
  if(partnerAdmin&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const [,pid,action]=partnerAdmin,b=await readBody();const target=await env.DB.prepare("SELECT id FROM partners WHERE id=?").bind(pid).first();if(!target)return fail("Partner not found.",404);
    if(action==="approve"){if(b?.confirmed!==true)return fail("Explicitly confirm business verification before approval.");const gate=await env.DB.prepare("SELECT email_verified_at,agreement_version,agreement_accepted_at,contact_email,display_name FROM partners WHERE id=?").bind(pid).first();if(!gate?.email_verified_at||!gate?.agreement_version||!gate?.agreement_accepted_at)return fail("Partner approval blocked: verified contact email and accepted current agreement are required.",409);await env.DB.prepare("UPDATE partners SET status='approved',reviewed_by=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(user.id,pid).run();await sendPartnerEmail(env,gate.contact_email,"Your FLYSMARTGLOBAL partner application was approved","Hello "+gate.display_name+", your partner application has been approved. You can now sign in to Partner Hub and submit travel listings for separate review.");}
    if(action==="status"){if(!["additional_verification","rejected","suspended","approved"].includes(b?.status))return fail("Invalid partner status.");await env.DB.prepare("UPDATE partners SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,pid).run();}
    if(action==="tier"){if(!["A","B","C"].includes(b?.tier))return fail("Invalid partner tier.");await env.DB.prepare("UPDATE partners SET tier=? WHERE id=?").bind(b.tier,pid).run();}
    if(action==="commission"){if(!Number.isInteger(b?.rateBps)||b.rateBps<0||b.rateBps>10000||! /^[A-Z]{3}$/.test(b.currency||""))return fail("Invalid commission rate or currency.");await env.DB.prepare("INSERT INTO partner_commission_rules(id,partner_id,rate_bps,currency,created_by) VALUES(?,?,?,?,?)").bind(rid(),pid,b.rateBps,b.currency,user.id).run();}
    await audit(env,pid,user.id,"admin.partner."+action,"partner",pid,b||{});return json({ok:true});
  }
  if(path==="/api/partners/statements"&&method==="GET"){
    if(!partner)return fail("Partner account not found.",404);
    const rows=await env.DB.prepare("SELECT id,period_start,period_end,currency,clicks,conversions,commission_minor,status,created_at FROM partner_statements WHERE partner_id=? ORDER BY period_start DESC LIMIT 120").bind(partner.id).all();
    return json({ok:true,statements:rows.results});
  }
  if(path==="/api/admin/partners/statements/create"&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);
    const b=await readBody();if(typeof b?.partnerId!=="string"||typeof b.periodStart!=="string"||typeof b.periodEnd!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.periodStart)||!/^\d{4}-\d{2}-\d{2}$/.test(b.periodEnd)||b.periodEnd<b.periodStart)return fail("Provide a partner and valid statement period.");
    const p=await env.DB.prepare("SELECT id FROM partners WHERE id=?").bind(b.partnerId).first();if(!p)return fail("Partner not found.",404);
    const currencies=await env.DB.prepare("SELECT currency,SUM(amount_minor) amount_minor FROM partner_commission_ledger WHERE partner_id=? AND created_at>=? AND created_at<date(?,'+1 day') GROUP BY currency").bind(p.id,b.periodStart,b.periodEnd).all();
    const clicks=await env.DB.prepare("SELECT COUNT(*) n FROM partner_clicks WHERE partner_id=? AND clicked_at>=? AND clicked_at<date(?,'+1 day')").bind(p.id,b.periodStart,b.periodEnd).first();
    const conversions=await env.DB.prepare("SELECT COUNT(*) n FROM partner_conversions WHERE partner_id=? AND reported_at>=? AND reported_at<date(?,'+1 day')").bind(p.id,b.periodStart,b.periodEnd).first();
    const created=[];for(const row of currencies.results){const id=rid();await env.DB.prepare("INSERT INTO partner_statements(id,partner_id,period_start,period_end,currency,clicks,conversions,commission_minor,status) VALUES(?,?,?,?,?,?,?,?,'issued') ON CONFLICT(partner_id,period_start,period_end,currency) DO NOTHING").bind(id,p.id,b.periodStart,b.periodEnd,row.currency,clicks.n,conversions.n,row.amount_minor||0).run();created.push({currency:row.currency,amountMinor:row.amount_minor||0});}
    await audit(env,p.id,user.id,"admin.statement.create","statement",null,{periodStart:b.periodStart,periodEnd:b.periodEnd,currencies:created});
    return json({ok:true,statements:created,clicks:clicks.n,conversions:conversions.n});
  }
  const conversionAdmin=path.match(/^\/api\/admin\/partners\/conversions\/([\w-]+)\/status$/);
  if(conversionAdmin&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const b=await readBody();
    if(!["pending","on_hold","approved","payable","cancelled","refunded","disputed","unverified"].includes(b?.status))return fail("Invalid conversion status. Paid requires a confirmed payment allocation.");
    const cv=await env.DB.prepare("SELECT id,partner_id,status FROM partner_conversions WHERE id=?").bind(conversionAdmin[1]).first();if(!cv)return fail("Conversion not found.",404);
    await env.DB.prepare("UPDATE partner_conversions SET status=? WHERE id=?").bind(b.status,cv.id).run();
    await env.DB.prepare("INSERT INTO partner_conversion_events(id,conversion_id,event_type,payload_json) VALUES(?,?,?,?)").bind(rid(),cv.id,"admin_status_"+b.status,JSON.stringify({actor:user.id,reason:String(b.reason||"").slice(0,500)})).run();
    await audit(env,cv.partner_id,user.id,"admin.conversion.status","conversion",cv.id,{from:cv.status,to:b.status,reason:String(b.reason||"").slice(0,500)});return json({ok:true,status:b.status});
  }
  if(path==="/api/admin/partners/reconciliation"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);const rows=await env.DB.prepare("SELECT p.id,p.display_name,p.tier,p.status,COUNT(DISTINCT c.click_id) clicks,COUNT(DISTINCT v.id) conversions,COALESCE(SUM(v.commission_minor),0) commission_minor,COALESCE(v.commission_currency,p.payout_currency) currency FROM partners p LEFT JOIN partner_clicks c ON c.partner_id=p.id LEFT JOIN partner_conversions v ON v.partner_id=p.id GROUP BY p.id ORDER BY p.display_name").all();return json({ok:true,partners:rows.results});
  }
  return fail("Not found.",404);
}
