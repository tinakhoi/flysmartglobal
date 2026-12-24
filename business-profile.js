/* FLYSMARTGLOBAL public business profile.
 * Records are loaded only from the source-verified public Worker endpoint.
 * Query-string profiles stay noindex until edge-rendered, unique SEO metadata exists.
 */
(function(){
"use strict";
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeSlug=value=>typeof value==="string"&&/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(value)?value:"";
const safeUrl=(value,base)=>{try{const raw=String(value||"").trim();if(!raw||raw.startsWith("//"))return "";const u=new URL(raw,base||"https://flysmartglobal.pages.dev");return ["http:","https:"].includes(u.protocol)?u.href:"";}catch{return "";}};
const safeCoordinates=(lat,lon)=>lat!==null&&lat!==undefined&&lat!==""&&lon!==null&&lon!==undefined&&lon!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lon))<=180;
const directionsUrl=(lat,lon,address)=>safeCoordinates(lat,lon)?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(Number(lat)+","+Number(lon)):"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(String(address||"").trim());
const formatHours=value=>{try{const data=typeof value==="string"?JSON.parse(value):value;if(!data||typeof data!=="object"||Array.isArray(data))return [];return Object.entries(data).map(([day,hours])=>[String(day).slice(0,30),typeof hours==="string"?hours:JSON.stringify(hours)]).filter(([day,hours])=>day&&hours).slice(0,14);}catch{return [];}};
if(typeof window!=="undefined")window.FSGProfileUtils={escapeHTML:esc,safeSlug,safeUrl,safeCoordinates,directionsUrl,formatHours};
const root=document.getElementById("fsg-business-profile");
if(!root||window.__FSG_BUSINESS_PROFILE_INIT__)return;
window.__FSG_BUSINESS_PROFILE_INIT__=true;
const copy={
 en:{loading:"Loading business profile…",missing:"This business profile link is missing or invalid.",notFound:"This business is not available in the public directory.",error:"The business profile is temporarily unavailable. Please try again later.",back:"Back to destination search",verified:"Verified business",provider:"Data-provider listing",partner:"Partner-submitted listing",unverified:"Not independently verified",about:"About this business",services:"Published services",locations:"Locations",contacts:"Public contact details",hours:"Opening hours",gallery:"Approved photos",source:"Listing source",sourceUrl:"Source website",checked:"Source last checked",directions:"Get directions",website:"Visit website",phone:"Phone",email:"Email",booking:"View service details",noServices:"No published services are available.",noLocations:"No public location details are available.",noContacts:"No public contact details are available.",noHours:"Opening hours have not been supplied.",disclaimer:"Directory status describes the listing's source and review state; it is not a guarantee, endorsement or confirmation of current availability.",language:"Language"},
 es:{loading:"Cargando perfil de empresa…",missing:"El enlace del perfil no existe o no es válido.",notFound:"Esta empresa no está disponible en el directorio público.",error:"El perfil no está disponible temporalmente. Inténtalo más tarde.",back:"Volver a buscar destinos",verified:"Empresa verificada",provider:"Anuncio de proveedor de datos",partner:"Anuncio enviado por un socio",unverified:"No verificada de forma independiente",about:"Acerca de esta empresa",services:"Servicios publicados",locations:"Ubicaciones",contacts:"Datos de contacto públicos",hours:"Horario de atención",gallery:"Fotos aprobadas",source:"Fuente del anuncio",sourceUrl:"Sitio web de la fuente",checked:"Última comprobación de la fuente",directions:"Cómo llegar",website:"Visitar sitio web",phone:"Teléfono",email:"Correo electrónico",booking:"Ver detalles del servicio",noServices:"No hay servicios publicados.",noLocations:"No hay datos públicos de ubicación.",noContacts:"No hay datos públicos de contacto.",noHours:"No se ha proporcionado el horario.",disclaimer:"El estado del directorio describe la fuente y revisión del anuncio; no garantiza ni recomienda el negocio ni confirma disponibilidad actual.",language:"Idioma"},
 vi:{loading:"Đang tải hồ sơ doanh nghiệp…",missing:"Liên kết hồ sơ doanh nghiệp bị thiếu hoặc không hợp lệ.",notFound:"Doanh nghiệp này hiện không có trong danh bạ công khai.",error:"Hồ sơ doanh nghiệp tạm thời chưa khả dụng. Vui lòng thử lại sau.",back:"Quay lại tìm kiếm điểm đến",verified:"Doanh nghiệp đã xác minh",provider:"Danh sách từ nhà cung cấp dữ liệu",partner:"Danh sách do đối tác gửi",unverified:"Chưa được xác minh độc lập",about:"Giới thiệu doanh nghiệp",services:"Dịch vụ đã công khai",locations:"Địa điểm",contacts:"Thông tin liên hệ công khai",hours:"Giờ hoạt động",gallery:"Hình ảnh đã duyệt",source:"Nguồn danh sách",sourceUrl:"Trang web nguồn",checked:"Lần kiểm tra nguồn gần nhất",directions:"Chỉ đường",website:"Truy cập website",phone:"Điện thoại",email:"Email",booking:"Xem chi tiết dịch vụ",noServices:"Chưa có dịch vụ nào được công khai.",noLocations:"Chưa có thông tin địa điểm công khai.",noContacts:"Chưa có thông tin liên hệ công khai.",noHours:"Chưa có thông tin giờ hoạt động.",disclaimer:"Trạng thái danh bạ mô tả nguồn và tình trạng kiểm duyệt; không phải bảo đảm, xác nhận uy tín hoặc xác nhận khả năng cung cấp dịch vụ hiện tại.",language:"Ngôn ngữ"}
};
const $=id=>document.getElementById(id);
const langSelect=$("fsg-profile-language");
let lang=["en","es","vi"].includes(new URLSearchParams(location.search).get("lang"))?new URLSearchParams(location.search).get("lang"):(document.documentElement.lang||"en").slice(0,2);
if(!copy[lang])lang="en";
let t=copy[lang];
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const link=(label,url,rel)=>{const href=safeUrl(url,location.origin);if(!href)return null;const a=node("a","fsg-profile-link",label);a.href=href;a.target="_blank";a.rel=rel||"noopener noreferrer";return a;};
const section=(title)=>{const s=node("section","fsg-profile-section");s.append(node("h2","",title));return s;};
function showMessage(text,kind){root.replaceChildren(node("p","fsg-profile-message "+(kind||""),text));}
function render(data){
 const b=data.business||{},status=b.verification_status==="verified"?t.verified:b.verification_status==="data_provider_listed"?t.provider:b.source_type==="partner"?t.partner:t.unverified;
 root.replaceChildren();
 const head=node("header","fsg-profile-header");
 const h1=node("h1","",b.display_name||"");head.append(h1,node("span","fsg-profile-status",status));
 if(b.country_code)head.append(node("p","fsg-profile-country",b.country_code));
 root.append(head);
 if(b.description){const s=section(t.about);const p=node("p","",b.description);s.append(p);root.append(s);}
 const media=(data.media||[]).filter(x=>safeUrl(x.asset_url,location.origin));
 if(media.length){const s=section(t.gallery),grid=node("div","fsg-profile-gallery");for(const item of media){const img=node("img","");img.loading="lazy";img.src=safeUrl(item.asset_url,location.origin);img.alt=item["alt_"+lang]||item.alt_en||b.display_name||"";grid.append(img);}s.append(grid);root.append(s);}
 const services=Array.isArray(data.services)?data.services:[];
 const ss=section(t.services);
 if(services.length){const list=node("div","fsg-profile-grid");for(const item of services){const card=node("article","fsg-profile-card");card.append(node("h3","",item.name||""),node("p","",item.description||""));if(item.category)card.append(node("small","",item.category));const a=link(t.booking,item.booking_url,"nofollow noopener noreferrer");if(a)card.append(a);list.append(card);}ss.append(list);}else ss.append(node("p","fsg-profile-muted",t.noServices));
 root.append(ss);
 const locations=Array.isArray(data.locations)?data.locations:[];
 const ls=section(t.locations);
 if(locations.length){for(const loc of locations){const card=node("article","fsg-profile-card");const address=[loc.address_line,loc.locality,loc.region,loc.country_code].filter(Boolean).join(", ");card.append(node("p","",address||loc.country_code||""));const a=link(t.directions,directionsUrl(loc.latitude,loc.longitude,address));if(a)card.append(a);ls.append(card);}}else ls.append(node("p","fsg-profile-muted",t.noLocations));
 root.append(ls);
 const contacts=Array.isArray(data.contacts)?data.contacts:[];
 const cs=section(t.contacts);
 if(contacts.length){const list=node("div","fsg-profile-actions");for(const c of contacts){const value=String(c.contact_value||"");if(c.contact_type==="phone"){const a=node("a","fsg-profile-link",t.phone+": "+value);a.href="tel:"+value.replace(/[^+0-9]/g,"");list.append(a);}else if(c.contact_type==="email"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){const a=node("a","fsg-profile-link",t.email+": "+value);a.href="mailto:"+value;list.append(a);}else if(c.contact_type==="website"){const a=link(t.website,safeUrl(value,location.origin),"nofollow noopener noreferrer");if(a)list.append(a);}}cs.append(list);if(!list.childElementCount)cs.append(node("p","fsg-profile-muted",t.noContacts));}else cs.append(node("p","fsg-profile-muted",t.noContacts));
 root.append(cs);
 const hours=Array.isArray(data.hours)?data.hours:[];
 const hs=section(t.hours);let count=0;
 for(const row of hours){for(const [day,value] of formatHours(row.hours_json)){hs.append(node("p","fsg-profile-hours",day+": "+value));count++;}}
 if(!count)hs.append(node("p","fsg-profile-muted",t.noHours));root.append(hs);
 const source=section(t.source);source.append(node("p","",b.source_name||b.source_type||"—"));
 const sourceLink=link(t.sourceUrl,b.source_url,"nofollow noopener noreferrer");if(sourceLink)source.append(sourceLink);
 if(b.source_checked_at)source.append(node("p","fsg-profile-muted",t.checked+": "+b.source_checked_at));
 root.append(source,node("p","fsg-profile-disclaimer",t.disclaimer));
}
async function load(){
 const slug=safeSlug(new URLSearchParams(location.search).get("slug"));
 if(!slug){showMessage(t.missing,"error");return;}
 showMessage(t.loading);
 try{const response=await fetch("/api/marketplace/business/"+encodeURIComponent(slug)+"?lang="+lang,{headers:{Accept:"application/json"},credentials:"omit",cache:"no-store"});const data=await response.json().catch(()=>({ok:false}));if(response.status===404){showMessage(t.notFound,"error");return;}if(!response.ok||!data.ok||!data.business){showMessage(t.error,"error");return;}render(data);}catch{showMessage(t.error,"error");}
}
if(langSelect){langSelect.value=lang;langSelect.addEventListener("change",()=>{const next=copy[langSelect.value]?langSelect.value:"en";const u=new URL(location.href);u.searchParams.set("lang",next);history.replaceState(null,"",u);lang=next;t=copy[lang];load();});}
load();
})();