import { validateAffiliateEvent } from "./affiliate-events.js";
const CURRENCIES = new Set(["USD","EUR","RUB"]);
const PROVIDER = "Travelpayouts";
const API = "https://api.travelpayouts.com";
const isoDate = value => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
};
const toMinor = value => {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000000) return null;
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) ? minor : null;
};
async function apiRequest(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      Accept: "application/json",
      "X-Access-Token": token,
      ...(options.body ? {"Content-Type":"application/json"} : {}),
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("Travelpayouts API returned HTTP " + response.status);
  return response.json();
}
async function syncActions(env, token) {
  const fieldsData = await apiRequest("/statistics/v1/get_fields_list", token);
  const available = new Set((fieldsData.fields || []).map(field => field.name).filter(Boolean));
  const required = ["action_id","state","date","updated_at","created_at","external_click_id","sub_id","campaign_id"];
  const profitFields = [...available].filter(name => /^(?:paid|processing)_profit_(?:usd|eur|rub)$/.test(name));
  const fields = [...required.filter(name => available.has(name)), ...profitFields];
  if (!available.has("action_id") || !available.has("state") || !available.has("date") || !available.has("type") || !profitFields.length) {
    throw new Error("Travelpayouts statistics API is missing required action or profit fields");
  }
  const typeMetadata = (fieldsData.fields || []).find(field => field.name === "type");
  const actionTypes = ["action","referral"].filter(value => (typeMetadata?.available_values || []).includes(value));
  const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0,10);
  let offset = 0, total = null, actionsSynced = 0, failed = 0;
  do {
    const data = await apiRequest("/statistics/v1/execute_query", token, {
      method:"POST",
      body:JSON.stringify({
        fields,
        filters:[
          {field:"type",op:actionTypes.length > 1 ? "in" : "eq",value:actionTypes.length > 1 ? actionTypes : "action"},
          {field:"date",op:"ge",value:since}
        ],
        sort:[{field:"date",order:"asc"}],
        offset,
        limit:10000
      })
    });
    const rows = Array.isArray(data.results) ? data.results : [];
    if (total === null) total = Number(data.total_rows || rows.length);
    for (const row of rows) {
      const actionId = String(row.action_id || "").trim();
      const state = String(row.state || "").toLowerCase();
      if (!actionId) { failed++; continue; }
      let status = "pending";
      if (state === "paid") status = "paid";
      else if (state === "cancelled" || state === "canceled") status = "rejected";
      else if (state !== "processing") { failed++; continue; }
      let currency = null, amountMinor = null;
      if (status !== "rejected") {
        const prefix = status === "paid" ? "paid_profit_" : "processing_profit_";
        const profitField = profitFields.find(name => name.startsWith(prefix) && Number(row[name]) > 0);
        if (profitField) {
          currency = profitField.slice(prefix.length).toUpperCase();
          amountMinor = toMinor(row[profitField]);
        }
        if (status === "paid" && (!currency || !CURRENCIES.has(currency) || !amountMinor)) { failed++; continue; }
        if (currency && !CURRENCIES.has(currency)) { currency = null; amountMinor = null; }
      }
      const event = {
        provider:PROVIDER,
        eventId:actionId,
        eventType:"commission",
        status,
        currency,
        amountMinor,
        clickId:row.external_click_id == null ? null : String(row.external_click_id),
        subId:row.sub_id == null ? null : String(row.sub_id),
        occurredAt:isoDate(row.updated_at || row.date || row.created_at)
      };
      const validated = validateAffiliateEvent(event);
      if (!validated) { failed++; continue; }
      await env.DB.prepare(`
        INSERT INTO affiliate_events(id,provider,event_type,provider_event_id,click_id,sub_id,currency,amount_minor,status,occurred_at,raw_json)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(provider,provider_event_id) DO UPDATE SET
          event_type=excluded.event_type,click_id=excluded.click_id,sub_id=excluded.sub_id,
          currency=excluded.currency,amount_minor=excluded.amount_minor,status=excluded.status,
          occurred_at=excluded.occurred_at,received_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),raw_json=excluded.raw_json
      `).bind(
        crypto.randomUUID(),validated.provider,validated.eventType,validated.eventId,validated.clickId,
        validated.subId,validated.currency,validated.amountMinor,validated.status,validated.occurredAt,
        JSON.stringify({source:"travelpayouts_statistics_api",campaignId:row.campaign_id ?? null,state})
      ).run();
      actionsSynced++;
    }
    offset += rows.length;
    if (!rows.length || offset >= total) break;
    if (offset >= 100000) { failed++; break; }
  } while (true);
  return {actionsSynced,failed};
}
async function syncPayments(env, token) {
  const payments = await apiRequest("/finance/v2/get_user_payments", token);
  if (!Array.isArray(payments)) throw new Error("Travelpayouts payout history response is invalid");
  let payoutsSynced = 0, failed = 0;
  for (const payment of payments) {
    const paymentId = String(payment.payment_uuid || "").trim();
    const currency = String(payment.currency || "").toUpperCase();
    const amountMinor = toMinor(payment.amount);
    const paidAt = isoDate(payment.paid_at);
    if (!paymentId || !CURRENCIES.has(currency) || amountMinor === null || !paidAt) { failed++; continue; }
    await env.DB.prepare(`
      INSERT INTO affiliate_payouts(id,provider,payment_uuid,currency,amount_minor,paid_at,payment_info_id,comment,raw_json)
      VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT(provider,payment_uuid) DO UPDATE SET currency=excluded.currency,amount_minor=excluded.amount_minor,
        paid_at=excluded.paid_at,payment_info_id=excluded.payment_info_id,comment=excluded.comment,raw_json=excluded.raw_json
    `).bind(crypto.randomUUID(),PROVIDER,paymentId,currency,amountMinor,paidAt,
      payment.payment_info_id == null ? null : String(payment.payment_info_id),
      String(payment.comment || "").slice(0,500),JSON.stringify({source:"travelpayouts_finance_api"})).run();
    payoutsSynced++;
  }
  return {payoutsSynced,failed};
}
async function syncBalances(env, token) {
  const [balanceData,nextData] = await Promise.all([
    apiRequest("/finance/v2/get_user_balance",token),
    apiRequest("/finance/v2/get_user_next_payout",token)
  ]);
  const balance = balanceData.balance || {};
  const next = nextData.next_payout || {};
  let snapshotsSynced=0;
  for (const currency of CURRENCIES) {
    const key=currency.toLowerCase();
    const balanceMinor=balance[key] == null ? null : toMinor(balance[key]);
    const nextPayoutMinor=next[key] == null ? null : toMinor(next[key]);
    if (balanceMinor===null && nextPayoutMinor===null) continue;
    await env.DB.prepare(`
      INSERT INTO affiliate_finance_snapshots(currency,balance_minor,next_payout_minor,synced_at)
      VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ON CONFLICT(currency) DO UPDATE SET balance_minor=excluded.balance_minor,
        next_payout_minor=excluded.next_payout_minor,synced_at=excluded.synced_at
    `).bind(currency,balanceMinor,nextPayoutMinor).run();
    snapshotsSynced++;
  }
  return {snapshotsSynced};
}
export async function syncTravelpayoutsFinance(env) {
  if (!env.DB) return {skipped:"database_not_configured"};
  if (!env.TRAVELPAYOUTS_API_TOKEN) return {skipped:"travelpayouts_token_not_configured"};
  const result={actionsSynced:0,payoutsSynced:0,snapshotsSynced:0,failed:0};
  for (const task of [syncActions,syncPayments,syncBalances]) {
    try {
      const value=await task(env,env.TRAVELPAYOUTS_API_TOKEN);
      for (const [key,count] of Object.entries(value)) result[key]=(result[key]||0)+count;
    } catch (error) {
      result.failed++;
      console.error("Travelpayouts finance sync failed:",error?.message||String(error));
    }
  }
  return result;
}
