const CATEGORIES = new Set(["flights","hotels","cars","transfers","tours","esim","insurance","money","atm","remittance","crypto","financial","other"]);
const STATUSES = new Set(["pending","verified","paused"]);

export function validateAffiliateDestination(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    if (url.hostname === "localhost" || url.hostname.endsWith(".localhost") || url.hostname.endsWith(".local")) return null;
    return url.toString();
  } catch { return null; }
}

export function validateAffiliateLink(input) {
  if (!input || typeof input !== "object") return { ok: false, error: "Invalid partner link." };
  const slug = String(input.slug || "").trim().toLowerCase();
  const provider = String(input.provider || "").trim();
  const category = String(input.category || "").trim();
  const destinationUrl = validateAffiliateDestination(input.destinationUrl);
  if (!/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/.test(slug)) return { ok: false, error: "Use a 3–60 character lowercase slug." };
  if (!provider || provider.length > 80) return { ok: false, error: "Enter a valid provider name." };
  if (!CATEGORIES.has(category)) return { ok: false, error: "Unsupported partner category." };
  if (!destinationUrl) return { ok: false, error: "Partner tracking URL must be a valid HTTPS URL without embedded credentials." };
  return { ok: true, value: { slug, provider, category, destinationUrl } };
}

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const fail = (message, status = 400, headers = {}) => json({ ok: false, error: message }, status, headers);

export async function handleAffiliateRedirect(request, env, path, headers = {}) {
  const match = path.match(/^\/go\/([a-z0-9-]{3,60})$/);
  if (!match || request.method !== "GET") return null;
  const slug = match[1];
  let link;
  try {
    link = await env.DB.prepare("SELECT id,provider,category,destination_url,status FROM affiliate_links WHERE slug=? LIMIT 1").bind(slug).first();
  } catch { return fail("Affiliate links are not configured yet.", 503, headers); }
  if (!link || link.status !== "verified") return fail("This partner link is not currently available.", 404, headers);
  const destination = validateAffiliateDestination(link.destination_url);
  if (!destination || !CATEGORIES.has(link.category)) return fail("This partner link is temporarily unavailable.", 503, headers);
  const clickId = crypto.randomUUID();
  let sourcePath = "/";
  try {
    const ref = request.headers.get("Referer");
    if (ref) {
      const parsed = new URL(ref);
      sourcePath = parsed.pathname.slice(0, 180) || "/";
    }
  } catch {}
  const language = sourcePath === "/vi" || sourcePath.startsWith("/vi/") ? "vi" : sourcePath === "/es" || sourcePath.startsWith("/es/") ? "es" : "en";
  try {
    await env.DB.prepare("INSERT INTO affiliate_clicks(click_id,provider,category,language,source_path,link_slug) VALUES(?,?,?,?,?,?)")
      .bind(clickId, link.provider, link.category, language, sourcePath, slug).run();
  } catch {
    // Attribution must never prevent a traveler from reaching the verified partner.
  }
  return new Response(null, { status: 302, headers: {
    Location: destination,
    "Cache-Control": "no-store",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Robots-Tag": "noindex, nofollow"
  }});
}

export async function handleAffiliateAdmin(request, env, path, method, headers, user, audit) {
  if (path !== "/api/admin/affiliate-links" && !/^\/api\/admin\/affiliate-links\/[a-f0-9-]{36}$/i.test(path)) return null;
  if (!user || !["admin","super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
  if (path === "/api/admin/affiliate-links" && method === "GET") {
    try {
      const rows = await env.DB.prepare("SELECT id,slug,provider,category,destination_url,status,verification_note,created_at,updated_at,verified_at FROM affiliate_links ORDER BY updated_at DESC LIMIT 500").all();
      return json({ ok: true, links: rows.results || [] }, 200, headers);
    } catch { return fail("Affiliate link registry is not configured yet.", 503, headers); }
  }
  if (path === "/api/admin/affiliate-links" && method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("Invalid JSON body.", 400, headers); }
    const checked = validateAffiliateLink(input);
    if (!checked.ok) return fail(checked.error, 400, headers);
    const id = crypto.randomUUID();
    try {
      await env.DB.prepare("INSERT INTO affiliate_links(id,slug,provider,category,destination_url,status,created_by_user_id) VALUES(?,?,?,?,?,'pending',?)")
        .bind(id, checked.value.slug, checked.value.provider, checked.value.category, checked.value.destinationUrl, user.id).run();
    } catch { return fail("Could not create link. Check that its slug is unique.", 409, headers); }
    await audit(env, user.id, "affiliate.link.created", "affiliate_link", id, { slug: checked.value.slug, provider: checked.value.provider, status: "pending" });
    return json({ ok: true, id, status: "pending", redirectPath: "/go/" + checked.value.slug }, 201, headers);
  }
  const match = path.match(/^\/api\/admin\/affiliate-links\/([a-f0-9-]{36})$/i);
  if (match && method === "PATCH") {
    let input;
    try { input = await request.json(); } catch { return fail("Invalid JSON body.", 400, headers); }
    const status = String(input?.status || "");
    const note = String(input?.verificationNote || "").trim().slice(0, 500);
    if (!STATUSES.has(status)) return fail("Choose pending, verified or paused.", 400, headers);
    if (status === "verified" && note.length < 8) return fail("A verification note of at least 8 characters is required.", 400, headers);
    const verifiedAt = status === "verified" ? new Date().toISOString() : null;
    const result = await env.DB.prepare("UPDATE affiliate_links SET status=?,verification_note=?,verified_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(status, note || null, verifiedAt, match[1]).run();
    if (!Number(result?.meta?.changes || 0)) return fail("Partner link not found.", 404, headers);
    await audit(env, user.id, "affiliate.link.status_changed", "affiliate_link", match[1], { status, verificationNote: note });
    return json({ ok: true, id: match[1], status }, 200, headers);
  }
  return fail("Method not allowed.", 405, headers);
}
