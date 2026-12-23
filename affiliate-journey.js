/* FLYSMARTGLOBAL verified affiliate journeys.
   Only existing tracked partner URLs are actionable. Never substitute ordinary
   provider URLs or application pages for commission-tracked links. */
(function(){
"use strict";
const langEl=document.getElementById("language");
const copy={
en:{label:"BOOK WITH OUR PARTNERS",visit:"Continue to partner",note:"The partner handles pricing, availability, booking and service delivery.",pending:"A verified FLYSMARTGLOBAL affiliate tracking link is not connected yet.",hotels:"Accommodation",cars:"Car rental",transfers:"Airport transfers",tours:"Tours & experiences",esim:"Travel eSIM",flights:"Flights",insurance:"Travel insurance",rides:"Ride services",currency:"Currency & money services"},
es:{label:"RESERVA CON NUESTROS SOCIOS",visit:"Ir al socio",note:"El socio gestiona los precios, la disponibilidad, las reservas y el servicio.",pending:"Todavía no hay un enlace de afiliado verificado de FLYSMARTGLOBAL.",hotels:"Alojamiento",cars:"Alquiler de coches",transfers:"Traslados al aeropuerto",tours:"Tours y experiencias",esim:"eSIM de viaje",flights:"Vuelos",insurance:"Seguro de viaje",rides:"Transporte urbano",currency:"Divisas y transferencias"},
vi:{label:"ĐẶT DỊCH VỤ QUA ĐỐI TÁC",visit:"Đến dịch vụ đối tác",note:"Đối tác trực tiếp phụ trách giá, tình trạng, đặt dịch vụ và cung cấp dịch vụ.",pending:"FLYSMARTGLOBAL chưa kết nối link affiliate tracking đã xác minh cho mục này.",hotels:"Khách sạn & lưu trú",cars:"Thuê xe",transfers:"Đưa đón sân bay",tours:"Tour & trải nghiệm",esim:"eSIM du lịch",flights:"Vé máy bay",insurance:"Bảo hiểm du lịch",rides:"Dịch vụ xe",currency:"Đổi tiền & chuyển tiền"}
};
const groups=[
{id:"cars",title:"cars",partners:[{name:"Localrent",url:"https://localrent.tpo.li/5xKPxf9s",domain:"localrent.com",desc:{en:"Explore rental cars in destinations worldwide.",es:"Encuentra coches de alquiler en destinos de todo el mundo.",vi:"Tìm xe thuê tại các điểm đến trên toàn thế giới."}}]},
{id:"transfers",title:"transfers",partners:[{name:"Kiwitaxi",url:"https://kiwitaxi.tpo.li/2Fze38Lu",domain:"kiwitaxi.com",desc:{en:"Arrange airport pickups and private transfers.",es:"Organiza recogidas en el aeropuerto y traslados privados.",vi:"Đặt xe đón sân bay và đưa đón riêng."}}]},
{id:"tours",title:"tours",partners:[
{name:"Klook",url:"https://klook.tpo.li/J6j8f2SN",domain:"klook.com",desc:{en:"Discover activities, attractions and local experiences.",es:"Descubre actividades, atracciones y experiencias locales.",vi:"Khám phá hoạt động, điểm tham quan và trải nghiệm địa phương."}},
{name:"KKday",url:"https://kkday.tpo.li/57Qm6Uso",domain:"kkday.com",desc:{en:"Find tours and destination activities.",es:"Encuentra tours y actividades en tu destino.",vi:"Tìm tour và hoạt động tại điểm đến."}},
{name:"Tiqets",url:"https://tiqets.tpo.li/gIrl6alA",domain:"tiqets.com",desc:{en:"Explore attraction tickets and cultural experiences.",es:"Explora entradas a atracciones y experiencias culturales.",vi:"Tìm vé tham quan và trải nghiệm văn hóa."}}]},
{id:"esim",title:"esim",partners:[{name:"Airalo",url:"https://airalo.tpo.li/FzRR9rih",domain:"airalo.com",desc:{en:"Check eSIM data plans for your destination.",es:"Consulta planes de datos eSIM para tu destino.",vi:"Xem gói dữ liệu eSIM cho điểm đến."}}]}
];
function language(){return copy[langEl&&copy[langEl.value]?langEl.value:"en"];}
function addStyles(){if(document.getElementById("fsg-affiliate-journey-style"))return;const s=document.createElement("style");s.id="fsg-affiliate-journey-style";s.textContent=".fsg-affiliate-journey{margin:16px 0 24px;padding:18px;border:1px solid #dce7f5;border-radius:16px;background:linear-gradient(135deg,#fff,#f4f8ff)}.fsg-affiliate-journey h3{margin:0 0 12px;color:#10233f;font-size:14px;letter-spacing:.6px}.fsg-aj-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.fsg-aj-item{display:flex;align-items:center;gap:12px;min-width:0;padding:13px;border:1px solid #e1e9f3;border-radius:13px;background:#fff}.fsg-aj-item img{width:42px;height:42px;flex:0 0 42px;object-fit:contain;border-radius:10px;background:#f4f7fb}.fsg-aj-logo-fallback{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:10px;background:#eaf3ff;color:#1769e0;font-weight:900;font-size:18px}.fsg-aj-copy{min-width:0;flex:1}.fsg-aj-copy strong{display:block;color:#10233f;font-size:14px}.fsg-aj-copy p{margin:4px 0 0;color:#64748b;font-size:12px;line-height:1.45}.fsg-aj-item a{display:inline-block;margin-top:7px;color:#1769e0;font-size:12px;font-weight:800;text-decoration:none}.fsg-aj-pending{margin:14px 0 0;color:#64748b;font-size:12px;line-height:1.5}.fsg-aj-note{margin:12px 0 0;color:#64748b;font-size:11px;line-height:1.5}@media(max-width:600px){.fsg-affiliate-journey{padding:14px}.fsg-aj-grid{grid-template-columns:1fr}.fsg-aj-item{align-items:flex-start}}";document.head.appendChild(s);}
function render(){
addStyles();const t=language();
groups.forEach(g=>{const host=document.getElementById(g.id);if(!host||host.querySelector(".fsg-affiliate-journey"))return;
const box=document.createElement("div");box.className="fsg-affiliate-journey";
const h=document.createElement("h3");h.textContent=t.label+" · "+t[g.title];box.appendChild(h);
const grid=document.createElement("div");grid.className="fsg-aj-grid";
g.partners.forEach(p=>{const item=document.createElement("article");item.className="fsg-aj-item";
const img=document.createElement("img");img.src="https://www.google.com/s2/favicons?domain="+encodeURIComponent(p.domain)+"&sz=128";img.alt=p.name+" logo";img.loading="lazy";img.onerror=function(){this.style.display="none";const fallback=document.createElement("span");fallback.className="fsg-aj-logo-fallback";fallback.textContent=p.name.replace(/[^A-Za-z0-9]/g,"").slice(0,1).toUpperCase()||"P";this.parentNode.insertBefore(fallback,this.nextSibling);};
const body=document.createElement("div");body.className="fsg-aj-copy";const name=document.createElement("strong");name.textContent=p.name;const desc=document.createElement("p");desc.textContent=p.desc[t]||p.desc.en;
const a=document.createElement("a");a.href=p.url;a.target="_blank";a.rel="sponsored nofollow noopener";a.dataset.fsgProvider=p.name;a.dataset.fsgCategory=g.id;a.textContent=t.visit;
body.append(name,desc,a);item.append(img,body);grid.appendChild(item);});
box.appendChild(grid);const note=document.createElement("p");note.className="fsg-aj-note";note.textContent=t.note;box.appendChild(note);host.insertBefore(box,host.firstChild);
});
/* Remove the misleading KKday accommodation link: it is a tours/activities link,
   not a verified hotel-booking affiliate integration. */
const hotel=document.getElementById("hotelLink");if(hotel){const p=hotel.parentElement;if(p)p.remove();}
const stay=document.getElementById("fsg-dd-stay-button");if(stay){stay.removeAttribute("href");stay.hidden=true;}
/* Never present untracked service categories as commission-enabled partners. */
["rideStatus","insuranceStatus","hotelStatus","stayStatus"].forEach(id=>{const n=document.getElementById(id);if(n){n.textContent=t.pending;n.classList.add("fsg-aj-pending");}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render);else render();
if(langEl)langEl.addEventListener("change",()=>{document.querySelectorAll(".fsg-affiliate-journey").forEach(n=>n.remove());render();});
})();
