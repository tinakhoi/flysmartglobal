/* Fail-closed linkage between legal rules/procedures and a human-verified official source. */
const ALLOWED_TOPICS = new Set(["visa","immigration","border_entry","consular_directory","fees","processing_times"]);

export async function findVerifiedLegalSource(env, sourceUrl, countryCode, allowedTopics = ["visa","immigration","border_entry","consular_directory","fees","processing_times"]) {
  let normalized;
  try {
    const parsed = new URL(String(sourceUrl || ""));
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || (parsed.port && parsed.port !== "443")) return null;
    parsed.hash = "";
    normalized = parsed.toString();
  } catch {
    return null;
  }
  const country = String(countryCode || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return null;
  const topics = [...new Set((Array.isArray(allowedTopics) ? allowedTopics : []).filter(topic => ALLOWED_TOPICS.has(topic)))];
  if (!topics.length) return null;
  const placeholders = topics.map(() => "?").join(",");
  return env.DB.prepare(
    "SELECT id,country_code,topic,verification_evidence_url,verification_checked_at FROM legal_sources WHERE url=? AND country_code=? AND active=1 AND verification_status='verified' AND verification_evidence_url IS NOT NULL AND trim(verification_evidence_url)<>'' AND verification_evidence_note IS NOT NULL AND length(trim(verification_evidence_note))>=20 AND verification_checked_at IS NOT NULL AND verification_checked_by IS NOT NULL AND trim(verification_checked_by)<>'' AND topic IN (" + placeholders + ") LIMIT 1"
  ).bind(normalized, country, ...topics).first();
}

export async function hasVerifiedLegalSource(env, sourceUrl, countryCode, allowedTopics) {
  return !!(await findVerifiedLegalSource(env, sourceUrl, countryCode, allowedTopics));
}
