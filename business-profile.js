/* Public business profile view. Only published, verified/data-provider-listed records are returned by the API. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const status=$("profile-status"),root=$("profile"),selector=$("profile-language");
const copy={
en:{loading:"Loading business profile…",missing:"A business profile identifier is missing from this link.",notFound:"This business profile is unavailable or is no longer published.",error:"We could not load this business profile. Please try again later.",back:"← Back to destination search",verified:"Verified business",provider:"Data-provider listing",source:"Listing source",checked:"Source last checked",address:"Address",contact:"Contact",services:"Services",hours:"Opening hours",photos:"Photos",website:"Official website",phone:"Call business",email:"Email business",directions:"Get directions",booking:"Visit booking page",disclaimer:"Please confirm details, availability and terms directly with the business. FLYSMARTGLOBAL does not operate this business or process its bookings.",noServices:"No public services listed.",noContacts:"No public contact details listed.",noHours:"Opening hours have not been supplied."},
es:{loading:"Cargando perfil de empresa…",missing:"Falta el identificador del perfil en este enlace.",notFound:"Este perfil no está disponible o ya no está publicado.",error:"No se pudo cargar el perfil. Inténtalo más tarde.",back:"← Volver a la búsqueda",verified:"Empresa verificada",provider:"Anuncio de proveedor de datos",source:"Fuente del anuncio",checked:"Última consulta de la fuente",address:"Dirección",contact:"Contacto",services:"Servicios",hours:"Horario",photos:"Fotos",website:"Sitio web oficial",phone:"Llamar",email:"Enviar correo",directions:"Cómo llegar",booking:"Ir a reservas",disclaimer:"Confirma directamente con la empresa los datos, la disponibilidad y las condiciones. FLYSMARTGLOBAL no opera esta empresa ni procesa sus reservas.",noServices:"No hay servicios públicos.",noContacts:"No hay datos públicos de contacto.",noHours:"No se ha proporcionado el horario."},
vi:{loading:"Đang tải hồ sơ doanh nghiệp…",missing:"Liên kết này thiếu mã hồ sơ doanh nghiệp.",notFound:"Hồ sơ này hiện không khả dụng hoặc đã ngừng công khai.",error:"Không tải được hồ sơ. Vui lòng thử lại sau.",back:"← Quay lại tìm kiếm điểm đến",verified:"Doanh nghiệp đã xác minh",provider:"Danh sách từ nhà cung cấp dữ liệu",source:"Nguồn danh sách",checked:"Lần kiểm tra nguồn gần nhất",address:"Địa chỉ",contact:"Liên hệ",services:"Dịch vụ",hours:"Giờ hoạt động",photos:"Hình ảnh",website:"Website chính thức",phone:"Gọi doanh nghiệp",email:"Gửi email",directions:"Chỉ đường",booking:"Mở trang đặt dịch vụ",disclaimer:"Vui lòng xác nhận trực tiếp với doanh nghiệp về thông tin, tình trạng cung cấp và điều kiện. FLYSMARTGLOBAL không vận hành doanh nghiệp hoặc xử lý đặt dịch vụ.",noServices:"Chưa có dịch vụ công khai.",noContacts:"Chưa có thông tin liên hệ công khai.",noHours:"Doanh nghiệp chưa cung cấp giờ hoạt động."}
};
let lang=new URLSearchParams(location.search).get("lang")||document.documentElement.lang||"en";
if(!copy[lang])lang="en";selector.value=lang;
const t=()=>copy[lang];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=v=>{try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}};
const link=(url,label,rel="nofollow noopener")=>{const u=safeUrl(url);return u?'<a target="_blank" rel="'+rel+'" href="'+esc(u)+'">'+esc(label)+'</a>':"";};
const businessLink=(url,label,businessId,serviceId)=>{const u=safeUrl(url);return u?'<a data-fsg-provider="BusinessDirectory" data-fsg-category="other" data-fsg-business-id="'+esc(businessId)+'"'+(serviceId?' data-fsg-service-id="'+esc(serviceId)+'"':"")+' target="_blank" rel="nofollow noopener" href="'+esc(u)+'">'+esc(label)+'</a>':"";};
const text=(value)=>esc(value||"");
const slug=new URLSearchParams(location.search).get("slug")||"";
function render(d){
 const b=d.business||{},locations=d.locations||[],contacts=d.contacts||[],services=d.services||[],media=d.media||[],hours=d.hours||[];
 const address=locations.map(x=>[x.address_line,x.locality,x.region,x.country_code].filter(Boolean).join(", ")).filter(Boolean);
 const verification=b.verification_status==="verified"?t().verified:t().provider;
 const website=contacts.find(x=>x.contact_type==="website")?.contact_value;
 const phone=contacts.find(x=>x.contact_type==="phone")?.contact_value;
 const email=contacts.find(x=>x.contact_type==="email")?.contact_value;
 const booking=services.map(s=>s.booking_url).find(Boolean);
 const directions=locations.find(x=>x.latitude!=null&&x.longitude!=null);
 let out='<div class="status">'+esc(verification)+'</div><h1>'+text(b.display_name)+'</h1><p class="muted">'+text(b.description)+'</p>';
 out+='<div class="actions">'+businessLink(website,t().website,b.id)+ (phone?'<a href="tel:'+esc(phone)+'">'+esc(t().phone)+'</a>':"")+(email?'<a href="mailto:'+esc(email)+'">'+esc(t().email)+'</a>':"")+(booking?link(booking,t().booking,"nofollow sponsored noopener"):"")+(directions?link("https://www.openstreetmap.org/directions?from=&to="+encodeURIComponent(directions.latitude+","+directions.longitude),t().directions,"noopener"):"")+'</div>';
 if(address.length)out+='<section class="section"><h2>'+esc(t().address)+'</h2>'+address.map(x=>'<p>'+esc(x)+'</p>').join("")+'</section>';
 out+='<section class="section"><h2>'+esc(t().services)+'</h2>'+(services.length?services.map(s=>'<div class="item"><strong>'+text(s.name)+'</strong><p class="muted">'+text(s.description)+'</p>'+(s.booking_url?businessLink(s.booking_url,t().booking,b.id,s.id):"")+'</div>').join(""):'<p class="muted">'+esc(t().noServices)+'</p>')+'</section>';
 if(contacts.length)out+='<section class="section"><h2>'+esc(t().contact)+'</h2>'+contacts.map(c=>'<p>'+esc(c.contact_type)+': '+(c.contact_type==="website"?link(c.contact_value,c.contact_value):c.contact_type==="email"?'<a href="mailto:'+esc(c.contact_value)+'">'+esc(c.contact_value)+'</a>':c.contact_type==="phone"?'<a href="tel:'+esc(c.contact_value)+'">'+esc(c.contact_value)+'</a>':text(c.contact_value))+'</p>').join("")+'</section>';
 out+='<section class="section"><h2>'+esc(t().hours)+'</h2>'+(hours.length?hours.map(h=>'<p>'+text(h.timezone)+' '+text(h.hours_json)+' <span class="small">'+esc(h.source_checked_at||"")+'</span></p>').join(""):'<p class="muted">'+esc(t().noHours)+'</p>')+'</section>';
 if(media.length)out+='<section class="section"><h2>'+esc(t().photos)+'</h2><div class="media">'+media.map(m=>{const u=safeUrl(m.asset_url);return u?'<img loading="lazy" src="'+esc(u)+'" alt="'+text(m["alt_"+lang]||b.display_name)+'">':"";}).join("")+'</div></section>';
 out+='<section class="section"><p class="small">'+esc(t().source)+': '+text(b.source_name||b.source_type||"—")+(b.source_url?' · '+link(b.source_url,b.source_url):"")+'</p><p class="small">'+esc(t().checked)+': '+text(b.source_checked_at||"—")+'</p><p class="notice">'+esc(t().disclaimer)+'</p></section>';
 root.innerHTML=out;root.hidden=false;status.hidden=true;
 document.title=(b.display_name||"Business profile")+" | FLYSMARTGLOBAL";
}
async function load(){
 status.textContent=t().loading;
 if(!slug){status.textContent=t().missing;status.classList.add("error");return;}
 try{
  const response=await fetch("/api/marketplace/business/"+encodeURIComponent(slug)+"?lang="+encodeURIComponent(lang),{headers:{accept:"application/json"},credentials:"same-origin"});
  const data=await response.json().catch(()=>null);
  if(!response.ok||data?.ok!==true){status.textContent=response.status===404?t().notFound:t().error;status.classList.add("error");return;}
  render(data);
 }catch{status.textContent=t().error;status.classList.add("error");}
}
selector.addEventListener("change",()=>{lang=selector.value;const url=new URL(location.href);url.searchParams.set("lang",lang);history.replaceState(null,"",url);if(!root.hidden)root.hidden=true;status.hidden=false;status.classList.remove("error");load();});
$("back-link").textContent=t().back;
load();
})();