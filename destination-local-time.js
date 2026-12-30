/* FLYSMARTGLOBAL Destination Local Time
 * Resolves any searchable destination through geocoding, then determines its IANA
 * time zone from geographic coordinates. Destination text and coordinates stay in
 * this page session; requests go to OpenStreetMap Nominatim and TimeAPI.io.
 */
(function(){
"use strict";
const root=document.getElementById("fsg-destination-discovery");
if(!root)return;
const lang=document.getElementById("language");
const words={
 en:{title:"Local time at your destination",intro:"Check the destination's local clock before arranging airport pickups, calls or activities.",searching:"Finding the destination and its time zone…",unknown:"We couldn't identify that destination. Try a city and country, for example “Kyoto, Japan”.",error:"The time service is temporarily unavailable. Please try again shortly.",time:"Local date and time",zone:"Time zone",source:"Time zone is determined from the destination's map coordinates. Daylight-saving rules are applied automatically.",updated:"Clock updates automatically."},
 es:{title:"Hora local en tu destino",intro:"Consulta la hora local antes de coordinar traslados, llamadas o actividades.",searching:"Buscando el destino y su zona horaria…",unknown:"No pudimos identificar ese destino. Prueba con una ciudad y un país, por ejemplo «Kioto, Japón».",error:"El servicio horario no está disponible temporalmente. Inténtalo de nuevo.",time:"Fecha y hora local",zone:"Zona horaria",source:"La zona horaria se determina mediante las coordenadas del destino. Los cambios estacionales se aplican automáticamente.",updated:"El reloj se actualiza automáticamente."},
 vi:{title:"Giờ địa phương tại điểm đến",intro:"Kiểm tra giờ địa phương trước khi hẹn xe sân bay, gọi điện hoặc đặt hoạt động.",searching:"Đang tìm điểm đến và xác định múi giờ…",unknown:"Không tìm thấy địa điểm. Hãy nhập thành phố kèm quốc gia, ví dụ “Kyoto, Nhật Bản”.",error:"Dịch vụ múi giờ tạm thời không khả dụng. Vui lòng thử lại sau.",time:"Ngày và giờ địa phương",zone:"Múi giờ",source:"Múi giờ được xác định từ tọa độ bản đồ của điểm đến. Quy tắc giờ mùa hè được tự động áp dụng.",updated:"Đồng hồ tự động cập nhật."}
};
const FORMAT_LOCALES={en:"en-US",es:"es-MX",vi:"vi-VN",de:"de-DE",fr:"fr-FR","zh-cn":"zh-CN","zh-tw":"zh-TW",ja:"ja-JP",ko:"ko-KR",it:"it-IT",pt:"pt-PT",ru:"ru-RU",ar:"ar",th:"th-TH",id:"id-ID"};
const selectedLanguage=()=>{const code=String(lang&&lang.value||window.FSG_ROUTE_LOCALE||"en").toLowerCase();return Object.prototype.hasOwnProperty.call(FORMAT_LOCALES,code)?code:"en";};
const getText=()=>words[selectedLanguage()]||words.en;
const panel=document.createElement("section");
panel.id="fsg-destination-local-time";
panel.setAttribute("aria-live","polite");
panel.style.cssText="margin:18px 0;padding:18px;border:1px solid #dce5f0;border-radius:14px;background:#f7faff";
root.appendChild(panel);
let selected="",requestId=0,zoneId="",timer=null;
function element(tag,style){const n=document.createElement(tag);if(style)n.style.cssText=style;return n;}
function renderMessage(message){
 const t=getText();panel.replaceChildren();
 const h=element("h3","margin:0 0 7px");h.textContent=t.title;
 const intro=element("p","margin:0 0 12px;color:#637187;font-size:13px;line-height:1.6");intro.textContent=t.intro;
 const msg=element("p","margin:0;color:#637187;font-size:13px;line-height:1.6");msg.textContent=message;
 panel.append(h,intro,msg);
}
function renderClock(){
 if(!zoneId)return;
 const t=getText(),locale=FORMAT_LOCALES[selectedLanguage()]||"en-US";
 const now=new Date();
 try{
  const time=new Intl.DateTimeFormat(locale,{timeZone:zoneId,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:locale==="en-US"}).format(now);
  const date=new Intl.DateTimeFormat(locale,{timeZone:zoneId,weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(now);
  const h=element("h3","margin:0 0 7px");h.textContent=t.title;
  const intro=element("p","margin:0 0 12px;color:#637187;font-size:13px;line-height:1.6");intro.textContent=t.intro;
  const clock=element("div","font-size:clamp(25px,5vw,34px);font-weight:800;color:#10233f;margin:5px 0");clock.textContent=time;
  const dateLine=element("div","font-size:14px;color:#33445d;margin-bottom:9px");dateLine.textContent=t.time+": "+date;
  const zone=element("div","font-size:12px;color:#637187;overflow-wrap:anywhere");zone.textContent=t.zone+": "+zoneId;
  const note=element("p","font-size:11px;color:#637187;line-height:1.5;margin:10px 0 0");note.textContent=t.source+" "+t.updated;
  panel.replaceChildren(h,intro,clock,dateLine,zone,note);
 }catch(_){renderMessage(t.error);}
}
async function resolveDestination(value){
 const id=++requestId;selected=String(value||"").trim();zoneId="";
 if(timer){clearInterval(timer);timer=null;}
 if(!selected){renderMessage(getText().unknown);return;}
 renderMessage(getText().searching);
 try{
  const geoUrl="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q="+encodeURIComponent(selected);
  const geoResponse=await fetch(geoUrl,{headers:{Accept:"application/json"}});
  if(!geoResponse.ok)throw new Error("Geocoding request failed");
  const places=await geoResponse.json();
  if(id!==requestId)return;
  if(!Array.isArray(places)||!places.length){renderMessage(getText().unknown);return;}
  const place=places[0];
  const params=new URLSearchParams({latitude:place.lat,longitude:place.lon});
  const timeResponse=await fetch("https://timeapi.io/api/TimeZone/coordinate?"+params.toString(),{headers:{Accept:"application/json"}});
  if(!timeResponse.ok)throw new Error("Time zone lookup failed");
  const info=await timeResponse.json();
  if(id!==requestId)return;
  const zone=info.timeZone||info.timeZoneId||info.ianaTimeZone;
  if(!zone||!String(zone).includes("/"))throw new Error("No IANA time zone returned");
  zoneId=zone;
  renderClock();
  timer=setInterval(renderClock,1000);
 }catch(error){
  if(id!==requestId)return;
  renderMessage(getText().error);
 }
}
window.addEventListener("fsg:destination-selected",event=>{
 const detail=event.detail||{};
 const value=detail.destination||"";
 const suppliedZone=String(detail.timezone||"");
 if(suppliedZone.includes("/")){
  requestId++;selected=String(value);zoneId=suppliedZone;
  if(timer){clearInterval(timer);timer=null;}
  renderClock();timer=setInterval(renderClock,1000);
 }else{
  resolveDestination(value);
 }
});
lang?.addEventListener("change",()=>{if(zoneId)renderClock();else if(selected)renderMessage(getText().searching);else renderMessage(getText().intro);});
const shared=new URLSearchParams(location.search).get("destination");
if(shared)resolveDestination(shared);else renderMessage(getText().intro);
})();