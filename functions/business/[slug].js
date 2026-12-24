import api from "../../worker/src/index.js";

const COPY={
 en:{about:"About",services:"Services",locations:"Locations",contacts:"Contact",hours:"Opening hours",gallery:"Photos",source:"Listing source",checked:"Source last checked",verified:"Verified business",provider:"Data-provider listing",partner:"Partner-submitted listing",unverified:"Not independently verified",directions:"Get directions",website:"Visit website",phone:"Phone",email:"Email",booking:"Service details",back:"Explore destinations",disclaimer:"Directory status describes the listing's source and review state. It is not a guarantee, endorsement or confirmation of current availability.",notFound:"This business is not available in the public directory.",unavailable:"The business profile is temporarily unavailable."},
 es:{about:"Acerca de",services:"Servicios",locations:"Ubicaciones",contacts:"Contacto",hours:"Horario",gallery:"Fotos",source:"Fuente del anuncio",checked:"Última comprobación de la fuente",verified:"Empresa verificada",provider:"Anuncio de proveedor de datos",partner:"Anuncio enviado por un socio",unverified:"No verificada de forma independiente",directions:"Cómo llegar",website:"Visitar sitio web",phone:"Teléfono",email:"Correo electrónico",booking:"Detalles del servicio",back:"Explorar destinos",disclaimer:"El estado del directorio describe la fuente y revisión del anuncio. No garantiza ni recomienda el negocio ni confirma disponibilidad actual.",notFound:"Esta empresa no está disponible en el directorio público.",unavailable:"El perfil no está disponible temporalmente."},
 vi:{about:"Giới thiệu",services:"Dịch vụ",locations:"Địa điểm",contacts:"Liên hệ",hours:"Giờ hoạt động",gallery:"Hình ảnh",source:"Nguồn danh sách",checked:"Lần kiểm tra nguồn gần nhất",verified:"Doanh nghiệp đã xác minh",provider:"Danh sách từ nhà cung cấp dữ liệu",partner:"Danh sách do đối tác gửi",unverified:"Chưa được xác minh độc lập",directions:"Chỉ đường",website:"Truy cập website",phone:"Điện thoại",email:"Email",booking:"Chi tiết dịch vụ",back:"Khám phá điểm đến",disclaimer:"Trạng thái danh bạ mô tả nguồn và tình trạng kiểm duyệt. Đây không phải bảo đảm, xác nhận uy tín hoặc xác nhận khả năng cung cấp dịch vụ hiện tại.",notFound:"Doanh nghiệp này hiện không có trong danh bạ công khai.",unavailable:"Hồ sơ doanh nghiệp tạm thời chưa khả dụng."}
};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=v=>{try{const raw=String(v||"").trim();if(!raw||raw.startsWith("//"))return"";const u=new URL(raw);return["https:","http:"].includes(u.protocol)?u.href:"";}catch{return"";}};
const coords=(a,b)=>a!==null&&a!==undefined&&a!==""&&b!==null&&b!==undefined&&b!==""&&Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a))<=90&&Math.abs(Number(b))<=180;
const jsonLd=v=>JSON.stringify(v).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
const pageShell=(lang,title,description,canonical,alternates,body,images,structured,indexable=true)=>{
 const image=images[0]||"";
 const alternatesHtml=alternates.map(([code,url])=>'<link rel="alternate" hreflang="'+code+'" href="'+esc(url)+'">').join("");
 const imageMeta=image?'<meta property="og:image" content="'+esc(image)+'">':"";
 const schema=structured?'<script type="application/ld+json">'+jsonLd(structured)+'</script>':"";
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="'+(indexable?"index,follow":"noindex,nofollow")+'"><title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+esc(canonical)+'">'+alternatesHtml+'<meta name="theme-color" content="#071a35"><meta property="og:type" content="website"><meta property="og:site_name" content="FLYSMARTGLOBAL"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(canonical)+'">'+imageMeta+'<meta name="twitter:card" content="'+(image?"summary_large_image":"summary")+'"><style>'+CSS+'</style>'+schema+'</head><body><a class="skip" href="#main">Skip to content</a><header><a href="/">FLYSMARTGLOBAL</a><nav aria-label="Language">'+alternates.map(([code,url])=>'<a href="'+esc(url)+'">'+code.toUpperCase()+'</a>').join("")+'</nav></header><main id="main"><p class="crumb"><a href="/destinations/">'+esc(COPY[lang].back)+'</a> / '+esc(title)+'</p>'+body+'</main><footer>FLYSMARTGLOBAL · <a href="/contact/">Contact support</a></footer></body></html>';
};
const CSS=':root{font-family:Inter,Arial,sans-serif;color:#17243a;background:#f4f7fb}*{box-sizing:border-box}body{margin:0;min-width:0}a{color:#145fbe}header{background:#071a35;color:#fff;padding:16px max(18px,calc((100% - 1040px)/2));display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}header>a{color:#fff;text-decoration:none;font-weight:850;letter-spacing:.4px}header nav{display:flex;gap:14px}header nav a{color:#fff;font-weight:700}main{max-width:1040px;margin:26px auto;padding:0 16px 52px}.crumb{font-size:13px;color:#65748a}.profile{background:#fff;border:1px solid #dce5f0;border-radius:18px;padding:clamp(18px,4vw,32px);box-shadow:0 10px 30px #10233f0c}.profile h1{font-size:clamp(27px,5vw,40px);line-height:1.15;margin:0 0 12px;overflow-wrap:anywhere}.status{display:inline-block;border:1px solid #d7e4f5;background:#f1f6fc;border-radius:999px;padding:6px 10px;font-size:12px;font-weight:700}.muted{color:#68778d;font-size:13px;line-height:1.65}.section{padding:20px 0;border-bottom:1px solid #e8edf4}.section h2{font-size:20px;margin:0 0 13px}.section p{line-height:1.65;overflow-wrap:anywhere}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.card{min-width:0;border:1px solid #e1e8f1;border-radius:12px;padding:14px;background:#fbfdff}.card h3{font-size:16px;margin:0 0 8px}.card p{margin:7px 0}.actions{display:flex;gap:8px 16px;flex-wrap:wrap}.link{display:inline-block;margin:7px 12px 4px 0;font-weight:700;overflow-wrap:anywhere}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.gallery img{width:100%;height:190px;object-fit:cover;border-radius:12px;background:#edf2f8}.disclaimer{padding:16px 0 0;color:#68778d;font-size:13px;line-height:1.6}footer{background:#071a35;color:#dbe7f5;text-align:center;padding:20px;font-size:13px}footer a{color:#fff}.skip{position:absolute;left:-9999px}.skip:focus{left:12px;top:12px;background:white;padding:10px;z-index:5}@media(max-width:620px){main{margin:14px auto;padding:0 12px 36px}.profile{padding:16px;border-radius:14px}.grid{grid-template-columns:1fr}.gallery{grid-template-columns:repeat(2,minmax(0,1fr))}.gallery img{height:135px}}';
function section(title,content){return '<section class="section"><h2>'+esc(title)+'</h2>'+content+'</section>';}
function anchor(label,url){const href=safeUrl(url);return href?'<a class="link" rel="nofollow noopener noreferrer" target="_blank" href="'+esc(href)+'">'+esc(label)+'</a>':"";}
function render(data,slug,lang,requestUrl){
 const t=COPY[lang],b=data.business,base=new URL(requestUrl),canonical=new URL('/business/'+encodeURIComponent(slug)+'/?lang='+lang,base.origin).href;
 const alternatives=["en","es","vi"].map(code=>[code,new URL('/business/'+encodeURIComponent(slug)+'/?lang='+code,base.origin).href]);
 const name=b.display_name||b.legal_name||"Business";
 const status=b.verification_status==="verified"?t.verified:b.verification_status==="data_provider_listed"?t.provider:b.source_type==="partner"?t.partner:t.unverified;
 const title=name+" | "+(b.country_code||"")+" | FLYSMARTGLOBAL";
 const description=(b.description||("Public business profile and published travel services for "+name+".")).replace(/\s+/g," ").slice(0,155);
 const locations=data.locations||[],contacts=data.contacts||[],services=data.services||[],media=(data.media||[]).filter(x=>safeUrl(x.asset_url)),hours=data.hours||[];
 const images=media.map(x=>safeUrl(x.asset_url));
 let body='<article class="profile"><h1>'+esc(name)+'</h1><span class="status">'+esc(status)+'</span>';
 if(b.country_code)body+='<p class="muted">'+esc(b.country_code)+'</p>';
 if(b.description)body+=section(t.about,'<p>'+esc(b.description)+'</p>');
 if(media.length)body+=section(t.gallery,'<div class="gallery">'+media.map(x=>'<img loading="lazy" decoding="async" src="'+esc(safeUrl(x.asset_url))+'" alt="'+esc(x["alt_"+lang]||x.alt_en||name)+'">').join("")+'</div>');
 body+=section(t.services,services.length?'<div class="grid">'+services.map(x=>'<article class="card"><h3>'+esc(x.name||"")+'</h3><p>'+esc(x.description||"")+'</p><small>'+esc(x.category||"")+'</small>'+anchor(t.booking,x.booking_url)+'</article>').join("")+'</div>':'<p class="muted">—</p>');
 body+=section(t.locations,locations.length?'<div class="grid">'+locations.map(x=>{const address=[x.address_line,x.locality,x.region,x.country_code].filter(Boolean).join(", ");const url=coords(x.latitude,x.longitude)?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(Number(x.latitude)+","+Number(x.longitude)):"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(address);return '<article class="card"><p>'+esc(address)+'</p>'+anchor(t.directions,url)+'</article>';}).join("")+'</div>':'<p class="muted">—</p>');
 const contactLinks=contacts.map(x=>{const value=String(x.contact_value||"");if(x.contact_type==="phone")return '<a class="link" href="tel:'+esc(value.replace(/[^+0-9]/g,""))+'">'+esc(t.phone+": "+value)+'</a>';if(x.contact_type==="email"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return '<a class="link" href="mailto:'+esc(value)+'">'+esc(t.email+": "+value)+'</a>';if(x.contact_type==="website")return anchor(t.website,value);return "";}).join("");
 body+=section(t.contacts,contactLinks||'<p class="muted">—</p>');
 const hourRows=hours.flatMap(x=>{try{const h=typeof x.hours_json==="string"?JSON.parse(x.hours_json):x.hours_json;return Object.entries(h||{}).slice(0,14).map(([day,value])=>'<p>'+esc(day)+': '+esc(typeof value==="string"?value:JSON.stringify(value))+'</p>');}catch{return[];}});
 body+=section(t.hours,hourRows.join("")||'<p class="muted">—</p>');
 body+=section(t.source,'<p>'+esc(b.source_name||b.source_type||"—")+'</p>'+anchor(t.source,b.source_url)+(b.source_checked_at?'<p class="muted">'+esc(t.checked)+': '+esc(b.source_checked_at)+'</p>':""));
 body+='<p class="disclaimer">'+esc(t.disclaimer)+'</p></article>';
 let schema=null;
 if(b.verification_status==="verified"){
  const loc=locations[0]||{},phone=contacts.find(x=>x.contact_type==="phone")?.contact_value,email=contacts.find(x=>x.contact_type==="email")?.contact_value,website=contacts.find(x=>x.contact_type==="website")?.contact_value;
  const address=[loc.address_line,loc.locality,loc.region,loc.country_code].filter(Boolean);
  schema={"@context":"https://schema.org","@type":"LocalBusiness","name":name,"url":canonical};
  if(b.description)schema.description=b.description.slice(0,500);
  if(address.length)schema.address={"@type":"PostalAddress","streetAddress":loc.address_line||undefined,"addressLocality":loc.locality||undefined,"addressRegion":loc.region||undefined,"addressCountry":loc.country_code||undefined};
  if(phone)schema.telephone=phone;
  if(email)schema.email=email;
  if(safeUrl(website))schema.url=safeUrl(website);
  if(images.length)schema.image=images;
  if(coords(loc.latitude,loc.longitude))schema.geo={"@type":"GeoCoordinates","latitude":Number(loc.latitude),"longitude":Number(loc.longitude)};
 }
 return pageShell(lang,title,description,canonical,alternatives,body,images,schema);
}
function errorPage(lang,message,status,requestUrl){
 const t=COPY[lang],title=message+" | FLYSMARTGLOBAL",body='<article class="profile"><h1>'+esc(message)+'</h1><p><a href="/destinations/">'+esc(t.back)+'</a></p></article>';
 return new Response(pageShell(lang,title,message,new URL(requestUrl).href,[],body,[],null,false),{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin"}});
}
export async function onRequest(context){
 const slug=String(context.params?.slug||"");
 if(!/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(slug))return errorPage("en",COPY.en.notFound,404,context.request.url);
 const url=new URL(context.request.url),lang=["en","es","vi"].includes(url.searchParams.get("lang"))?url.searchParams.get("lang"):"en";
 try{
  const apiUrl=new URL("/api/marketplace/business/"+encodeURIComponent(slug)+"?lang="+lang,url.origin);
  const response=await api.fetch(new Request(apiUrl.href,{headers:{Accept:"application/json"}}),context.env);
  const data=await response.json().catch(()=>({ok:false}));
  if(response.status===404||!data.ok||!data.business)return errorPage(lang,COPY[lang].notFound,404,context.request.url);
  const html=render(data,slug,lang,context.request.url);
  return new Response(html,{status:200,headers:{"content-type":"text/html; charset=utf-8","cache-control":"public, max-age=300, stale-while-revalidate=600","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin"}});
 }catch{return errorPage(lang,COPY[lang].unavailable,503,context.request.url);}
}
