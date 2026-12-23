/* FLYSMARTGLOBAL Destination Local Time
 * Uses the browser's IANA time-zone database via Intl; no location tracking or external API.
 * Only displays a city clock when the entered destination matches a curated city alias.
 */
(function(){
"use strict";
const root=document.getElementById("fsg-destination-discovery");
if(!root)return;
const lang=document.getElementById("language");
const zones=[
 {zone:"America/Mexico_City",names:["mexico city","ciudad de mexico","ciudad de méxico","cdmx","mexico","méxico"]},
 {zone:"America/Cancun",names:["cancun","cancún","playa del carmen","tulum","quintana roo"]},
 {zone:"America/Tijuana",names:["tijuana","baja california"]},
 {zone:"America/Monterrey",names:["monterrey"]},
 {zone:"America/Chihuahua",names:["chihuahua"]},
 {zone:"America/Merida",names:["merida","mérida","yucatan","yucatán"]},
 {zone:"America/New_York",names:["new york","new york city","miami","boston","washington dc","washington d c","orlando","atlanta"]},
 {zone:"America/Chicago",names:["chicago","dallas","houston","austin","new orleans"]},
 {zone:"America/Denver",names:["denver","salt lake city"]},
 {zone:"America/Los_Angeles",names:["los angeles","san francisco","seattle","las vegas","san diego","portland"]},
 {zone:"America/Toronto",names:["toronto","ottawa","montreal","montréal"]},
 {zone:"America/Vancouver",names:["vancouver"]},
 {zone:"America/Sao_Paulo",names:["sao paulo","são paulo","rio de janeiro","brasilia","brasília"]},
 {zone:"America/Bogota",names:["bogota","bogotá","medellin","medellín","cartagena"]},
 {zone:"America/Lima",names:["lima","cusco","cuzco"]},
 {zone:"America/Santiago",names:["santiago","chile"]},
 {zone:"America/Argentina/Buenos_Aires",names:["buenos aires","argentina"]},
 {zone:"Europe/London",names:["london","united kingdom","uk","england","scotland"]},
 {zone:"Europe/Paris",names:["paris","france","lyon","nice"]},
 {zone:"Europe/Madrid",names:["madrid","barcelona","spain","españa","españa"]},
 {zone:"Europe/Rome",names:["rome","roma","italy","italia","milan","milano"]},
 {zone:"Europe/Berlin",names:["berlin","germany","munich","munich"]},
 {zone:"Europe/Amsterdam",names:["amsterdam","netherlands"]},
 {zone:"Europe/Lisbon",names:["lisbon","porto","portugal"]},
 {zone:"Europe/Athens",names:["athens","greece"]},
 {zone:"Europe/Istanbul",names:["istanbul","turkey","türkiye"]},
 {zone:"Africa/Cairo",names:["cairo","egypt"]},
 {zone:"Africa/Johannesburg",names:["johannesburg","cape town","south africa"]},
 {zone:"Asia/Dubai",names:["dubai","abu dhabi","united arab emirates","uae"]},
 {zone:"Asia/Kolkata",names:["delhi","new delhi","mumbai","india","goa"]},
 {zone:"Asia/Bangkok",names:["bangkok","phuket","chiang mai","thailand"]},
 {zone:"Asia/Singapore",names:["singapore"]},
 {zone:"Asia/Ho_Chi_Minh",names:["ho chi minh city","ho chi minh","saigon","sai gon","sài gòn","hanoi","ha noi","hà nội","da nang","đà nẵng","hoi an","hội an","vietnam","viet nam","việt nam"]},
 {zone:"Asia/Manila",names:["manila","philippines"]},
 {zone:"Asia/Jakarta",names:["jakarta","bali","ubud","indonesia"]},
 {zone:"Asia/Kuala_Lumpur",names:["kuala lumpur","malaysia"]},
 {zone:"Asia/Hong_Kong",names:["hong kong"]},
 {zone:"Asia/Shanghai",names:["shanghai","beijing","china","pekin"]},
 {zone:"Asia/Tokyo",names:["tokyo","osaka","kyoto","japan","japon"]},
 {zone:"Asia/Seoul",names:["seoul","busan","south korea"]},
 {zone:"Australia/Sydney",names:["sydney","canberra"]},
 {zone:"Australia/Melbourne",names:["melbourne"]},
 {zone:"Australia/Brisbane",names:["brisbane"]},
 {zone:"Pacific/Auckland",names:["auckland","wellington","new zealand"]}
];
const words={
 en:{title:"Local time at your destination",intro:"Check the destination's local clock before arranging airport pickups, calls or activities.",unknown:"We couldn't reliably identify a time zone from that destination name. Enter a specific city (not only a country) for a more accurate local clock.",time:"Local date and time",zone:"IANA time zone",source:"Time-zone rules are supplied by the browser's IANA time-zone database. Daylight-saving changes are applied automatically when supported.",updated:"Updates automatically."},
 es:{title:"Hora local en tu destino",intro:"Consulta la hora local antes de coordinar traslados, llamadas o actividades.",unknown:"No pudimos identificar con fiabilidad la zona horaria. Escribe una ciudad concreta (no solo el país) para obtener una hora local más precisa.",time:"Fecha y hora local",zone:"Zona horaria IANA",source:"Las reglas horarias proceden de la base IANA del navegador. Los cambios de horario estacional se aplican automáticamente cuando están disponibles.",updated:"Se actualiza automáticamente."},
 vi:{title:"Giờ địa phương tại điểm đến",intro:"Kiểm tra giờ địa phương trước khi hẹn xe sân bay, gọi điện hoặc đặt hoạt động.",unknown:"Chưa thể xác định chính xác múi giờ từ tên điểm đến này. Hãy nhập tên thành phố cụ thể (không chỉ tên quốc gia) để xem giờ chính xác hơn.",time:"Ngày và giờ địa phương",zone:"Múi giờ IANA",source:"Quy tắc múi giờ được lấy từ cơ sở dữ liệu IANA trong trình duyệt. Tự áp dụng thay đổi giờ mùa hè khi được hỗ trợ.",updated:"Tự động cập nhật."}
};
const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const text=()=>words[lang&&words[lang.value]?lang.value:"en"];
let selected="";
let panel=document.createElement("section");
panel.id="fsg-destination-local-time";
panel.setAttribute("aria-live","polite");
panel.style.cssText="margin:18px 0;padding:18px;border:1px solid #dce5f0;border-radius:14px;background:#f7faff";
root.appendChild(panel);
function match(value){
 const q=normalize(value);
 if(!q)return null;
 return zones.find(item=>item.names.some(name=>{const n=normalize(name);return q===n||(" "+q+" ").includes(" "+n+" ");}))||null;
}
function render(){
 const t=text(),found=match(selected);
 panel.replaceChildren();
 const heading=document.createElement("h3");heading.textContent=t.title;heading.style.margin="0 0 7px";
 const intro=document.createElement("p");intro.textContent=t.intro;intro.style.cssText="margin:0 0 12px;color:#637187;font-size:13px;line-height:1.6";
 panel.append(heading,intro);
 if(!found){const msg=document.createElement("p");msg.textContent=t.unknown;msg.style.cssText="margin:0;color:#637187;font-size:13px;line-height:1.6";panel.appendChild(msg);return;}
 const now=new Date();
 const locale=lang&&lang.value==="vi"?"vi-VN":lang&&lang.value==="es"?"es-MX":"en-US";
 const time=document.createElement("div");time.style.cssText="font-size:clamp(22px,4vw,30px);font-weight:800;color:#10233f;margin:5px 0";
 const date=document.createElement("div");date.style.cssText="font-size:14px;color:#33445d;margin-bottom:10px";
 const zone=document.createElement("div");zone.style.cssText="font-size:12px;color:#637187;overflow-wrap:anywhere";
 const foot=document.createElement("p");foot.textContent=t.source+" "+t.updated;foot.style.cssText="font-size:11px;color:#637187;line-height:1.5;margin:10px 0 0";
 try{
  time.textContent=new Intl.DateTimeFormat(locale,{timeZone:found.zone,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:locale==="en-US"}).format(now);
  date.textContent=t.time+": "+new Intl.DateTimeFormat(locale,{timeZone:found.zone,weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(now);
  zone.textContent=t.zone+": "+found.zone;
 }catch(_){time.textContent=t.unknown;}
 panel.append(time,date,zone,foot);
}
window.addEventListener("fsg:destination-selected",event=>{selected=event.detail&&event.detail.destination||"";render();});
lang?.addEventListener("change",render);
const shared=new URLSearchParams(location.search).get("destination");
if(shared)selected=shared;
render();
window.setInterval(()=>{if(selected&&match(selected))render();},15000);
})();