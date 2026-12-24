/* FLYSMARTGLOBAL Destination Discovery & Social Sharing
   Uses only approved FSG affiliate URLs already present in the project.
   Flight-search widgets are third-party embeds; this module does not read their private form/results.
*/
(function(){
"use strict";
const root=document.getElementById("fsg-destination-discovery");
if(!root)return;
const langEl=document.getElementById("language");
const copy={
en:{eyebrow:"YOUR DESTINATION, UNLOCKED",title:"What would you like to explore?",intro:"After searching for your flight, enter your arrival destination to discover tours, attractions, local transport and travel essentials.",label:"Where are you going?",placeholder:"Enter a city or country — e.g. Vietnam",search:"Explore this destination",note:"Partner links open provider websites; you may need to search for your destination there. Prices, availability and booking are confirmed by each provider.",tours:"Tours & experiences",toursText:"Browse local activities, guided tours and attraction tickets.",transport:"Airport transfers & local transport",transportText:"Compare ground transport options for your arrival.",stay:"Places to stay",stayText:"Explore accommodation options from travel partners. Airbnb affiliate tracking is not active for FLYSMARTGLOBAL.",esim:"Travel eSIM",esimText:"Check mobile data options before you arrive.",go:"Explore partner",share:"Share this destination",copy:"Copy link",copied:"Link copied",empty:"Enter a destination to build your discovery guide.",disclosure:"Affiliate disclosure: FLYSMARTGLOBAL may earn a commission from eligible partner links at no extra cost to you. Provider terms apply.",safety:"Share public destination information only. Never share booking references, passport details, live location, payment information or private contact details. Sharing is manual; FLYSMARTGLOBAL never posts automatically or asks for social-media passwords.",saveToWorld:"Save to My World",savedToWorld:"Saved to My World.",duplicateInWorld:"This destination is already in My World.",saveFailed:"Could not save this destination. Please try again.",openMyWorld:"Open My World collection"},
es:{eyebrow:"DESCUBRE TU DESTINO",title:"¿Qué te gustaría explorar?",intro:"Después de buscar tu vuelo, escribe el destino de llegada para descubrir tours, atracciones, transporte local y servicios de viaje.",label:"¿Adónde viajas?",placeholder:"Escribe una ciudad o país — por ejemplo, Vietnam",search:"Explorar este destino",note:"Los enlaces abren sitios de socios; puede que debas buscar allí tu destino. Cada proveedor confirma precios, disponibilidad y reservas.",tours:"Tours y experiencias",toursText:"Descubre actividades locales, visitas guiadas y entradas a atracciones.",transport:"Traslados y transporte local",transportText:"Compara opciones de transporte para tu llegada.",stay:"Alojamientos",stayText:"Explora alojamientos de socios de viaje. El seguimiento de afiliados de Airbnb no está activo en FLYSMARTGLOBAL.",esim:"eSIM de viaje",esimText:"Consulta opciones de datos móviles antes de llegar.",go:"Ver socio",share:"Compartir este destino",copy:"Copiar enlace",copied:"Enlace copiado",empty:"Escribe un destino para crear tu guía.",disclosure:"Aviso de afiliación: FLYSMARTGLOBAL puede recibir una comisión por enlaces elegibles sin coste adicional. Se aplican las condiciones del proveedor.",safety:"Comparte solo información pública del destino. No compartas referencias de reserva, datos del pasaporte, ubicación en tiempo real, datos de pago ni contactos privados. El uso compartido es manual; FLYSMARTGLOBAL no publica automáticamente ni solicita contraseñas de redes sociales.",saveToWorld:"Guardar en Mi mundo",savedToWorld:"Guardado en Mi mundo.",duplicateInWorld:"Este destino ya está en Mi mundo.",saveFailed:"No se pudo guardar este destino. Inténtalo de nuevo.",openMyWorld:"Abrir la colección Mi mundo"},
vi:{eyebrow:"KHÁM PHÁ ĐIỂM ĐẾN",title:"Bạn muốn khám phá điều gì?",intro:"Sau khi tìm chuyến bay, hãy nhập điểm đến để khám phá tour, điểm tham quan, phương tiện địa phương và dịch vụ du lịch.",label:"Bạn sẽ đến đâu?",placeholder:"Nhập thành phố hoặc quốc gia — ví dụ: Việt Nam",search:"Khám phá điểm đến",note:"Liên kết sẽ mở website đối tác; bạn có thể cần tìm lại điểm đến trên website đó. Nhà cung cấp xác nhận giá, tình trạng và việc đặt dịch vụ.",tours:"Tour & trải nghiệm",toursText:"Tìm hoạt động địa phương, tour có hướng dẫn và vé tham quan.",transport:"Đưa đón sân bay & di chuyển",transportText:"So sánh phương tiện di chuyển khi bạn đến nơi.",stay:"Nơi lưu trú",stayText:"Khám phá chỗ ở từ các đối tác du lịch. FLYSMARTGLOBAL hiện chưa có link affiliate Airbnb được kích hoạt.",esim:"eSIM du lịch",esimText:"Kiểm tra các gói dữ liệu di động trước khi đến.",go:"Khám phá đối tác",share:"Chia sẻ điểm đến",copy:"Sao chép liên kết",copied:"Đã sao chép liên kết",empty:"Nhập điểm đến để tạo hướng dẫn khám phá.",disclosure:"Thông báo affiliate: FLYSMARTGLOBAL có thể nhận hoa hồng từ liên kết đối tác đủ điều kiện mà không tăng chi phí của bạn. Điều khoản của nhà cung cấp được áp dụng.",safety:"Chỉ chia sẻ thông tin điểm đến công khai. Không chia sẻ mã đặt chỗ, hộ chiếu, vị trí trực tiếp, thông tin thanh toán hoặc liên hệ riêng tư. Việc chia sẻ do bạn chủ động thực hiện; FLYSMARTGLOBAL không tự đăng bài và không yêu cầu mật khẩu mạng xã hội.",saveToWorld:"Lưu vào Thế giới của tôi",savedToWorld:"Đã lưu vào Thế giới của tôi.",duplicateInWorld:"Điểm đến này đã có trong Thế giới của tôi.",saveFailed:"Không thể lưu điểm đến. Vui lòng thử lại.",openMyWorld:"Mở bộ sưu tập Thế giới của tôi"}
};

const visualCopy={
 en:{flightTitle:"Your journey starts here",flightText:"Explore flight options and discover more at every destination.",heroKicker:"TRAVEL INSPIRATION",heroTitle:"Discover more beyond the flight",heroText:"Find experiences, places to stay and essentials for your journey.",fxKicker:"TRAVEL SMARTER",altTours:"Colorful historic destination and local experiences",altTransport:"Airport transfer vehicle ready for travelers",altStay:"Welcoming hotel and accommodation",altEsim:"Smartphone for travel connectivity",altCurrency:"International currency for travel budgeting"},
 es:{flightTitle:"Tu viaje comienza aquí",flightText:"Explora vuelos y descubre más en cada destino.",heroKicker:"INSPIRACIÓN PARA VIAJAR",heroTitle:"Descubre mucho más que tu vuelo",heroText:"Encuentra experiencias, alojamientos y servicios esenciales para tu viaje.",fxKicker:"VIAJA CON INTELIGENCIA",altTours:"Destino histórico lleno de color y experiencias locales",altTransport:"Vehículo de traslado al aeropuerto para viajeros",altStay:"Hotel acogedor y alojamiento",altEsim:"Teléfono inteligente para mantenerte conectado al viajar",altCurrency:"Monedas internacionales para planificar tu viaje"},
 vi:{flightTitle:"Hành trình của bạn bắt đầu từ đây",flightText:"Khám phá chuyến bay và nhiều trải nghiệm tại mỗi điểm đến.",heroKicker:"CẢM HỨNG DU LỊCH",heroTitle:"Khám phá nhiều hơn sau chuyến bay",heroText:"Tìm tour, nơi lưu trú và các dịch vụ cần thiết cho hành trình.",fxKicker:"DU LỊCH THÔNG MINH",altTours:"Điểm đến cổ kính đầy màu sắc và trải nghiệm địa phương",altTransport:"Xe đưa đón sân bay dành cho du khách",altStay:"Khách sạn và không gian lưu trú tiện nghi",altEsim:"Điện thoại thông minh giúp kết nối khi du lịch",altCurrency:"Tiền tệ quốc tế phục vụ lập ngân sách du lịch"}
};

const partners=[
 {id:"tours",url:"https://klook.tpo.li/J6j8f2SN",name:"Klook"},
 {id:"tours",url:"https://kkday.tpo.li/57Qm6Uso",name:"KKday"},
 {id:"tours",url:"https://tiqets.tpo.li/gIrl6alA",name:"Tiqets"},
 {id:"transport",url:"https://kiwitaxi.tpo.li/2Fze38Lu",name:"Kiwitaxi"},
 {id:"transport",url:"https://localrent.tpo.li/5xKPxf9s",name:"Localrent"},
 {id:"esim",url:"https://airalo.tpo.li/FzRR9rih",name:"Airalo"},
 {id:"stay",url:"https://kkday.tpo.li/57Qm6Uso",name:"KKday"}
];
const el=id=>root.querySelector("#"+id);
function currentLang(){return langEl&&copy[langEl.value]?langEl.value:"en";}
function safeText(v){return String(v||"").replace(/[<>]/g,"").trim().slice(0,100);}
function render(){
 const t=copy[currentLang()],v=visualCopy[currentLang()];
 const visualText={ "fsg-flight-visual-title":v.flightTitle,"fsg-flight-visual-text":v.flightText,"fsg-dd-hero-kicker":v.heroKicker,"fsg-dd-hero-title":v.heroTitle,"fsg-dd-hero-text":v.heroText,"fsg-fx-kicker":v.fxKicker };
 Object.keys(visualText).forEach(id=>{const n=document.getElementById(id);if(n)n.textContent=visualText[id];});
 [["fsg-dd-tours-image",v.altTours],["fsg-dd-transport-image",v.altTransport],["fsg-dd-stay-image",v.altStay],["fsg-dd-esim-image",v.altEsim],["fsg-fx-image",v.altCurrency]].forEach(([id,alt])=>{const n=document.getElementById(id);if(n)n.alt=alt;});
 ["eyebrow","title","intro","label","search","note","share","copy","disclosure","safety"].forEach(k=>{const n=el("fsg-dd-"+k);if(n)n.textContent=t[k];});
 const saveWorldButton=el("fsg-dd-save-world");if(saveWorldButton)saveWorldButton.textContent=t.saveToWorld;
 const openWorldButton=document.getElementById("fsg-open-my-world-discovery");if(openWorldButton)openWorldButton.textContent=t.openMyWorld;
 const input=el("fsg-dd-input");if(input)input.placeholder=t.placeholder;
 // Translate the empty state when the language changes, but preserve active results.
 const result=el("fsg-dd-result");
 if(result && !safeText(input&&input.value))result.textContent=t.empty;
 ["tours","transport","stay","esim"].forEach(k=>{
  const a=el("fsg-dd-"+k+"-title"),b=el("fsg-dd-"+k+"-text"),btn=el("fsg-dd-"+k+"-button");
  if(a)a.textContent=t[k];if(b)b.textContent=t[k+"Text"];if(btn){btn.textContent=t.go;const partner=linkFor(k);if(partner){btn.href=partner.url;btn.target="_self";btn.rel="sponsored nofollow";}}
 });
}
function linkFor(id){return partners.find(p=>p.id===id);}
let destinationResolveSequence=0;
const destinationGeoCache=new Map();
async function resolveDestination(destination){
 const key=destination.toLocaleLowerCase();
 const saved=destinationGeoCache.get(key);
 if(saved&&Date.now()-saved.savedAt<21600000)return saved.place;
 try{
  const parts=destination.split(",").map(x=>x.trim()).filter(Boolean);
  const query=parts[0]||destination,qualifier=parts.slice(1).join(" ").toLocaleLowerCase();
  const url=new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search=new URLSearchParams({name:query,count:"10",language:currentLang(),format:"json"}).toString();
  const response=await fetch(url.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw new Error("Destination geocoding unavailable");
  const data=await response.json(),matches=Array.isArray(data.results)?data.results:[];
  const place=qualifier?(matches.find(x=>[x.country,x.admin1].filter(Boolean).join(" ").toLocaleLowerCase().includes(qualifier))||matches[0]):matches[0];
  const result=place?{destination,latitude:Number(place.latitude),longitude:Number(place.longitude),countryCode:String(place.country_code||"").toUpperCase(),timezone:String(place.timezone||"")}:{destination};
  destinationGeoCache.set(key,{place:result,savedAt:Date.now()});
  return result;
 }catch{return {destination};}
}
function build(){
 const t=copy[currentLang()], destination=safeText(el("fsg-dd-input").value);
 if(!destination){el("fsg-dd-result").textContent=t.empty;return;}
 el("fsg-dd-result").textContent=destination;
 const saveButton=el("fsg-dd-save-world"),saveStatus=el("fsg-dd-save-world-status");
 if(saveButton)saveButton.hidden=false;
 if(saveStatus)saveStatus.textContent="";
 refreshShareLinks();
 const sequence=++destinationResolveSequence;
 resolveDestination(destination).then(place=>{
  if(sequence!==destinationResolveSequence)return;
  window.dispatchEvent(new CustomEvent("fsg:destination-selected",{detail:place}));
 });
 ["tours","transport","stay","esim"].forEach(id=>{
  const p=linkFor(id),a=el("fsg-dd-"+id+"-button");
  if(a&&p){a.href=p.url;a.target="_self";a.rel="sponsored nofollow";a.textContent=t.go+" · "+p.name;}
 });
}
function shareDetails(){
 const destination=safeText(el("fsg-dd-input").value)||new URLSearchParams(location.search).get("destination")||"";
 const page=location.origin+location.pathname+(destination?"?destination="+encodeURIComponent(destination):"");
 const prefix=currentLang()==="vi"?"Khám phá ":currentLang()==="es"?"Descubre ":"Explore ";
 const shareText=destination?prefix+destination+" with FLYSMARTGLOBAL":"Explore destinations with FLYSMARTGLOBAL";
 return {page,shareText};
}
function refreshShareLinks(){
 const {page,shareText}=shareDetails(),u=encodeURIComponent(page),q=encodeURIComponent(shareText);
 const fb=el("fsg-dd-facebook"),wa=el("fsg-dd-whatsapp"),tg=el("fsg-dd-telegram"),pin=el("fsg-dd-pinterest"),li=el("fsg-dd-linkedin"),native=el("fsg-dd-native");
 if(fb)fb.href="https://www.facebook.com/sharer/sharer.php?u="+u;
 if(wa)wa.href="https://wa.me/?text="+q+"%20"+u;
 if(tg)tg.href="https://t.me/share/url?url="+u+"&text="+q;
 if(pin)pin.href="https://www.pinterest.com/pin/create/button/?url="+u+"&description="+q;
 if(li)li.href="https://www.linkedin.com/sharing/share-offsite/?url="+u;
 if(native)native.onclick=async()=>{if(navigator.share){try{await navigator.share({title:"FLYSMARTGLOBAL",text:shareText,url:page});}catch(_){}}else if(copyBtn){copyBtn.click();}};
}
const form=el("fsg-dd-form");
if(form)form.addEventListener("submit",e=>{e.preventDefault();build();});
const copyBtn=el("fsg-dd-copy");
function showCopyFallback(url){
 let panel=el("fsg-dd-copy-fallback");
 if(!panel){panel=document.createElement("div");panel.id="fsg-dd-copy-fallback";panel.style.cssText="margin-top:10px;padding:12px;border:1px solid #b9c9dc;border-radius:10px;background:#fff";const label=document.createElement("label");label.textContent=currentLang()==="vi"?"Giữ vào ô bên dưới để sao chép liên kết:":currentLang()==="es"?"Mantén pulsado el campo para copiar el enlace:":"Press and hold the field below to copy the link:";label.style.cssText="display:block;font-size:13px;font-weight:700;margin-bottom:7px";const field=document.createElement("input");field.id="fsg-dd-copy-fallback-input";field.type="text";field.readOnly=true;field.autocomplete="off";field.style.cssText="width:100%;box-sizing:border-box;padding:11px;border:1px solid #ccd8e7;border-radius:8px;font-size:13px";panel.append(label,field);const share=root.querySelector(".fsg-dd-share");if(share)share.appendChild(panel);}
 const field=el("fsg-dd-copy-fallback-input");if(field){field.value=url;field.focus();field.select();}
}
if(copyBtn)copyBtn.addEventListener("click",async()=>{
 const t=copy[currentLang()],details=shareDetails();
 try{
  if(!navigator.clipboard||!navigator.clipboard.writeText)throw new Error("clipboard unavailable");
  await navigator.clipboard.writeText(details.page);
  copyBtn.textContent=t.copied;
  const panel=el("fsg-dd-copy-fallback");if(panel)panel.remove();
  setTimeout(()=>{copyBtn.textContent=copy[currentLang()].copy;},2200);
 }catch(_){showCopyFallback(details.page);}
});
const destinationInput=el("fsg-dd-input");
const saveWorldButton=el("fsg-dd-save-world"),saveWorldStatus=el("fsg-dd-save-world-status");
let pendingSaveDestination="";
if(saveWorldButton)saveWorldButton.addEventListener("click",()=>{
 const destination=safeText(destinationInput&&destinationInput.value);
 if(!destination)return;
 pendingSaveDestination=destination;
 if(saveWorldStatus)saveWorldStatus.textContent="";
 document.dispatchEvent(new CustomEvent("fsg:save-destination-to-world",{detail:{destination}}));
});
document.addEventListener("fsg:destination-saved-to-world",event=>{
 const result=event.detail||{};
 if(!pendingSaveDestination||result.destination!==pendingSaveDestination)return;
 const t=copy[currentLang()];
 if(saveWorldStatus)saveWorldStatus.textContent=result.ok?t.savedToWorld:result.duplicate?t.duplicateInWorld:t.saveFailed;
});
if(destinationInput)destinationInput.addEventListener("input",()=>{
 refreshShareLinks();
 if(saveWorldButton)saveWorldButton.hidden=!safeText(destinationInput.value);
 if(saveWorldStatus)saveWorldStatus.textContent="";
});
if(langEl)langEl.addEventListener("change",()=>{render();refreshShareLinks();if(safeText(el("fsg-dd-input").value))build();});
window.addEventListener("fsg:language-changed",()=>{render();if(safeText(el("fsg-dd-input").value))build();});
const params=new URLSearchParams(location.search);const dest=params.get("destination");if(dest)el("fsg-dd-input").value=dest;
render();refreshShareLinks();if(dest)build();
})();