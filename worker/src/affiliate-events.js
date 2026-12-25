const PROVIDERS = new Set(["Travelpayouts","Aviasales","Airalo","Airalo eSIM","KKday","Klook","Tiqets","Localrent","Kiwitaxi","Agoda","Booking.com","Hotels.com","Trip.com","VisitorsCoverage","SafetyWing","InsureMyTrip"]);
const STATUSES = new Set(["pending","approved","confirmed","paid","reversed","rejected"]);
const CURRENCIES = new Set(["USD","MXN","EUR","VND","GBP","CAD","RUB"]);
const EVENT_TYPES = new Set(["click","lead","signup","booking","conversion","commission","adjustment","refund","reversal","chargeback","status_update"]);
const REVERSAL_TYPES = new Set(["refund","reversal","chargeback"]);
const COMMISSION_TYPES = new Set(["conversion","commission"]);
const validDate = value => {
  if (typeof value !== "string" || value.length > 40) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
};
export function validateAffiliateEvent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const provider = String(input.provider || "").trim();
  const eventId = String(input.eventId || "").trim();
  const eventType = String(input.eventType || "").trim().toLowerCase();
  const status = String(input.status || "pending").trim().toLowerCase();
  const currency = String(input.currency || "").trim().toUpperCase();
  const amountMinor = input.amountMinor == null ? null : Number(input.amountMinor);
  const clickId = input.clickId == null || input.clickId === "" ? null : String(input.clickId);
  const subId = input.subId == null || input.subId === "" ? null : String(input.subId);
  const occurredAt = input.occurredAt == null || input.occurredAt === "" ? null : input.occurredAt;
  if (!PROVIDERS.has(provider) || !eventId || eventId.length > 180 ||
      !EVENT_TYPES.has(eventType) || !STATUSES.has(status) ||
      (clickId !== null && clickId.length > 180) || (subId !== null && subId.length > 180)) return null;
  if (amountMinor !== null && (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || amountMinor > 1000000000000)) return null;
  if (amountMinor !== null && !CURRENCIES.has(currency)) return null;
  if (["approved","confirmed","paid","reversed"].includes(status) && (amountMinor === null || amountMinor <= 0 || !CURRENCIES.has(currency))) return null;
  if (REVERSAL_TYPES.has(eventType) && ["approved","confirmed","paid"].includes(status)) return null;
  if (status === "reversed" && !REVERSAL_TYPES.has(eventType)) return null;
  if (COMMISSION_TYPES.has(eventType) && ["approved","confirmed","paid"].includes(status) && amountMinor === null) return null;
  if (occurredAt !== null && !validDate(occurredAt)) return null;
  return {provider,eventId,eventType,status,currency:currency || null,amountMinor,clickId,subId,occurredAt};
}
