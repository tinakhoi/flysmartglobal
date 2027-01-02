const json = (data) => data || {};
const validHttps = (value) => {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
};
export async function getTravelSafeRegistry(env) {
  const [sources, licenses, summary] = await Promise.all([
    env.DB.prepare("SELECT s.*, l.license_key, l.license_name, l.version AS license_version, l.review_status AS license_review_status FROM travel_safe_sources s LEFT JOIN travel_safe_licenses l ON l.id=s.license_id ORDER BY s.source_status,s.name").all(),
    env.DB.prepare("SELECT id,license_key,license_name,version,terms_url,rights_json,review_status,reviewed_by,reviewed_at,review_note,updated_at FROM travel_safe_licenses ORDER BY review_status,license_name").all(),
    env.DB.prepare("SELECT (SELECT COUNT(*) FROM travel_safe_sources) AS sources_total,(SELECT COUNT(*) FROM travel_safe_sources WHERE source_status='approved') AS sources_approved,(SELECT COUNT(*) FROM travel_safe_licenses) AS licenses_total,(SELECT COUNT(*) FROM travel_safe_licenses WHERE review_status='approved') AS licenses_approved").first()
  ]);
  return {ok:true,sources:sources.results||[],licenses:licenses.results||[],summary:summary||{}};
}
export async function reviewTravelSafeRegistry(env, actor, input) {
  const b = input && typeof input === "object" ? input : {};
  const kind = b.kind;
  const id = typeof b.id === "string" ? b.id.trim() : "";
  const decision = b.decision;
  const note = typeof b.note === "string" ? b.note.trim().slice(0,2000) : "";
  const evidenceUrl = typeof b.evidenceUrl === "string" ? b.evidenceUrl.trim() : "";
  if (!["source","license"].includes(kind) || !id || id.length > 128 || !["approve","reject","needs_review","suspend"].includes(decision)) return {ok:false,status:400,error:"Invalid registry review request."};
  if (decision === "approve" && (!validHttps(evidenceUrl) || note.length < 20)) return {ok:false,status:400,error:"Approval requires an HTTPS evidence URL and a review note of at least 20 characters."};
  if (decision === "suspend" && kind !== "source") return {ok:false,status:400,error:"Only sources can be suspended."};
  if (decision === "suspend" && actor.role !== "super_admin") return {ok:false,status:403,error:"Super Admin access required to suspend a source."};
  if (decision === "approve" && actor.role !== "super_admin") return {ok:false,status:403,error:"Super Admin approval is required for source and licence publication."};
  const table = kind === "source" ? "travel_safe_sources" : "travel_safe_licenses";
  const keyColumn = "id";
  const record = await env.DB.prepare("SELECT * FROM "+table+" WHERE "+keyColumn+"=?").bind(id).first();
  if (!record) return {ok:false,status:404,error:"Registry record not found."};
  if (kind === "license" && decision === "approve") {
    if (!record.version || String(record.version).toLowerCase() === "unspecified") return {ok:false,status:409,error:"Licence approval blocked: the exact licence version must be identified."};
    let rights = {};
    try { rights = JSON.parse(record.rights_json || "{}"); } catch {}
    const required = ["commercial_use","storage_allowed","modification_allowed","redistribution_allowed","attribution_implemented"];
    if (required.some((key) => rights[key] !== true)) return {ok:false,status:409,error:"Licence approval blocked: commercial use, storage, modification, redistribution and attribution implementation must each be explicitly confirmed."};
    if (rights.share_alike_required === true && rights.share_alike_implemented !== true) return {ok:false,status:409,error:"Licence approval blocked: the required share-alike compliance process has not been implemented."};
    if (typeof rights.attribution_required !== "boolean" || typeof rights.share_alike_required !== "boolean") return {ok:false,status:409,error:"Licence approval blocked: attribution and share-alike obligations must be explicitly assessed."};
  }
  if (kind === "source" && decision === "approve") {
    if (!record.license_id) return {ok:false,status:409,error:"Source approval blocked: attach an approved licence record first."};
    const license = await env.DB.prepare("SELECT review_status FROM travel_safe_licenses WHERE id=?").bind(record.license_id).first();
    if (!license || license.review_status !== "approved") return {ok:false,status:409,error:"Source approval blocked: its linked licence has not been approved."};
  }
  const now = new Date().toISOString();
  const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : decision === "suspend" ? "suspended" : "needs_review";
  // The state transition and its audit record must commit atomically. A separate
  // UPDATE followed by INSERT could publish a source/licence without provenance.
  let update;
  if (kind === "source") {
    update = env.DB.prepare(
      "UPDATE travel_safe_sources SET source_status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE id=? AND license_id=? AND (?<>'approved' OR EXISTS (SELECT 1 FROM travel_safe_licenses WHERE id=? AND review_status='approved'))"
    ).bind(status,actor.id,now,note,now,id,record.license_id || null,status,record.license_id || null);
  } else {
    // Optimistic guards prevent approving a licence whose terms/rights changed
    // after the reviewer inspected the record above.
    update = env.DB.prepare(
      "UPDATE travel_safe_licenses SET review_status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE id=? AND version IS ? AND rights_json IS ?"
    ).bind(status,actor.id,now,note,now,id,record.version ?? null,record.rights_json ?? "{}");
  }
  const audit = env.DB.prepare(
    "INSERT INTO travel_safe_registry_audit(id,actor_user_id,entity_type,entity_id,action,evidence_url,note,created_at) SELECT ?,?,?,?,?,?,?,? WHERE changes()=1"
  ).bind(crypto.randomUUID(),actor.id,kind,id,decision,evidenceUrl||null,note,now);
  let results;
  try {
    results = await env.DB.batch([update,audit]);
  } catch {
    // D1 batch is transactional: failure rolls back both the state change and audit.
    return {ok:false,status:503,error:"Travel Safe review could not be committed atomically. No publication change was accepted."};
  }
  const changed = Number(results?.[0]?.meta?.changes || 0);
  const audited = Number(results?.[1]?.meta?.changes || 0);
  if (changed !== 1 || audited !== 1) {
    return {ok:false,status:409,error:"Travel Safe record changed during review. Refresh the registry and review it again."};
  }
  return {ok:true,kind,id,decision,status};
}
export function travelSafeEvidenceUrlIsValid(value) { return validHttps(value); }
