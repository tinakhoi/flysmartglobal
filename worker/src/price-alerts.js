// Periodic, opt-in flight price alerts. Requires Travelpayouts and Resend secrets.
import { sendFreeEmail } from "./email.js";
const API="https://api.travelpayouts.com/v2/prices/month-matrix";
const moneyMinor=(value,currency)=>Math.round(Number(value)*(currency==="VND"?1:100));
const formatMinor=(minor,currency)=>new Intl.NumberFormat("en-US",{style:"currency",currency,maximumFractionDigits:currency==="VND"?0:2}).format(minor/(currency==="VND"?1:100));
export async function checkFlightPriceAlerts(env){
  if(!env.DB||!env.TRAVELPAYOUTS_API_TOKEN)return {checked:0,notified:0,skipped:"fare_source_not_configured"};
  const alerts=await env.DB.prepare("SELECT a.*,u.email FROM flight_price_alerts a JOIN users u ON u.id=a.user_id WHERE a.active=1 AND a.travel_month>=strftime('%Y-%m','now') ORDER BY COALESCE(a.last_checked_at,'') ASC,a.created_at ASC LIMIT 12").all();
  let checked=0,notified=0;
  for(const a of alerts.results){
    try{
      const endpoint=new URL(API);
      endpoint.search=new URLSearchParams({origin:a.origin,destination:a.destination,month:a.travel_month+"-01",currency:a.currency,show_to_affiliates:"true"}).toString();
      const response=await fetch(endpoint,{headers:{Accept:"application/json","x-access-token":env.TRAVELPAYOUTS_API_TOKEN},signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw new Error("fare_source_http_"+response.status);
      const data=await response.json();
      if(data?.success===false)throw new Error("fare_source_rejected_request");
      if(!Array.isArray(data.data)&&!Array.isArray(data.prices))throw new Error("fare_source_invalid_response");
      const providerPrices=Array.isArray(data.data)?data.data:data.prices;
      const prices=providerPrices.filter(p=>p&&p.actual===true&&p.show_to_affiliates===true&&p.origin===a.origin&&p.destination===a.destination&&Number.isFinite(Number(p.value))&&Number(p.value)>0);
      if(!prices.length){
        await env.DB.prepare("UPDATE flight_price_alerts SET last_checked_at=?,last_price_minor=NULL,last_error=NULL,updated_at=? WHERE id=?").bind(new Date().toISOString(),new Date().toISOString(),a.id).run();
        checked++;continue;
      }
      const best=Math.min(...prices.map(p=>moneyMinor(p.value,a.currency)));
      const now=new Date().toISOString();
      await env.DB.prepare("UPDATE flight_price_alerts SET last_checked_at=?,last_price_minor=?,last_error=NULL,updated_at=? WHERE id=?").bind(now,best,now,a.id).run();
      checked++;
      if(best<=a.target_price_minor&&(!a.last_notified_price_minor||best<a.last_notified_price_minor)){
        if(!env.RESEND_API_KEY||!env.FSG_ALERT_FROM_EMAIL)continue;
        const amount=formatMinor(best,a.currency);
        const target=formatMinor(a.target_price_minor,a.currency);
        const mailStatus=await sendFreeEmail(env,{from:env.FSG_ALERT_FROM_EMAIL,to:a.email,subject:"FLYSMARTGLOBAL flight price alert: "+a.origin+" → "+a.destination,html:"<p>A cached partner fare matching your alert was found.</p><p><strong>"+a.origin+" → "+a.destination+"</strong><br>Travel month: "+a.travel_month+"<br>Lowest cached fare: "+amount+"<br>Your target: "+target+"</p><p>This is indicative cached fare data, not a live quote or a reservation. Confirm the current price and conditions on the provider's website.</p><p>Manage alerts in your FLYSMARTGLOBAL account.</p>"});
        if(mailStatus!=="accepted")throw new Error(mailStatus==="quota_reached"?"email_daily_quota_reached":mailStatus==="quota_unavailable"?"email_quota_unavailable":"notification_delivery_failed");
        await env.DB.prepare("UPDATE flight_price_alerts SET last_notified_price_minor=?,updated_at=? WHERE id=?").bind(best,now,a.id).run();
        notified++;
      }
    }catch(error){
      await env.DB.prepare("UPDATE flight_price_alerts SET last_checked_at=?,last_error=?,updated_at=? WHERE id=?").bind(new Date().toISOString(),String(error?.message||"check_failed").slice(0,180),new Date().toISOString(),a.id).run();
    }
  }
  return {checked,notified,notificationConfigured:!!(env.RESEND_API_KEY&&env.FSG_ALERT_FROM_EMAIL)};
}
