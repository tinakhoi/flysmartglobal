// Shared Resend sender with a fail-closed application quota.
// The 70/day cap leaves headroom below the provider's documented 100/day Free limit.
const DAILY_SEND_LIMIT = 70;
export async function sendFreeEmail(env, message) {
  if (!env.DB || !env.RESEND_API_KEY || !message?.from || !message?.to) return "not_configured";
  const day = new Date().toISOString().slice(0, 10);
  try {
    const quota = await env.DB.prepare(
      "INSERT INTO email_send_usage(send_date,send_count) VALUES(?,1) ON CONFLICT(send_date) DO UPDATE SET send_count=send_count+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE send_count < ? RETURNING send_count"
    ).bind(day, DAILY_SEND_LIMIT).first();
    if (!quota) return "quota_reached";
  } catch {
    // Never bypass the quota guard if the migration/table is unavailable.
    return "quota_unavailable";
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: message.from,
        to: Array.isArray(message.to) ? message.to : [message.to],
        subject: String(message.subject || "").slice(0, 180),
        ...(message.text ? { text: String(message.text).slice(0, 20000) } : {}),
        ...(message.html ? { html: String(message.html).slice(0, 30000) } : {})
      }),
      signal: AbortSignal.timeout(10000)
    });
    return response.ok ? "accepted" : "failed";
  } catch {
    return "failed";
  }
}
