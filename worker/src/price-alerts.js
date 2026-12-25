const CURRENCIES = new Set(["USD","MXN","EUR","VND"]);
const MARKETS = new Set(["US","MX","ES","VN"]);
const moneyMinor = (amount, currency) => Math.round(Number(amount) * (currency === "VND" ? 1 : 100));
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function unsubscribeToken(env, alertId) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SESSION_SECRET), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("flight-alert-unsubscribe:"+alertId))))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return alertId+"."+signature;
}

async function sendAlertEmail(env, alert, fare) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM) return { sent:false, reason:"email_not_configured" };
  const price = new Intl.NumberFormat(alert.market === "VN" ? "vi-VN" : alert.market === "MX" ? "es-MX" : alert.market === "ES" ? "es-ES" : "en-US", {style:"currency",currency:alert.currency}).format(Number(fare.value));
  const target = new Intl.NumberFormat("en", {style:"currency",currency:alert.currency}).format(alert.target_price_minor / (alert.currency === "VND" ? 1 : 100));
  const subject = `Flight price alert: ${alert.origin} → ${alert.destination}`;
  const token = await unsubscribeToken(env, alert.id);
  const unsubscribeUrl = (env.API_ORIGIN || "https://flysmartglobal-api.tinakhoi0303.workers.dev") + "/api/flight-price-alerts/unsubscribe?token=" + encodeURIComponent(token);
  const html = `<p>A cached fare matching your alert was found.</p><p><strong>${safe(alert.origin)} → ${safe(alert.destination)}</strong></p><p>Observed fare: <strong>${safe(price)}</strong><br>Target: ${safe(target)}<br>Departure: ${safe(fare.depart_date)}</p><p>This is cached partner data, not a live quote or guaranteed available fare. Confirm the final price with the airline or booking provider.</p><p>This one-time alert is now complete. You can manage alerts in your FLYSMARTGLOBAL account. To unsubscribe, <a href="${safe(unsubscribeUrl)}">cancel this alert</a>.</p>`;
  const response = await fetch("https://api.resend.com/emails", {
    method:"POST",
    headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"fsg-flight-alert-"+alert.id+"-"+fare.depart_date+"-"+moneyMinor(fare.value,alert.currency)},
    body:JSON.stringify({from:env.RESEND_FROM,to:[alert.email],subject,html}),
    signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) return {sent:false,reason:"email_delivery_failed",status:response.status};
  return {sent:true};
}

export async function runFlightPriceAlerts(env) {
  if (!env.DB || !env.TRAVELPAYOUTS_API_TOKEN) return {checked:0,notified:0,skipped:"fare_source_not_configured"};
  const due = await env.DB.prepare(`
    SELECT a.*,u.email FROM flight_price_alerts a
    JOIN users u ON u.id=a.user_id
    WHERE a.status='active' AND a.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
      AND (a.last_checked_at IS NULL OR a.last_checked_at<datetime('now','-5 hours'))
    ORDER BY COALESCE(a.last_checked_at,'1970-01-01') ASC LIMIT 20
  `).all();
  let checked=0,notified=0,failed=0;
  for (const alert of due.results || []) {
    const endpoint = new URL("https://api.travelpayouts.com/v2/prices/month-matrix");
    endpoint.search = new URLSearchParams({origin:alert.origin,destination:alert.destination,month:alert.travel_month+"-01",currency:alert.currency,market:alert.market,show_to_affiliates:"true",token:env.TRAVELPAYOUTS_API_TOKEN}).toString();
    try {
      const response = await fetch(endpoint.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
      if (!response.ok) { failed++; continue; }
      const data = await response.json();
      const fares = Array.isArray(data?.prices) ? data.prices.filter(p => p && p.show_to_affiliates===true && p.actual===true && p.origin===alert.origin && p.destination===alert.destination && Number.isFinite(Number(p.value)) && p.depart_date) : [];
      fares.sort((a,b)=>Number(a.value)-Number(b.value));
      const match = fares.find(p => moneyMinor(p.value,alert.currency) <= alert.target_price_minor);
      const best = fares[0];
      await env.DB.prepare("UPDATE flight_price_alerts SET last_checked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),last_price_minor=?,last_price_date=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='active'")
        .bind(best?moneyMinor(best.value,alert.currency):null,best?.depart_date||null,alert.id).run();
      checked++;
      if (match) {
        const delivery = await sendAlertEmail(env,alert,match);
        if (delivery.sent) {
          await env.DB.prepare("UPDATE flight_price_alerts SET status='triggered',last_notified_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='active'").bind(alert.id).run();
          notified++;
        } else failed++;
      }
    } catch { failed++; }
  }
  await env.DB.prepare("UPDATE flight_price_alerts SET status='expired',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE status='active' AND expires_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')").run();
  return {checked,notified,failed};
}

export { unsubscribeToken };\n\nexport function validateAlertInput(input) {
  if (!input || typeof input !== "object") return null;
  const origin=String(input.origin||"").toUpperCase(),destination=String(input.destination||"").toUpperCase();
  const month=String(input.month||""),currency=String(input.currency||"").toUpperCase(),market=String(input.market||"").toUpperCase();
  const target=Number(input.targetPrice);
  const [year,monthNumber]=month.split("-").map(Number);
  const monthDate=new Date(Date.UTC(year,monthNumber-1,1));
  const now=new Date();
  const currentMonth=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1);
  const maxMonth=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+12,1);
  if (!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||origin===destination||monthDate.getTime()<currentMonth||monthDate.getTime()>maxMonth||
      !/^\\d{4}-(0[1-9]|1[0-2])$/.test(month)||!CURRENCIES.has(currency)||!MARKETS.has(market)||
      !Number.isFinite(target)||target<=0||target>100000000||input.consent!==true) return null;
  return {origin,destination,month,currency,market,targetPriceMinor:moneyMinor(target,currency)};
}
