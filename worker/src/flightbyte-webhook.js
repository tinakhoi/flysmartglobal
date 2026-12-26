import { processFlightByteEvent } from "./flightbyte-trip-watches.js";
const MAX_SKEW_SECONDS = 300;
const MAX_BODY_BYTES = 1024 * 1024;

function hexToBytes(hex) {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  return Uint8Array.from(hex.match(/.{2}/g), (byte) => parseInt(byte, 16));
}

function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyFlightByteSignature(secret, signatureHeader, rawBody, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof secret !== "string" || !secret.trim() || typeof signatureHeader !== "string") return false;
  const fields = Object.fromEntries(signatureHeader.split(",").map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? ["", ""] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
  const timestamp = Number(fields.t);
  const supplied = hexToBytes(fields.v1);
  if (!Number.isSafeInteger(timestamp) || !supplied || Math.abs(nowSeconds - timestamp) > MAX_SKEW_SECONDS) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  // Sign the timestamp prefix followed by the exact request bytes; never re-serialize JSON.
  const prefix = new TextEncoder().encode(String(timestamp) + ".");
  const message = new Uint8Array(prefix.length + rawBody.length);
  message.set(prefix, 0);
  message.set(rawBody, prefix.length);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return constantTimeEqual(expected, supplied);
}

export async function receiveFlightByteWebhook(request, env, executionCtx) {
  if (!env.DB || !env.FLIGHTBYTE_WEBHOOK_SECRET) return new Response("Webhook receiver is not configured.", { status: 503 });
  if (request.method !== "POST") return new Response("Method not allowed.", { status: 405, headers: { Allow: "POST" } });
  const raw = new Uint8Array(await request.arrayBuffer());
  if (!raw.length || raw.length > MAX_BODY_BYTES) return new Response("Invalid webhook body size.", { status: 413 });
  const signature = request.headers.get("x-flightbyte-signature") || "";
  const timestampHeader = request.headers.get("x-flightbyte-timestamp");
  const signatureTimestamp = /^t=(\d+),/.exec(signature)?.[1];
  if (!timestampHeader || !/^\d+$/.test(timestampHeader) || !signatureTimestamp || timestampHeader !== signatureTimestamp) return new Response("Webhook timestamp mismatch.", { status: 401 });
  if (!await verifyFlightByteSignature(env.FLIGHTBYTE_WEBHOOK_SECRET, signature, raw)) return new Response("Invalid webhook signature.", { status: 401 });
  let event;
  try { event = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("Invalid JSON.", { status: 400 }); }
  if (!event || typeof event !== "object" || Array.isArray(event)) return new Response("Invalid event.", { status: 400 });
  const eventId = request.headers.get("x-flightbyte-event-id") || event.id;
  const eventType = request.headers.get("x-flightbyte-event-type") || event.type;
  const subscriptionId = request.headers.get("x-flightbyte-subscription-id") || event.subscriptionId;
  if (typeof eventId !== "string" || !eventId || typeof eventType !== "string" || !eventType || typeof subscriptionId !== "string" || !subscriptionId) return new Response("Missing event identity headers.", { status: 400 });
  if (event.id && event.id !== eventId) return new Response("Event identity mismatch.", { status: 400 });
  if (event.type && event.type !== eventType) return new Response("Event type mismatch.", { status: 400 });
  if (event.subscriptionId && event.subscriptionId !== subscriptionId) return new Response("Subscription identity mismatch.", { status: 400 });
  try {
    event.id = eventId;
    event.type = eventType;
    event.subscriptionId = subscriptionId;
    await env.DB.prepare("INSERT INTO flightbyte_webhook_events(event_id,event_type,subscription_id,flight_key,metadata_json,payload_json,received_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING")
      .bind(eventId, eventType, subscriptionId, typeof event.flightKey === "string" ? event.flightKey : null, JSON.stringify(event.metadata ?? null), JSON.stringify(event), new Date().toISOString()).run();
    const process = async () => {
      await processFlightByteEvent(env, event, subscriptionId);
      await env.DB.prepare("UPDATE flightbyte_webhook_events SET processed_at=COALESCE(processed_at,?) WHERE event_id=?")
        .bind(new Date().toISOString(), eventId).run();
    };
    if (executionCtx && typeof executionCtx.waitUntil === "function") {
      executionCtx.waitUntil(process());
      return new Response(null, { status: 204 });
    }
    await process();
    return new Response(null, { status: 204 });
  } catch {
    return new Response("Webhook event could not be stored.", { status: 503 });
  }
}


/** Retry durable webhook deliveries that were stored but not fully processed. */
export async function retryPendingFlightByteEvents(env, limit = 50) {
  const rows = await env.DB.prepare("SELECT event_id,subscription_id,payload_json FROM flightbyte_webhook_events WHERE processed_at IS NULL ORDER BY received_at LIMIT ?")
    .bind(Math.max(1, Math.min(100, Number(limit) || 50))).all();
  let processed = 0;
  for (const row of rows.results || []) {
    try {
      const event = JSON.parse(row.payload_json || "{}");
      if (!event || typeof event !== "object" || Array.isArray(event)) continue;
      await processFlightByteEvent(env, event, row.subscription_id);
      await env.DB.prepare("UPDATE flightbyte_webhook_events SET processed_at=COALESCE(processed_at,?) WHERE event_id=?")
        .bind(new Date().toISOString(), row.event_id).run();
      processed++;
    } catch {
      // Leave processed_at NULL so the next scheduled pass can retry this event.
    }
  }
  return { scanned: (rows.results || []).length, processed };
}
