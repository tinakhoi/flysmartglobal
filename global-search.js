(function(){
"use strict";
const form=document.getElementById("fsg-global-search-form");
if(!form||window.__FSG_GLOBAL_SEARCH_INIT__)return;
window.__FSG_GLOBAL_SEARCH_INIT__=true;
const $=id=>document.getElementById(id);
const copy={
 en:{title:"Search across your travel world",intro:"Find published destinations, verified businesses, services, current offers and your own saved trips.",placeholder:"Search a destination, business or service…",search:"Search",privacy:"Your saved trips appear only when you are signed in. Private trip notes are never included in search results.",empty:"No matching public results were found. Try another keyword or explore destinations and travel guides.",loading:"Searching published travel information…",error:"Search is temporarily unavailable. Please try again later.",destinations:"Destinations",businesses:"Businesses",services:"Services",offers:"Current offers",trips:"My saved trips",verified:"Verified business",provider:"Data-provider listing",serviceAt:"Service at",offerAt:"Offer from",from:"From",to:"To",view:"View details",flight:"Search flights",guides:"Travel guides",results:"results",breadcrumb:"Home / Global search",marketplace:"Destination marketplace",minimum:"Enter at least 2 characters to search."},
 es:{title:"Busca en todo tu mundo de viajes",intro:"Encuentra destinos publicados, empresas verificadas, servicios, ofertas vigentes y tus propios viajes guardados.",placeholder:"Busca un destino, empresa o servicio…",search:"Buscar",privacy:"Tus viajes guardados solo aparecen cuando has iniciado sesión. Las notas privadas nunca se incluyen.",empty:"No se encontraron resultados públicos. Prueba otra palabra o explora destinos y guías.",loading:"Buscando información de viajes publicada…",error:"La búsqueda no está disponible temporalmente. Inténtalo más tarde.",destinations:"Destinos",businesses:"Empresas",services:"Servicios",offers:"Ofertas vigentes",trips:"Mis viajes guardados",verified:"Empresa verificada",provider:"Anuncio de proveedor de datos",serviceAt:"Servicio en",offerAt:"Oferta de",from:"Desde",to:"Hasta",view:"Ver detalles",flight:"Buscar vuelos",guides:"Guías de viaje",results:"resultados",breadcrumb:"Inicio / Búsqueda global",marketplace:"Marketplace de destinos",minimum:"Introduce al menos 2 caracteres para buscar."},
 vi:{title:"Tìm kiếm toàn bộ hành trình du lịch",intro:"Tìm điểm đến đã công khai, doanh nghiệp đã xác minh, dịch vụ, ưu đãi hiện hành và chuyến đi đã lưu của bạn.",placeholder:"Tìm điểm đến, doanh nghiệp hoặc dịch vụ…",search:"Tìm kiếm",privacy:"Chuyến đi đã lưu chỉ xuất hiện khi bạn đăng nhập. Ghi chú riêng tư không bao giờ được đưa vào kết quả.",empty:"Không tìm thấy kết quả công khai phù hợp. Hãy thử từ khóa khác hoặc khám phá điểm đến và cẩm nang.",loading:"Đang tìm thông tin du lịch đã công khai…",error:"Tìm kiếm tạm thời chưa khả dụng. Vui lòng thử lại sau.",destinations:"Điểm đến",businesses:"Doanh nghiệp",services:"Dịch vụ",offers:"Ưu đãi hiện hành",trips:"Chuyến đi đã lưu",verified:"Doanh nghiệp đã xác minh",provider:"Danh sách từ nhà cung cấp dữ liệu",serviceAt:"Dịch vụ tại",offerAt:"Ưu đãi từ",from:"Từ",to:"Đến",view:"Xem chi tiết",flight:"Tìm chuyến bay",guides:"Cẩm nang du lịch",results:"kết quả",breadcrumb:"Trang chủ / Tìm kiếm toàn cầu",marketplace:"Chợ dịch vụ điểm đến",minimum:"Nhập ít nhất 2 ký tự để tìm kiếm."}
};
let lang=["en","es","vi"].includes(new URLSearchParams(location.search).get("lang"))?new URLSearchParams(location.search).get("lang"):"en",t=copy[lang],requestSequence=0;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function safeInternal(path){try{const u=new URL(path,location.origin);return u.origin===location.origin?u.href:"";}catch{return "";}}
function setCopy(){document.documentElement.lang=lang;$("fsg-global-search-title").textContent=t.title;$("fsg-global-search-intro").textContent=t.intro;$("fsg-global-search-query").placeholder=t.placeholder;$("fsg-global-search-submit").textContent=t.search;$("fsg-global-search-privacy").textContent=t.privacy;$("fsg-global-search-more").textContent=lang==="es"?"Explora más":lang==="vi"?"Khám phá thêm":"Explore more";$("fsg-global-search-breadcrumb").textContent=t.breadcrumb;const links=document.querySelectorAll(".quick-links a");if(links[0])links[0].textContent=t.flight;if(links[1])links[1].textContent=t.guides;if(links[2])links[2].textContent=t.marketplace;if(!$("fsg-global-search-query").value.trim())$("fsg-global-search-status").textContent=t.minimum;}
function card(title,description,tag,url,meta){
 const href=safeInternal(url);return '<article class="result-card"><span class="tag">'+esc(tag)+'</span><h3>'+esc(title)+'</h3>'+(meta?'<p class="muted">'+esc(meta)+'</p>':"")+(description?'<p>'+esc(description)+'</p>':"")+(href?'<a href="'+esc(href)+'">'+esc(t.view)+'</a>':"")+'</article>';
}
function section(title,items){if(!items.length)return"";return '<section class="result-section"><h2>'+esc(title)+' · '+items.length+' '+esc(t.results)+'</h2><div class="result-grid">'+items.join("")+'</div></section>';}
function render(data){
 const r=data.results||{};
 const blocks=[];
 blocks.push(section(t.destinations,(r.destinations||[]).map(x=>card(x.title,x.description,x.kind,"/destinations/?destination="+encodeURIComponent(x.title)+"&countryCode="+encodeURIComponent(x.country_code||""),x.country_code))));
 blocks.push(section(t.businesses,(r.businesses||[]).map(x=>card(x.title,x.description,x.verification_status==="verified"?t.verified:t.provider,"/business/"+encodeURIComponent(x.public_slug)+"/?lang="+lang,[x.locality,x.region,x.country_code].filter(Boolean).join(", ")))));
 blocks.push(section(t.services,(r.services||[]).map(x=>card(x.title,x.description,x.category,"/business/"+encodeURIComponent(x.public_slug)+"/?lang="+lang,t.serviceAt+" "+x.business_name))));
 blocks.push(section(t.offers,(r.offers||[]).map(x=>card(x.title,x.description,t.offerAt+" "+x.provider_name,"/business/"+encodeURIComponent(x.public_slug)+"/?lang="+lang,x.valid_until? t.to+": "+x.valid_until:x.business_name))));
 blocks.push(section(t.trips,(r.myTrips||[]).map(x=>card(x.destination,[x.origin? t.from+" "+x.origin:"",x.start_date,x.end_date].filter(Boolean).join(" · "),t.trips,"/#myTripsButton"))));
 const html=blocks.filter(Boolean).join("");
 $("fsg-global-search-results").innerHTML=html;
 if(!html)$("fsg-global-search-status").textContent=t.empty;
 else $("fsg-global-search-status").textContent="";
}
async function search(q){
 const sequence=++requestSequence,status=$("fsg-global-search-status"),results=$("fsg-global-search-results"),submit=$("fsg-global-search-submit");
 if(q.length<2){results.replaceChildren();results.setAttribute("aria-busy","false");status.textContent=t.minimum;submit.disabled=false;submit.removeAttribute("aria-busy");return;}
 status.textContent=t.loading;results.replaceChildren();results.setAttribute("aria-busy","true");submit.disabled=true;submit.setAttribute("aria-busy","true");
 try{
  const url="/api/global-search?q="+encodeURIComponent(q)+"&lang="+lang;
  const response=await fetch(url,{headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store"});
  const data=await response.json().catch(()=>({ok:false}));
  if(sequence!==requestSequence)return;
  if(!response.ok||!data.ok)throw new Error("search failed");
  render(data);
 }catch{
  if(sequence===requestSequence){results.replaceChildren();status.textContent=t.error;}
 }finally{
  if(sequence===requestSequence){results.setAttribute("aria-busy","false");submit.disabled=false;submit.removeAttribute("aria-busy");}
 }
}
form.addEventListener("submit",event=>{event.preventDefault();const q=$("fsg-global-search-query").value.trim();const u=new URL(location.href);u.searchParams.set("q",q);u.searchParams.set("lang",lang);history.replaceState(null,"",u);search(q);});
const langSelect=$("fsg-global-search-language");if(langSelect){langSelect.value=lang;langSelect.addEventListener("change",()=>{lang=copy[langSelect.value]?langSelect.value:"en";t=copy[lang];setCopy();const q=$("fsg-global-search-query").value.trim();if(q){const u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(null,"",u);search(q);}});}
setCopy();
const params=new URLSearchParams(location.search),initial=params.get("q")||"";$("fsg-global-search-query").value=initial;const guideLink=document.querySelector('.quick-links a[href="/travel-guide/"]');if(guideLink&&initial)guideLink.href="/travel-guide/?q="+encodeURIComponent(initial)+"&lang="+lang;if(initial.length>=2)search(initial);
})();