const API_BASE = "https://api.flightbyte.dev/v1";
const WEBHOOK_URL = "https://flysmartglobal-api.tinakhoi0303.workers.dev/hooks/flights";

const isoDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
const id = () => crypto.randomUUID();
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (message, status = 400) => json({ ok: false, error: message }, status);

export async function createFlightWatch(env, user, tripId, input) {
  if (!env.FLIGHTBYTE_API_KEY) return fail("Flight status provider is not configured.", 503);
  if (!env.FLIGHTBYTE_WEBHOOK_SECRET) return fail("Flight change alerts are not activated yet. Please try again later.", 503);
  if (!input || typeof input !== "object") return fail("Enter the airline, flight number and departure date.");
  const carrier = String(input.carrier || "").trim().toUpperCase();
  const flightNumber = String(input.flightNumber || "").trim().toUpperCase();
  const date = String(input.date || "");
  const origin = input.origin == null ? "" : String(input.origin).trim().toUpperCase();
  const destination = input.destination == null ? "" : String(input.destination).trim().toUpperCase();
  if (!/^[A-Z0-9]{2,3}$/.test(carrier) || !/^[A-Z0-9]{1,6}$/.test(flightNumber) || !isoDate(date)) return fail("Enter a valid airline code, flight number and date.");
  if ((origin && !/^[A-Z]{3}$/.test(origin)) || (destination && !/^[A-Z]{3}$/.test(destination))) return fail("Airport codes must be three-letter IATA codes.");
  const departure = Date.parse(date + "T00:00:00Z");
  const today = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  const daysAhead = Math.floor((departure - today) / 86400000);
  if (daysAhead < 0 || daysAhead > 7) return fail("The current FlightByte free plan supports watches up to 7 days before departure. Choose a date within the supported window.", 422);
  const trip = await env.DB.prepare("SELECT id FROM trips WHERE id=? AND user_id=?").bind(tripId, user.id).first();
  if (!trip) return fail("Trip not found.", 404);
  const existing = await env.DB.prepare("SELECT id,subscription_id,status,carrier,flight_number,flight_date,flight_key FROM flightbyte_trip_watches WHERE user_id=? AND trip_id=? AND carrier=? AND flight_number=? AND flight_date=? AND status NOT IN ('cancelled','failed') LIMIT 1")
    .bind(user.id, tripId, carrier, flightNumber, date).first();
  if (existing) return json({ ok: true, watch: existing, existing: true });
  const watchId = id();
  const idempotencyKey = "fsg-watch-" + watchId;
  let created;
  try {
    created = await env.DB.prepare("INSERT INTO flightbyte_trip_watches(id,user_id,trip_id,carrier,flight_number,flight_date,origin,destination,status,idempotency_key,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,'creating',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE (SELECT COUNT(*) FROM flightbyte_trip_watches WHERE created_at>=date('now','start of month'))<3")
      .bind(watchId, user.id, tripId, carrier, flightNumber, date, origin, destination, idempotencyKey).run();
  } catch (error) {
    const reason = String(error?.message || error);
    if (/daily row read limit|exceeded.*row read|D1.*(?:quota|limit)/i.test(reason)) {
      return fail("FlightByte monthly watch allowance could not be checked because the D1 daily quota is exhausted. No provider subscription was created.", 503);
    }
    throw error;
  }
  if (Number(created?.meta?.changes || 0) !== 1) {
    return fail("FlightByte free plan allows up to 3 watched flights per calendar month. The monthly limit is reached; no new provider subscription was created.", 429);
  }
  let response, result;
  try {
    response = await fetch(API_BASE + "/subscriptions", {
      method: "POST",
      headers: { "x-api-key": env.FLIGHTBYTE_API_KEY, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify({
        carrier, flightNumber, date,
        ...(origin ? { origin } : {}),
        ...(destination ? { destination } : {}),
        webhookUrl: WEBHOOK_URL,
        secret: env.FLIGHTBYTE_WEBHOOK_SECRET,
        metadata: { watchId }
      }),
      signal: AbortSignal.timeout(12000)
    });
    result = await response.json().catch(() => null);
  } catch {
    await env.DB.prepare("UPDATE flightbyte_trip_watches SET status='failed',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(watchId).run();
    return fail("FlightByte could not be reached. Please retry.", 502);
  }
  if (!response.ok || !result?.id) {
    await env.DB.prepare("UPDATE flightbyte_trip_watches SET status='failed',provider_error=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(String(result?.error?.message || result?.message || "Provider subscription failed").slice(0, 300), watchId).run();
    const status = response.status === 429 ? 429 : response.status >= 500 ? 502 : 422;
    return fail(String(result?.error?.message || result?.message || "FlightByte could not create this flight watch.").slice(0, 240), status);
  }
  await env.DB.prepare("UPDATE flightbyte_trip_watches SET subscription_id=?,flight_key=?,status=CASE WHEN status='creating' THEN ? ELSE status END,provider_status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(result.id, result.flightKey || null, result.status || "active", result.status || "active", watchId).run();
  const watch = await env.DB.prepare("SELECT id,trip_id,carrier,flight_number,flight_date,origin,destination,subscription_id,flight_key,status,created_at FROM flightbyte_trip_watches WHERE id=?").bind(watchId).first();
  return json({ ok: true, watch, provider: "FlightByte", message: "Flight watch created. Changes will appear in your trip notifications." }, 201);
}

export async function listFlightWatches(env, user, tripId) {
  const trip = await env.DB.prepare("SELECT id FROM trips WHERE id=? AND user_id=?").bind(tripId, user.id).first();
  if (!trip) return fail("Trip not found.", 404);
  const rows = await env.DB.prepare("SELECT id,trip_id,carrier,flight_number,flight_date,origin,destination,subscription_id,flight_key,status,provider_status,last_snapshot_json,last_event_at,created_at,updated_at FROM flightbyte_trip_watches WHERE trip_id=? AND user_id=? ORDER BY created_at DESC")
    .bind(tripId, user.id).all();
  return json({ ok: true, watches: rows.results });
}

export async function cancelFlightWatch(env, user, watchId) {
  const watch = await env.DB.prepare("SELECT id,subscription_id FROM flightbyte_trip_watches WHERE id=? AND user_id=?").bind(watchId, user.id).first();
  if (!watch) return fail("Flight watch not found.", 404);
  if (watch.subscription_id && env.FLIGHTBYTE_API_KEY) {
    try {
      const response = await fetch(API_BASE + "/subscriptions/" + encodeURIComponent(watch.subscription_id), {
        method: "DELETE", headers: { "x-api-key": env.FLIGHTBYTE_API_KEY }, signal: AbortSignal.timeout(10000)
      });
      if (!response.ok && response.status !== 404) return fail("FlightByte could not cancel the watch. Please retry.", 502);
    } catch { return fail("FlightByte could not be reached to cancel the watch.", 502); }
  }
  await env.DB.prepare("UPDATE flightbyte_trip_watches SET status='cancelled',provider_status='cancelled',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND user_id=?").bind(watchId, user.id).run();
  return json({ ok: true, cancelled: true });
}

export async function listFlightNotifications(env, user) {
  const rows = await env.DB.prepare("SELECT id,trip_id,watch_id,event_id,title,message,payload_json,created_at,read_at FROM flightbyte_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
  return json({ ok: true, notifications: rows.results.map(row => ({ ...row, payload: (() => { try { return JSON.parse(row.payload_json || "{}"); } catch { return {}; } })() })) });
}

export async function markFlightNotificationRead(env, user, notificationId) {
  const result = await env.DB.prepare("UPDATE flightbyte_notifications SET read_at=COALESCE(read_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE id=? AND user_id=?").bind(notificationId, user.id).run();
  if (!Number(result?.meta?.changes || 0)) return fail("Notification not found.", 404);
  return json({ ok: true, read: true });
}

export async function processFlightByteEvent(env, event, subscriptionId) {
  const watchId = typeof event?.metadata?.watchId === "string" ? event.metadata.watchId : "";
  let watch = watchId
    ? await env.DB.prepare("SELECT id,user_id,trip_id,carrier,flight_number,flight_date,status,last_event_at FROM flightbyte_trip_watches WHERE id=?").bind(watchId).first()
    : null;
  if (!watch && subscriptionId) watch = await env.DB.prepare("SELECT id,user_id,trip_id,carrier,flight_number,flight_date,status,last_event_at FROM flightbyte_trip_watches WHERE subscription_id=?").bind(subscriptionId).first();
  if (!watch) return { matched: false };
  const type = String(event?.type || "");
  const statusMap = {
    "subscription.activated": "active",
    "subscription.suspended": "suspended",
    "subscription.completed": "completed"
  };
  const nextStatus = statusMap[type] || (type === "subscription.created" ? String(event.status || event.subscription?.status || watch.status) : watch.status);
  const flight = event?.flight && typeof event.flight === "object" ? event.flight : null;
  const eventTime = flight?.fetchedAt || event.createdAt || new Date().toISOString();
  const incomingTime = Date.parse(eventTime), previousTime = Date.parse(watch.last_event_at || "");
  if (Number.isFinite(incomingTime) && Number.isFinite(previousTime) && incomingTime < previousTime) return { matched: true, notified: false, stale: true };
  await env.DB.prepare("UPDATE flightbyte_trip_watches SET status=?,provider_status=?,last_snapshot_json=COALESCE(?,last_snapshot_json),last_event_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(nextStatus, nextStatus, flight ? JSON.stringify(flight).slice(0, 50000) : null, eventTime, watch.id).run();
  if (!["flight.updated", "subscription.activated", "subscription.suspended", "subscription.completed"].includes(type)) return { matched: true, notified: false };
  const changes = Array.isArray(event.changes) ? event.changes : [];
  const flightLabel = watch.carrier + watch.flight_number;
  const title = type === "flight.updated" ? "Flight update: " + flightLabel
    : type === "subscription.activated" ? "Flight tracking started: " + flightLabel
    : type === "subscription.suspended" ? "Flight tracking paused: " + flightLabel
    : "Flight tracking completed: " + flightLabel;
  const details = changes.map(change => typeof change?.message === "string" ? change.message : String(change?.type || "Flight detail changed")).filter(Boolean).slice(0, 8);
  const message = details.join(" · ") || (type === "subscription.activated" ? "Flight details are now available for tracking."
    : type === "subscription.suspended" ? "The provider paused tracking. Check the flight details."
    : type === "subscription.completed" ? "The tracking period has ended."
    : "The provider reported a flight change.");
  const notificationId = id();
  await env.DB.prepare("INSERT INTO flightbyte_notifications(id,user_id,trip_id,watch_id,event_id,title,message,payload_json,created_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING")
    .bind(notificationId, watch.user_id, watch.trip_id, watch.id, String(event.id || ""), title, message, JSON.stringify({ type, flightKey: event.flightKey || null, changes, flight }).slice(0, 60000), event.createdAt || new Date().toISOString()).run();
  return { matched: true, notified: true };
}
