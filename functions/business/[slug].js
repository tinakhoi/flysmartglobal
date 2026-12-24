import worker from "../../worker/src/index.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const safeUrl = value => {
  try { const parsed = new URL(value); return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : ""; }
  catch { return ""; }
};
const jsonLd = value => JSON.stringify(value).replace(/</g, "\\u003c");

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  const slug = String(params?.slug || "").toLowerCase();
  const lang = ["en", "es", "vi"].includes(url.searchParams.get("lang")) ? url.searchParams.get("lang") : "en";
  if (!/^[a-z0-9-]{2,100}$/.test(slug)) return new Response("Not found", { status: 404 });

  let data;
  try {
    const apiUrl = new URL("/api/marketplace/business/" + encodeURIComponent(slug) + "?lang=" + lang, url.origin);
    const apiResponse = await worker.fetch(new Request(apiUrl, {
      headers: { Origin: url.origin, Accept: "application/json" }
    }), env);
    if (apiResponse.status === 404) return new Response("Business profile not found", { status: 404 });
    if (!apiResponse.ok) throw new Error("Profile API unavailable");
    data = await apiResponse.json();
    if (data?.ok !== true || !data.business) return new Response("Business profile not found", { status: 404 });
  } catch {
    return new Response("Business profile temporarily unavailable", {
      status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" }
    });
  }

  const b = data.business;
  const name = String(b.display_name || "Travel business").slice(0, 180);
  const description = String(b.description || ("Explore " + name + " on FLYSMARTGLOBAL.")).replace(/\\s+/g, " ").slice(0, 300);
  const canonical = url.origin + "/business/" + encodeURIComponent(slug);
  const title = (name + " | FLYSMARTGLOBAL").slice(0, 65);
  const locations = data.locations || [], contacts = data.contacts || [], services = data.services || [], media = data.media || [], hours = data.hours || [];
  const loc = locations[0] || {};
  const address = [loc.address_line, loc.locality, loc.region, loc.country_code].filter(Boolean).join(", ");
  const website = safeUrl((contacts.find(x => x.contact_type === "website") || {}).contact_value);
  const phone = (contacts.find(x => x.contact_type === "phone") || {}).contact_value || "";
  const email = (contacts.find(x => x.contact_type === "email") || {}).contact_value || "";
  const images = media.map(x => safeUrl(x.asset_url)).filter(Boolean);
  const verified = b.verification_status === "verified";
  const labels = {
    en: { status: verified ? "Verified business" : "Data-provider listing", address: "Address", services: "Services", contact: "Contact", hours: "Opening hours", source: "Listing source", checked: "Source last checked", disclaimer: "Confirm details and availability directly with the provider. FLYSMARTGLOBAL does not operate this business or process bookings." },
    es: { status: verified ? "Empresa verificada" : "Anuncio de proveedor de datos", address: "Dirección", services: "Servicios", contact: "Contacto", hours: "Horario", source: "Fuente del anuncio", checked: "Última consulta de la fuente", disclaimer: "Confirma directamente con el proveedor los datos y la disponibilidad. FLYSMARTGLOBAL no opera esta empresa ni procesa reservas." },
    vi: { status: verified ? "Doanh nghiệp đã xác minh" : "Danh sách từ nhà cung cấp dữ liệu", address: "Địa chỉ", services: "Dịch vụ", contact: "Liên hệ", hours: "Giờ hoạt động", source: "Nguồn danh sách", checked: "Lần kiểm tra nguồn gần nhất", disclaimer: "Vui lòng xác nhận trực tiếp thông tin và tình trạng cung cấp với doanh nghiệp. FLYSMARTGLOBAL không vận hành doanh nghiệp hoặc xử lý đặt dịch vụ." }
  }[lang];
  const contactHtml = contacts.map(item => {
    const value = String(item.contact_value || "");
    if (item.contact_type === "website") return '<p>' + businessLink(value, value, null) + '</p>';
    if (item.contact_type === "email") return '<p><a href="mailto:' + esc(value) + '">' + esc(value) + '</a></p>';
    if (item.contact_type === "phone") return '<p><a href="tel:' + esc(value) + '">' + esc(value) + '</a></p>';
    return '<p>' + esc(item.contact_type) + ': ' + esc(value) + '</p>';
  }).join("");
  const businessLink = (value, label, serviceId) => { const target = safeUrl(value); return target ? '<a data-fsg-provider="BusinessDirectory" data-fsg-category="other" data-fsg-business-id="' + esc(b.id) + '"' + (serviceId ? ' data-fsg-service-id="' + esc(serviceId) + '"' : "") + ' rel="nofollow noopener" target="_blank" href="' + esc(target) + '">' + esc(label) + '</a>' : ""; };
  const serviceHtml = services.map(item => '<li><strong>' + esc(item.name) + '</strong>' +
    (item.description ? '<p>' + esc(item.description) + '</p>' : '') +
    (safeUrl(item.booking_url) ? businessLink(item.booking_url, "Provider booking page", item.id) : '') + '</li>').join("");
  const hoursHtml = hours.map(item => '<li>' + esc(item.timezone || '') + ' ' + esc(item.hours_json || '') + '</li>').join("");
  const mapUrl = Number.isFinite(Number(loc.latitude)) && Number.isFinite(Number(loc.longitude))
    ? "https://www.openstreetmap.org/directions?to=" + encodeURIComponent(loc.latitude + "," + loc.longitude) : "";
  const structured = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name, description, url: canonical,
    ...(address ? { address: { "@type": "PostalAddress", streetAddress: loc.address_line || "", addressLocality: loc.locality || "", addressRegion: loc.region || "", addressCountry: loc.country_code || "" } } : {}),
    ...(website ? { sameAs: [website] } : {}), ...(images.length ? { image: images } : {})
  };
  const alternateLinks = ["en", "es", "vi"].map(code => '<link rel="alternate" hreflang="' + code + '" href="' + esc(canonical + "?lang=" + code) + '">').join("");
  const html = [
    '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="robots" content="index,follow"><meta name="description" content="' + esc(description) + '">',
    '<meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + esc(canonical) + '">',
    '<meta name="twitter:card" content="summary"><meta name="twitter:description" content="' + esc(description) + '">',
    '<link rel="canonical" href="' + esc(canonical) + '">' + alternateLinks + '<title>' + esc(title) + '</title>',
    '<script type="application/ld+json">' + jsonLd(structured) + '</script>',
    '<style>body{margin:0;background:#f4f7fb;color:#071a35;font:16px/1.65 Inter,system-ui,sans-serif}header{background:#071a35;padding:18px max(20px,calc((100% - 960px)/2));color:white}header a{color:white;text-decoration:none;font-weight:800}main{max-width:960px;margin:32px auto;padding:0 20px}.card{background:white;border:1px solid #dce5ef;border-radius:18px;padding:clamp(20px,4vw,36px)}h1{font-size:clamp(28px,5vw,42px);line-height:1.2}.muted{color:#607086}.badge{display:inline-block;background:#effaf3;color:#17643a;border:1px solid #b7d9c6;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:700}.section{border-top:1px solid #dce5ef;margin-top:22px;padding-top:16px}.media{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.media img{width:100%;height:200px;object-fit:cover;border-radius:12px}a{color:#1264d8}footer{max-width:960px;margin:24px auto;padding:0 20px 32px;color:#607086;font-size:13px}</style>',
    '</head><body><header><a href="/">FLYSMARTGLOBAL</a></header><main><article class="card">',
    '<span class="badge">' + esc(labels.status) + '</span><h1>' + esc(name) + '</h1><p class="muted">' + esc(description) + '</p>',
    address ? '<section class="section"><h2>' + esc(labels.address) + '</h2><p>' + esc(address) + '</p>' + (mapUrl ? '<a target="_blank" rel="noopener" href="' + esc(mapUrl) + '">Get directions</a>' : '') + '</section>' : '',
    '<section class="section"><h2>' + esc(labels.services) + '</h2>' + (serviceHtml ? '<ul>' + serviceHtml + '</ul>' : '<p>No public services listed.</p>') + '</section>',
    contactHtml ? '<section class="section"><h2>' + esc(labels.contact) + '</h2>' + contactHtml + '</section>' : '',
    hoursHtml ? '<section class="section"><h2>' + esc(labels.hours) + '</h2><ul>' + hoursHtml + '</ul></section>' : '',
    images.length ? '<section class="section"><div class="media">' + images.map((src, i) => '<img loading="lazy" src="' + esc(src) + '" alt="' + esc(name + " " + (i + 1)) + '">').join("") + '</div></section>' : '',
    '<section class="section"><p class="muted">' + esc(labels.source) + ': ' + esc(b.source_name || b.source_type || "—") +
      (safeUrl(b.source_url) ? ' · <a rel="nofollow noopener" target="_blank" href="' + esc(safeUrl(b.source_url)) + '">Source evidence</a>' : '') +
      '</p><p class="muted">' + esc(labels.checked) + ': ' + esc(b.source_checked_at || "—") + '</p><p>' + esc(labels.disclaimer) + '</p></section>',
    '</article></main><footer>FLYSMARTGLOBAL is an independent travel discovery and affiliate platform. Providers control bookings, payments, cancellations and refunds.</footer><script src="/affiliate-click-tracking.js" defer></script></body></html>'
  ].join("");
  return new Response(html, { status: 200, headers: {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60, s-maxage=300",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin"
  }});
}
