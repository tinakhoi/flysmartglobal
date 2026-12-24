/* FLYSMARTGLOBAL Destination Marketplace — public discovery UI.
 * Uses only published directory records. No sample businesses, prices or ratings are generated.
 * GPS is requested only after an explicit button press; coordinates are sent in a one-time request.
 */
(function(){
"use strict";
const form=document.getElementById("fsg-marketplace-search");
if(!form||window.__FSG_MARKETPLACE_INIT__)return;
window.__FSG_MARKETPLACE_INIT__=true;
let lang=(document.getElementById("language")?.value||document.documentElement.lang||"en").slice(0,2);
const copy={
en:{loading:"Loading destinations and service categories…",loadError:"Marketplace data is temporarily unavailable. Please try again later.",search:"Search services",searching:"Searching…",country:"Select country",city:"Select city",area:"Select region / area",noCuratedCities:"No curated cities yet — type a city or region below.",noCuratedAreas:"No curated areas yet — type a neighborhood or address below.",areaSearchHint:"Or type a city, region or neighborhood…",category:"All service categories",query:"Business or service keyword",queryHint:"e.g. airport transfer, guided tour, luggage storage",useLocation:"Use my current location",locationWait:"Requesting your location…",locationDenied:"Location permission was not granted. You can search by country, city or area instead.",locationError:"Your location could not be obtained. Please use manual destination search.",nearbyError:"Nearby search is temporarily unavailable. Your coordinates have not been saved.",results:"Services in your destination",offersTitle:"Special offers",noOffers:"No active offers are currently listed for this destination.",discount:"off",validUntil:"Valid until",terms:"Terms",providerName:"Provider",sponsored:"Sponsored",empty:"No published business listings are available for this selection yet. Try another destination or check back later.",noData:"The directory currently has no published listings for this area.",verified:"Verified business",provider:"Data-provider listing",unverified:"Not independently verified",partner:"Partner-submitted listing",visit:"Visit website",contact:"Contact",directions:"Directions",map:"View map",phone:"Phone",email:"Email",hours:"Opening hours",source:"Listing source",checked:"Source checked",distance:"km away",categories:"Explore service categories",categoryError:"Service categories are temporarily unavailable.",destinationError:"Destination list is temporarily unavailable.",manual:"You can search without sharing your location.",privacy:"GPS is requested only when you press the location button. Typed place or address searches are sent to Photon / OpenStreetMap for geocoding. Coordinates are used for the search and are not saved in the FLYSMARTGLOBAL directory.",count:"results",searchAgain:"Search again",profile:"View profile"},
es:{loading:"Cargando destinos y categorías de servicios…",loadError:"Los datos del marketplace no están disponibles temporalmente. Inténtalo más tarde.",search:"Buscar servicios",searching:"Buscando…",country:"Seleccionar país",city:"Seleccionar ciudad",area:"Seleccionar región / zona",noCuratedCities:"Aún no hay ciudades seleccionadas; escribe una ciudad o región abajo.",noCuratedAreas:"Aún no hay zonas seleccionadas; escribe un barrio o dirección abajo.",areaSearchHint:"O escribe una ciudad, región o barrio…",category:"Todas las categorías",query:"Palabra clave de empresa o servicio",queryHint:"p. ej., traslado al aeropuerto, visita guiada, consigna",useLocation:"Usar mi ubicación actual",locationWait:"Solicitando tu ubicación…",locationDenied:"No se concedió permiso de ubicación. Puedes buscar por país, ciudad o zona.",locationError:"No se pudo obtener tu ubicación. Utiliza la búsqueda manual.",nearbyError:"La búsqueda cercana no está disponible temporalmente. No se guardaron tus coordenadas.",results:"Servicios en tu destino",offersTitle:"Ofertas especiales",noOffers:"Todavía no hay ofertas activas publicadas para este destino.",discount:"de descuento",validUntil:"Válida hasta",terms:"Condiciones",providerName:"Proveedor",sponsored:"Patrocinado",empty:"Todavía no hay empresas publicadas para esta selección. Prueba otro destino o vuelve más tarde.",noData:"El directorio todavía no tiene anuncios publicados para esta zona.",verified:"Empresa verificada",provider:"Anuncio de proveedor de datos",unverified:"No verificada de forma independiente",partner:"Anuncio enviado por un socio",visit:"Visitar sitio web",contact:"Contactar",directions:"Cómo llegar",map:"Ver mapa",phone:"Teléfono",email:"Correo electrónico",hours:"Horario",source:"Fuente del anuncio",checked:"Fuente consultada",categories:"Explora las categorías de servicios",categoryError:"Las categorías no están disponibles temporalmente.",destinationError:"La lista de destinos no está disponible temporalmente.",manual:"Puedes buscar sin compartir tu ubicación.",privacy:"Tu ubicación solo se solicita al pulsar el botón correspondiente. Se utiliza para esta búsqueda cercana y FLYSMARTGLOBAL no la guarda en el directorio.",count:"resultados",searchAgain:"Buscar de nuevo",profile:"Ver perfil"},
vi:{loading:"Đang tải điểm đến và danh mục dịch vụ…",loadError:"Dữ liệu marketplace tạm thời chưa khả dụng. Vui lòng thử lại sau.",search:"Tìm dịch vụ",searching:"Đang tìm…",country:"Chọn quốc gia",city:"Chọn thành phố",area:"Chọn khu vực",noCuratedCities:"Chưa có thành phố được tuyển chọn; hãy nhập thành phố hoặc vùng bên dưới.",noCuratedAreas:"Chưa có khu vực được tuyển chọn; hãy nhập khu phố hoặc địa chỉ bên dưới.",areaSearchHint:"Hoặc nhập thành phố, vùng hoặc khu phố…",category:"Tất cả danh mục dịch vụ",query:"Từ khóa doanh nghiệp hoặc dịch vụ",queryHint:"Ví dụ: đưa đón sân bay, tour hướng dẫn, gửi hành lý",useLocation:"Dùng vị trí hiện tại",locationWait:"Đang yêu cầu vị trí…",locationDenied:"Bạn chưa cấp quyền vị trí. Bạn vẫn có thể tìm theo quốc gia, thành phố hoặc khu vực.",locationError:"Không lấy được vị trí. Vui lòng tìm điểm đến thủ công.",nearbyError:"Tìm dịch vụ gần đây tạm thời chưa khả dụng. Tọa độ của bạn không được lưu.",results:"Dịch vụ tại điểm đến",offersTitle:"Ưu đãi đặc biệt",noOffers:"Hiện chưa có ưu đãi đang hiệu lực được công khai tại điểm đến này.",discount:"giảm",validUntil:"Có hiệu lực đến",terms:"Điều kiện",providerName:"Nhà cung cấp",sponsored:"Được tài trợ",empty:"Chưa có doanh nghiệp được công khai cho lựa chọn này. Hãy thử điểm đến khác hoặc quay lại sau.",noData:"Danh bạ hiện chưa có danh sách doanh nghiệp được công khai tại khu vực này.",verified:"Doanh nghiệp đã xác minh",provider:"Danh sách từ nhà cung cấp dữ liệu",unverified:"Chưa được xác minh độc lập",partner:"Danh sách do đối tác gửi",visit:"Truy cập website",contact:"Liên hệ",directions:"Chỉ đường",map:"Xem bản đồ",phone:"Điện thoại",email:"Email",hours:"Giờ hoạt động",source:"Nguồn danh sách",checked:"Ngày kiểm tra nguồn",categories:"Khám phá danh mục dịch vụ",categoryError:"Danh mục dịch vụ tạm thời chưa khả dụng.",destinationError:"Danh sách điểm đến tạm thời chưa khả dụng.",manual:"Bạn có thể tìm kiếm mà không cần chia sẻ vị trí.",privacy:"Thiết bị chỉ yêu cầu vị trí khi bạn nhấn nút sử dụng vị trí. Tọa độ chỉ dùng cho lần tìm kiếm gần đây này và không được lưu trong danh bạ FLYSMARTGLOBAL.",count:"kết quả",searchAgain:"Tìm lại",profile:"Xem hồ sơ"}
};
let t=copy[lang]||copy.en;
const $=id=>document.getElementById(id);
const country=$("fsg-country"),city=$("fsg-city"),area=$("fsg-area"),areaText=$("fsg-area-query"),category=$("fsg-category"),radius=$("fsg-radius"),query=$("fsg-query"),results=$("fsg-marketplace-results"),offers=$("fsg-marketplace-offers"),status=$("fsg-marketplace-status");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeHttpUrl=s=>{try{const u=new URL(String(s||""),location.origin);return ["http:","https:"].includes(u.protocol)?u.href:"";}catch{return "";}};
const option=(value,label)=>{const o=document.createElement("option");o.value=value;o.textContent=label;return o;};
async function api(url,options){const r=await fetch(url,options);const d=await r.json().catch(()=>({ok:false}));if(!r.ok||!d.ok)throw new Error(d.error||"API unavailable");return d;}
function message(el,txt,kind){el.textContent=txt;el.className="fsg-marketplace-status"+(kind?" "+kind:"");}
function setOptions(select,items,placeholder){select.replaceChildren(option("",placeholder));for(const item of items)select.append(option(item.id,item.name));}
let countries=[];
async function loadCategories(){const d=await api("/api/marketplace/categories?lang="+lang);const roots=d.categories.filter(x=>!x.parent_id);category.replaceChildren(option("",t.category));for(const item of d.categories){const o=option(item.slug,item.parent_id?"— "+item.name:item.name);category.append(o);}const grid=$("fsg-marketplace-categories");if(grid)grid.innerHTML=roots.map(item=>'<button type="button" class="fsg-category-card" data-category="'+esc(item.slug)+'"><strong>'+esc(item.name)+'</strong><span>'+esc(item.description||"")+"</span></button>").join("");if(grid)grid.onclick=e=>{const b=e.target.closest("[data-category]");if(!b)return;category.value=b.dataset.category;search();};}
async function loadCountries(){const d=await api("/api/marketplace/destinations?lang="+lang+"&kind=country");countries=d.destinations;setOptions(country,countries,t.country);}
async function loadChildren(parentId,select,kind,placeholder){if(!parentId){setOptions(select,[],placeholder);return;}const d=await api("/api/marketplace/destinations?lang="+lang+"&parentId="+encodeURIComponent(parentId));const items=d.destinations.filter(x=>x.kind===kind);setOptions(select,items,placeholder);if(!items.length&&select.options[0])select.options[0].textContent=kind==="city"?t.noCuratedCities:t.noCuratedAreas;if(areaText)areaText.placeholder=t.areaSearchHint;}
country.addEventListener("change",async()=>{setOptions(city,[],t.city);setOptions(area,[],t.area);try{await loadChildren(country.value,city,"city",t.city);}catch{message(status,t.destinationError,"error");}});
city.addEventListener("change",async()=>{setOptions(area,[],t.area);try{await loadChildren(city.value,area,"neighborhood",t.area);}catch{message(status,t.destinationError,"error");}});
function renderCards(items){
 if(!items.length){results.innerHTML='<p class="fsg-marketplace-empty">'+esc(t.empty)+'</p>';return;}
 results.innerHTML=items.map(x=>{
  const name=esc(x.display_name||"");
  const address=esc([x.address_line,x.locality,x.region,x.country_code].filter(Boolean).join(", "));
  const categoryLabels=(x.categories||"").split(",").map(slug=>Array.from(category.options).find(o=>o.value===slug)?.textContent).filter(Boolean).map(esc).join(" · ");
  const imageUrl=safeHttpUrl(x.image_url);const image=imageUrl?'<img class="fsg-business-image" loading="lazy" alt="'+name+'" src="'+esc(imageUrl)+'">':"";
  const distance=Number.isFinite(x.distanceKm)?'<small>'+x.distanceKm.toFixed(1)+' '+esc(t.distance)+'</small>':"";
  let hours="";
  if(x.hours_json){try{const h=JSON.parse(x.hours_json);const text=Object.entries(h).map(([day,value])=>day+": "+(typeof value==="string"?value:JSON.stringify(value))).join(" · ");if(text)hours='<p>'+esc(t.hours)+': '+esc(text)+'</p>';}catch{}}
  const verification=x.verification_status==="verified"?t.verified:x.verification_status==="data_provider_listed"?t.provider:x.source_type==="partner"?t.partner:t.unverified;
  const directions=x.latitude!=null&&x.longitude!=null?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(x.latitude+","+x.longitude):"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([x.address_line,x.locality,x.region,x.country_code].filter(Boolean).join(", "));
  const websiteUrl=safeHttpUrl(x.website);const website=websiteUrl?'<a rel="nofollow noopener" target="_blank" href="'+esc(websiteUrl)+'">'+esc(t.visit)+'</a>':"";
  const phone=x.phone?'<a href="tel:'+esc(x.phone)+'">'+esc(t.phone)+': '+esc(x.phone)+'</a>':"";
  const email=x.email?'<a href="mailto:'+esc(x.email)+'">'+esc(t.email)+'</a>':"";
  const map=x.latitude!=null&&x.longitude!=null?'<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+encodeURIComponent(x.latitude)+'&mlon='+encodeURIComponent(x.longitude)+'#map=16/'+encodeURIComponent(x.latitude)+'/'+encodeURIComponent(x.longitude)+'">'+esc(t.map)+'</a>':"";
  const profile=x.public_slug?'<a href="/business/'+encodeURIComponent(x.public_slug)+'/?lang='+lang+'">'+esc(t.profile)+'</a>':"";
  return '<article class="fsg-business-card">'+image+'<div class="fsg-business-top"><h3>'+name+'</h3><span class="fsg-verification">'+esc(verification)+'</span></div><p>'+esc(x.short_description||"")+'</p>'+(categoryLabels?'<p class="fsg-business-categories">'+categoryLabels+'</p>':"")+hours+'<p class="fsg-business-address">'+address+'</p>'+distance+'<div class="fsg-business-actions">'+profile+website+phone+email+map+'<a target="_blank" rel="noopener" href="'+directions+'">'+esc(t.directions)+'</a></div><small>'+esc(t.source)+': '+esc(x.source_name||x.source_type||"—")+(x.source_checked_at?" · "+esc(t.checked)+": "+esc(x.source_checked_at):"")+'</small></article>';
 }).join("");
 if(window.FSGMarketplaceMap)window.FSGMarketplaceMap(items);
}
function renderOffers(items){
 if(!offers)return;
 if(!items.length){offers.innerHTML='<p class="fsg-marketplace-empty">'+esc(t.noOffers)+'</p>';return;}
 offers.innerHTML=items.map(o=>{
  const url=safeHttpUrl(o.offer_url);
  const discount=Number.isFinite(Number(o.discount_percent))?'<strong>'+Number(o.discount_percent)+'% '+esc(t.discount||"")+'</strong>':"";
  const expiry=o.valid_until?'<p>'+esc(t.validUntil)+': '+esc(o.valid_until)+'</p>':"";
  const sponsored=Number(o.sponsored)===1?'<span class="fsg-verification">'+esc(t.sponsored)+'</span>':"";
  const link=url?'<a rel="'+(Number(o.sponsored)===1?"sponsored nofollow noopener":"nofollow noopener")+'" target="_blank" href="'+esc(url)+'">'+esc(t.visit)+'</a>':"";
  return '<article class="fsg-business-card"><div class="fsg-business-top"><h3>'+esc(o.title||"")+'</h3>'+sponsored+'</div><p>'+esc(o.description||"")+'</p><p>'+esc(t.providerName)+': '+esc(o.provider_name||"")+'</p>'+discount+expiry+(o.terms_text?'<p>'+esc(t.terms)+': '+esc(o.terms_text)+'</p>':"")+'<div class="fsg-business-actions">'+link+'</div><small>'+esc(t.checked)+': '+esc(o.evidence_checked_at||"")+'</small></article>';
 }).join("");
}
async function search(){
 const selected=area.value||city.value||country.value;
 const params=new URLSearchParams({lang});
 if(selected)params.set("destinationId",selected);
 if(country.value){const c=countries.find(x=>x.id===country.value);if(c)params.set("countryCode",c.country_code);}
 if(category.value)params.set("category",category.value);
 if(query.value.trim())params.set("q",query.value.trim());
 const areaTerm=(areaText?.value||"").trim()||(area.value?area.options[area.selectedIndex]?.textContent||"":"");if(areaTerm)params.set("area",areaTerm);
 message(status,t.searching);
 results.innerHTML="";
 try{
  let d;
  if((areaText?.value||"").trim()){
   try{
    const countryName=country.value?country.options[country.selectedIndex]?.textContent:"";
    const cityName=city.value?city.options[city.selectedIndex]?.textContent:"";
    const geocoded=await api("/api/marketplace/geocode",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:[areaText.value.trim(),cityName,countryName].filter(Boolean).join(", "),countryCode:params.get("countryCode")||"",lang})});
    if(geocoded.places?.length){const place=geocoded.places[0];d=await api("/api/marketplace/nearby",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({latitude:place.latitude,longitude:place.longitude,radiusKm:Number(radius?.value||25),lang,category:category.value||"",countryCode:params.get("countryCode")||""})});}
    else d=await api("/api/marketplace/search?"+params.toString());
   }catch{d=await api("/api/marketplace/search?"+params.toString());}
  }else d=await api("/api/marketplace/search?"+params.toString());
  renderCards(d.results||[]);message(status,(d.count||0)+" "+t.count);
  const offerParams=new URLSearchParams(params);try{const o=await api("/api/marketplace/offers?"+offerParams.toString());renderOffers(o.offers||[]);}catch{renderOffers([]);}
 }
 catch{message(status,t.loadError,"error");results.innerHTML='<p class="fsg-marketplace-empty">'+esc(t.noData)+'</p>';renderOffers([]);}
}
form.addEventListener("submit",e=>{e.preventDefault();search();});
$("fsg-use-location").addEventListener("click",()=>{
 if(!navigator.geolocation){message(status,t.locationError,"error");return;}
 message(status,t.locationWait);
 navigator.geolocation.getCurrentPosition(async pos=>{
  try{
   const d=await api("/api/marketplace/nearby",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({latitude:pos.coords.latitude,longitude:pos.coords.longitude,radiusKm:Number(radius?.value||25),lang,category:category.value||""})});
   renderCards(d.results||[]);message(status,(d.count||0)+" "+t.count);
  }catch{message(status,t.nearbyError,"error");}
 },err=>message(status,err.code===1?t.locationDenied:t.locationError,"error"),{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
});
async function reloadMarketplaceLanguage(){
 const selector=document.getElementById("language");
 const nextLanguage=(selector?.value||document.documentElement.lang||"en").slice(0,2);
 if(nextLanguage===lang)return;
 lang=copy[nextLanguage]?nextLanguage:"en";
 t=copy[lang];
 const selectedCountry=country.value,selectedCity=city.value,selectedArea=area.value,selectedCategory=category.value;
 setOptions(city,[],t.city);setOptions(area,[],t.area);
 query.placeholder=t.queryHint;if(areaText)areaText.placeholder=t.areaSearchHint;
 const locationButton=$("fsg-use-location");if(locationButton)locationButton.textContent=t.useLocation;
 message(status,t.loading);
 try{
  await Promise.all([loadCategories(),loadCountries()]);
  if(selectedCategory)category.value=selectedCategory;
  if(selectedCountry){
   country.value=selectedCountry;
   await loadChildren(selectedCountry,city,"city",t.city);
   if(selectedCity){city.value=selectedCity;await loadChildren(selectedCity,area,"neighborhood",t.area);}
   if(selectedArea)area.value=selectedArea;
  }
  if(selectedCountry||selectedCategory||query.value.trim()||(areaText?.value||"").trim())await search();
  else message(status,t.manual);
 }catch{message(status,t.loadError,"error");}
}
const languageSelector=document.getElementById("language");
languageSelector?.addEventListener("change",reloadMarketplaceLanguage);
window.addEventListener("fsg:language-changed",reloadMarketplaceLanguage);
(async()=>{message(status,t.loading);try{
 await Promise.all([loadCategories(),loadCountries()]);
 const params=new URLSearchParams(location.search),destination=params.get("destination")||"",searchTerm=params.get("q")||"",countryCode=(params.get("countryCode")||"").toUpperCase(),categorySlug=params.get("category")||"";
 if(countryCode){const match=countries.find(x=>x.country_code===countryCode);if(match){country.value=match.id;await loadChildren(match.id,city,"city",t.city);}}
 if(destination&&areaText)areaText.value=destination;
 if(searchTerm)query.value=searchTerm;
 if(categorySlug)category.value=categorySlug;
 if(destination||searchTerm||categorySlug)await search();else message(status,t.manual);
 }catch{message(status,t.loadError,"error");}})();
})();