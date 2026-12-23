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
async function digest(s){return b64url(await crypto.subtle.digest("SHA-256",enc.encode(s)));}
async function hmac(s,key){const k=await crypto.subtle.importKey("raw",enc.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64url(await crypto.subtle.sign("HMAC",k,enc.encode(s)));}
function safeEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function cookie(request){const s=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-fsg_session="));return s?decodeURIComponent(s.slice(19)):"";}
async function getUser(request,env){const token=cookie(request);const [sid,sig]=token.split(".");if(!sid||!sig||!env.SESSION_SECRET)return null;if(!safeEqual(sig,await hmac(sid,env.SESSION_SECRET)))return null;return await env.DB.prepare("SELECT u.id,u.email,u.role,u.status FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.token_hash=? AND s.expires_at>? AND u.status='active'").bind(sid,await digest(token),new Date().toISOString()).first();}
async function audit(env,partnerId,userId,action,type=null,target=null,details={}){await env.DB.prepare("INSERT INTO partner_audit_logs(id,partner_id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?,?)").bind(rid(),partnerId,userId,action,type,target,JSON.stringify(details)).run();}
async function partnerFor(env,userId){return env.DB.prepare("SELECT p.* FROM partners p JOIN partner_members m ON m.partner_id=p.id WHERE m.user_id=? ORDER BY CASE m.member_role WHEN 'owner' THEN 0 ELSE 1 END LIMIT 1").bind(userId).first();}
function validUrl(value){try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)&&!["localhost","127.0.0.1"].includes(u.hostname)&&!/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname);}catch{return false;}}
function validCode(s){return typeof s==="string"&&/^[A-Z]{2}$/.test(s);}
async function postback(request,env){
  const raw=await request.text();if(raw.length>20000)return fail("Payload too large.",413);
  const timestamp=request.headers.get("X-FSG-Timestamp")||"",nonce=request.headers.get("X-FSG-Nonce")||"",signature=request.headers.get("X-FSG-Signature")||"",partnerId=request.headers.get("X-FSG-Partner")||"";
  if(!/^\d{10,13}$/.test(timestamp)||!/^[-A-Za-z0-9_]{12,100}$/.test(nonce)||!partnerId||!signature)return fail("Missing signed postback headers.",401);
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
  const click=await env.DB.prepare("SELECT click_id,partner_id,listing_id FROM partner_clicks WHERE click_id=? AND partner_id=?").bind(b.clickId,partnerId).first();
  if(!click)return fail("Click attribution could not be verified.",422);
  const listing=await env.DB.prepare("SELECT id FROM partner_listings WHERE id=? AND partner_id=?").bind(click.listing_id,partnerId).first();if(!listing)return fail("Listing ownership mismatch.",403);
  const existing=await env.DB.prepare("SELECT id,status FROM partner_conversions WHERE partner_id=? AND transaction_id=?").bind(partnerId,b.transactionId).first();
  if(existing){
    const status=b.eventType==="cancelled"?"cancelled":b.eventType==="refunded"?"refunded":b.eventType==="disputed"?"disputed":existing.status;
    if(status!==existing.status){await env.DB.prepare("UPDATE partner_conversions SET status=? WHERE id=? AND partner_id=?").bind(status,existing.id,partnerId).run();await env.DB.prepare("INSERT INTO partner_conversion_events(id,conversion_id,event_type,payload_json) VALUES(?,?,?,?)").bind(rid(),existing.id,b.eventType,JSON.stringify({source:"signed_postback"})).run();}
    return json({ok:true,duplicate:true,conversionId:existing.id});
  }
  if(b.eventType!=="booked")return fail("A first event must be booked.",409);
  const rule=await env.DB.prepare("SELECT rate_bps,currency FROM partner_commission_rules WHERE partner_id=? AND (listing_id=? OR listing_id IS NULL) AND effective_from<=? AND (effective_to IS NULL OR effective_to>?) ORDER BY CASE WHEN listing_id IS NULL THEN 1 ELSE 0 END,effective_from DESC LIMIT 1").bind(partnerId,click.listing_id,new Date().toISOString(),new Date().toISOString()).first();
  const commission=Math.floor(b.orderValueMinor*Number(rule?.rate_bps||0)/10000),commissionCurrency=rule?.currency||b.currency;
  const id=rid();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO partner_conversions(id,partner_id,listing_id,click_id,transaction_id,order_value_minor,order_currency,commission_minor,commission_currency,status,occurred_at,source_type) VALUES(?,?,?,?,?,?,?,?,?,'pending',?,'postback')").bind(id,partnerId,click.listing_id,b.clickId,b.transactionId,b.orderValueMinor,b.currency,commission,commissionCurrency,String(b.occurredAt||new Date().toISOString()).slice(0,40)),
    env.DB.prepare("INSERT INTO partner_conversion_events(id,conversion_id,event_type,payload_json) VALUES(?,?,?,?)").bind(rid(),id,"booked",JSON.stringify({source:"signed_postback"})),
    env.DB.prepare("INSERT INTO partner_commission_ledger(id,partner_id,conversion_id,entry_type,amount_minor,currency,memo) VALUES(?,?,?,'accrual',?,?,?)").bind(rid(),partnerId,id,commission,commissionCurrency,"Pending commission accrual")
  ]);
  return json({ok:true,accepted:true,conversionId:id},201);
}
export async function handlePartnerHub(request,env){
  if(!env.DB)return fail("Database unavailable.",503);
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/",method=request.method;
  if(path==="/api/partners/postback"&&method==="POST")return postback(request,env);
  const go=path.match(/^\/api\/go\/([A-Za-z0-9_-]{8,80})$/);
  if(go&&method==="GET"){
    const listing=await env.DB.prepare("SELECT l.id,l.partner_id,l.target_url,p.status partner_status,p.tier FROM partner_listings l JOIN partners p ON p.id=l.partner_id WHERE l.id=? AND l.status='approved'").bind(go[1]).first();
    if(!listing||listing.partner_status!=="approved")return fail("Listing unavailable.",404);
    const clickId=rid(),source=(url.searchParams.get("src")||"").slice(0,80),campaign=(url.searchParams.get("campaign")||"").slice(0,100),sub=(url.searchParams.get("sub")||"").slice(0,120);
    await env.DB.prepare("INSERT INTO partner_clicks(click_id,partner_id,listing_id,source,campaign,sub_id) VALUES(?,?,?,?,?,?)").bind(clickId,listing.partner_id,listing.id,source,campaign,sub).run();
    return Response.redirect(listing.target_url,302);
  }
  const user=await getUser(request,env);
  const admin=user&&["admin","super_admin"].includes(user.role);
  const readBody=async()=>{try{return await request.json();}catch{return null;}};
  if(path==="/api/partners/register"&&method==="POST"){
    if(!user)return fail("Sign in before registering as a partner.",401);
    const b=await readBody();if(!b||typeof b.legalName!=="string"||!b.legalName.trim()||b.legalName.length>180||typeof b.displayName!=="string"||!b.displayName.trim()||b.displayName.length>120||!validCode(String(b.countryCode||"").toUpperCase())||typeof b.contactEmail!=="string"||b.contactEmail.length>254||!/^\S+@\S+\.\S+$/.test(b.contactEmail)||!["hotel","esim","tour","transport","car_rental","insurance","other"].includes(b.category))return fail("Complete the required partner business details.");
    const website=b.websiteUrl?String(b.websiteUrl):"";if(website&&!validUrl(website))return fail("Website must be a valid public HTTP(S) URL.");
    const id=rid();try{await env.DB.batch([env.DB.prepare("INSERT INTO partners(id,owner_user_id,legal_name,display_name,country_code,website_url,contact_email,category) VALUES(?,?,?,?,?,?,?,?)").bind(id,user.id,b.legalName.trim(),b.displayName.trim(),b.countryCode.toUpperCase(),website,b.contactEmail.trim().toLowerCase(),b.category),env.DB.prepare("INSERT INTO partner_members(partner_id,user_id,member_role) VALUES(?,?,'owner')").bind(id,user.id)]);}catch{return fail("A partner account already exists or the details could not be saved.",409);}
    await audit(env,id,user.id,"partner.registration.created","partner",id);return json({ok:true,partner:{id,status:"pending",tier:"C"}},201);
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
  if(path==="/api/admin/partners"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);const rows=await env.DB.prepare("SELECT id,legal_name,display_name,country_code,contact_email,category,tier,status,created_at FROM partners ORDER BY created_at DESC LIMIT 500").all();return json({ok:true,partners:rows.results});
  }
  const partnerAdmin=path.match(/^\/api\/admin\/partners\/([\w-]+)\/(approve|status|tier|commission)$/);
  if(partnerAdmin&&method==="POST"){
    if(!admin)return fail("Administrator access required.",403);const [,pid,action]=partnerAdmin,b=await readBody();const target=await env.DB.prepare("SELECT id FROM partners WHERE id=?").bind(pid).first();if(!target)return fail("Partner not found.",404);
    if(action==="approve"){if(b?.confirmed!==true)return fail("Explicitly confirm business verification before approval.");await env.DB.prepare("UPDATE partners SET status='approved',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(pid).run();}
    if(action==="status"){if(!["additional_verification","rejected","suspended","approved"].includes(b?.status))return fail("Invalid partner status.");await env.DB.prepare("UPDATE partners SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,pid).run();}
    if(action==="tier"){if(!["A","B","C"].includes(b?.tier))return fail("Invalid partner tier.");await env.DB.prepare("UPDATE partners SET tier=? WHERE id=?").bind(b.tier,pid).run();}
    if(action==="commission"){if(!Number.isInteger(b?.rateBps)||b.rateBps<0||b.rateBps>10000||! /^[A-Z]{3}$/.test(b.currency||""))return fail("Invalid commission rate or currency.");await env.DB.prepare("INSERT INTO partner_commission_rules(id,partner_id,rate_bps,currency,created_by) VALUES(?,?,?,?,?)").bind(rid(),pid,b.rateBps,b.currency,user.id).run();}
    await audit(env,pid,user.id,"admin.partner."+action,"partner",pid,b||{});return json({ok:true});
  }
  if(path==="/api/admin/partners/reconciliation"&&method==="GET"){
    if(!admin)return fail("Administrator access required.",403);const rows=await env.DB.prepare("SELECT p.id,p.display_name,p.tier,p.status,COUNT(DISTINCT c.click_id) clicks,COUNT(DISTINCT v.id) conversions,COALESCE(SUM(v.commission_minor),0) commission_minor,COALESCE(v.commission_currency,p.payout_currency) currency FROM partners p LEFT JOIN partner_clicks c ON c.partner_id=p.id LEFT JOIN partner_conversions v ON v.partner_id=p.id GROUP BY p.id ORDER BY p.display_name").all();return json({ok:true,partners:rows.results});
  }
  return fail("Not found.",404);
}
