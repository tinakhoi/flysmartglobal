/* FLYSMARTGLOBAL official legal-source monitor.
 * Detects changes to curated government pages; a detected page change is NOT
 * automatically treated as a change in law. Human review is required to publish.
 */
const hex = bytes => [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2,"0")).join("");
async function digest(value) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
function normalizedText(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1500000);
}
const now = () => new Date().toISOString();
function validIsoDate(value) {
  if (value == null || value === "") return true;
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export async function runLegalMonitor(env) {
  if (!env.DB) throw new Error("D1 binding DB is required for legal-source monitoring.");
  const due = await env.DB.prepare(
    "SELECT id,url,last_content_hash,etag,last_modified FROM legal_sources WHERE active=1 AND (last_checked_at IS NULL OR julianday('now')-julianday(last_checked_at)>=check_interval_hours/24.0) ORDER BY country_code,jurisdiction,id LIMIT 60"
  ).all();
  const results = await Promise.allSettled(due.results.map(async source => {
    const headers = { "Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "User-Agent":"FLYSMARTGLOBAL-LegalSourceMonitor/1.0 (+https://flysmartglobal.pages.dev)" };
    if (source.etag) headers["If-None-Match"] = source.etag;
    if (source.last_modified) headers["If-Modified-Since"] = source.last_modified;
    try {
      const response = await fetch(source.url, { method:"GET", headers, redirect:"follow", signal:AbortSignal.timeout(9000) });
      const checkedAt = now();
      if (response.status === 304) {
        await env.DB.prepare("UPDATE legal_sources SET last_checked_at=?,last_http_status=304,last_error=NULL WHERE id=?").bind(checkedAt,source.id).run();
        return { id:source.id,status:304,changed:false };
      }
      if (!response.ok) {
        await env.DB.prepare("UPDATE legal_sources SET last_checked_at=?,last_http_status=?,last_error=? WHERE id=?").bind(checkedAt,response.status,"Official source returned HTTP "+response.status,source.id).run();
        return { id:source.id,status:response.status,changed:false,error:true };
      }
      const length = Number(response.headers.get("content-length") || 0);
      if (length > 1800000) {
        await env.DB.prepare("UPDATE legal_sources SET last_checked_at=?,last_http_status=?,last_error=? WHERE id=?").bind(checkedAt,response.status,"Source response exceeded the 1.8 MB monitoring limit.",source.id).run();
        return { id:source.id,status:response.status,changed:false,error:true };
      }
      const html = await response.text();
      if (html.length > 1800000) {
        await env.DB.prepare("UPDATE legal_sources SET last_checked_at=?,last_http_status=?,last_error=? WHERE id=?").bind(checkedAt,response.status,"Source response exceeded the 1.8 MB monitoring limit.",source.id).run();
        return { id:source.id,status:response.status,changed:false,error:true };
      }
      const hash = await digest(normalizedText(html));
      const changed = !!source.last_content_hash && source.last_content_hash !== hash;
      if (changed) {
        await env.DB.prepare(
          "INSERT OR IGNORE INTO legal_source_changes(id,source_id,detected_at,previous_content_hash,current_content_hash,http_status,review_status) VALUES(?,?,?,?,?,?,'needs_review')"
        ).bind(crypto.randomUUID(),source.id,checkedAt,source.last_content_hash,hash,response.status).run();
      }
      await env.DB.prepare(
        "UPDATE legal_sources SET last_checked_at=?,last_http_status=?,last_content_hash=?,etag=?,last_modified=?,last_error=NULL WHERE id=?"
      ).bind(checkedAt,response.status,hash,response.headers.get("etag"),response.headers.get("last-modified"),source.id).run();
      return { id:source.id,status:response.status,changed };
    } catch (error) {
      const checkedAt = now();
      await env.DB.prepare("UPDATE legal_sources SET last_checked_at=?,last_error=? WHERE id=?").bind(checkedAt,String(error?.message || "Fetch failed").slice(0,240),source.id).run();
      return { id:source.id,error:true };
    }
  }));
  const summary = { checked:results.length, changed:0, errors:0, at:now() };
  for (const item of results) {
    if (item.status === "fulfilled" && item.value.changed) summary.changed++;
    if (item.status === "rejected" || item.value?.error) summary.errors++;
  }
  return summary;
}

export async function publicLegalSources(env) {
  const rows = await env.DB.prepare(
    "SELECT id,country_code,jurisdiction,topic,agency,title,url,audience,last_verified_at,verification_status,check_interval_hours,last_checked_at,last_http_status,CASE WHEN last_error IS NOT NULL OR EXISTS(SELECT 1 FROM legal_source_changes c WHERE c.source_id=legal_sources.id AND c.review_status='needs_review') THEN 'attention' WHEN last_checked_at IS NULL THEN 'pending' ELSE 'checked' END AS monitor_status FROM legal_sources WHERE active=1 ORDER BY country_code,jurisdiction,agency"
  ).all();
  return { ok:true, sources:rows.results };
}

export async function publicLegalUpdates(env) {
  const rows = await env.DB.prepare(
    "SELECT id,country_code,jurisdiction,topic,title_en,title_es,title_vi,summary_en,summary_es,summary_vi,source_url,published_at,effective_at,reviewed_at FROM legal_updates WHERE review_status='published' ORDER BY COALESCE(published_at,reviewed_at,created_at) DESC LIMIT 30"
  ).all();
  return { ok:true, updates:rows.results };
}

export async function adminLegalChanges(env) {
  const rows = await env.DB.prepare(
    "SELECT c.id,c.detected_at,c.http_status,c.review_status,c.summary,s.country_code,s.jurisdiction,s.topic,s.agency,s.title AS source_title,s.url AS source_url FROM legal_source_changes c JOIN legal_sources s ON s.id=c.source_id WHERE c.review_status='needs_review' ORDER BY c.detected_at DESC LIMIT 100"
  ).all();
  return { ok:true, changes:rows.results };
}

export async function adminLegalSources(env) {
  const rows = await env.DB.prepare(
    "SELECT id,country_code,jurisdiction,topic,agency,title,url,audience,active,verification_status,last_verified_at,check_interval_hours,last_checked_at,last_http_status,last_error FROM legal_sources ORDER BY country_code,jurisdiction,agency"
  ).all();
  return { ok:true, sources:rows.results };
}

export async function reviewLegalChange(env, admin, input) {
  if (!input || typeof input.changeId !== "string" || !["publish","dismiss"].includes(input.decision)) {
    return { ok:false,error:"Invalid legal-source review request.",status:400 };
  }
  const change = await env.DB.prepare(
    "SELECT c.id,c.source_id,c.detected_at,s.country_code,s.jurisdiction,s.topic,s.url FROM legal_source_changes c JOIN legal_sources s ON s.id=c.source_id WHERE c.id=? AND c.review_status='needs_review'"
  ).bind(input.changeId).first();
  if (!change) return { ok:false,error:"Change not found or already reviewed.",status:404 };
  if (input.decision === "publish") {
    const langs = ["en","es","vi"];
    const title = input.title || {}, summary = input.summary || {};
    if (langs.some(l => typeof title[l] !== "string" || !title[l].trim() || title[l].length > 180 || typeof summary[l] !== "string" || !summary[l].trim() || summary[l].length > 900)) {
      return { ok:false,error:"Provide reviewed title and summary in English, Spanish and Vietnamese.",status:400 };
    }
    if (!validIsoDate(input.publishedAt) || !validIsoDate(input.effectiveAt)) {
      return { ok:false,error:"Publication and effective dates must use a valid YYYY-MM-DD date.",status:400 };
    }
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO legal_updates(id,source_id,country_code,jurisdiction,topic,title_en,title_es,title_vi,summary_en,summary_es,summary_vi,source_url,published_at,effective_at,review_status,reviewed_by,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'published',?,?)"
    ).bind(id,change.source_id,change.country_code,change.jurisdiction,change.topic,title.en.trim(),title.es.trim(),title.vi.trim(),summary.en.trim(),summary.es.trim(),summary.vi.trim(),change.url,input.publishedAt || null,input.effectiveAt || null,admin.id,now()).run();
  }
  await env.DB.prepare(
    "UPDATE legal_source_changes SET review_status=?,reviewed_by=?,reviewed_at=?,summary=? WHERE id=?"
  ).bind(input.decision === "publish" ? "published" : "dismissed",admin.id,now(),String(input.reviewNote || "").slice(0,900),change.id).run();
  return { ok:true };
}
