/* FLYSMARTGLOBAL Destination Dashboard
 * City search + opt-in current-location weather using MET Norway.
 * Location is requested only after the traveler presses the location button.
 * Coordinates are sent to MET Norway for the forecast and are not stored by FSG.
 */
(function () {
  "use strict";
  const root = document.getElementById("fsg-destination-discovery");
  if (!root || document.getElementById("fsg-destination-dashboard")) return;
  const language = document.getElementById("language");
  const copy = {
    en: {
      title:"Destination dashboard", intro:"Check local weather for a city before you travel. Search a destination or choose to share your current location.",
      searchLabel:"Search a city", placeholder:"City name — e.g. Tokyo, Paris or Mexico City", search:"Find destination",
      useLocation:"Use my location", loading:"Finding destination weather…", searching:"Searching cities…",
      noResults:"No matching city found. Try adding the country name.", geoDenied:"Location permission was not granted. You can search for a city instead.",
      geoUnavailable:"Your device could not provide a location. Search for a city instead.", geoUnsupported:"Location is not available in this browser.",
      error:"Weather is temporarily unavailable. Please try again later.", current:"Current weather", feels:"Feels like",
      humidity:"Humidity", wind:"Wind", today:"Today", forecast:"5-day forecast", high:"High", low:"Low",
      updated:"Weather data retrieved", nearby:"Your current area", attribution:"Weather data by MET Norway (CC BY 4.0). Forecasts are estimates and can change; check local official alerts for severe weather.",
      clear:"Clear sky", mainly:"Mainly clear", partly:"Partly cloudy", overcast:"Overcast", fog:"Fog", drizzle:"Drizzle",
      rain:"Rain", snow:"Snow", showers:"Showers", snowShowers:"Snow showers", thunder:"Thunderstorm",
      choose:"Choose a city to see its weather.", locationPrivacy:"Your location is requested only when you tap “Use my location”. It is used for this weather lookup and is not saved by FLYSMARTGLOBAL.", fxTitle:"Reference currency converter", fxIntro:"Indicative reference rates from Frankfurter. Not a cash, card or bank quote.", fxAmount:"Amount", fxFrom:"From", fxTo:"To", fxConvert:"Convert", fxLoading:"Checking reference rate…", fxError:"This currency pair is unavailable right now.", fxRate:"Reference rate", fxUpdated:"Rate date"
    },
    es: {
      title:"Panel del destino", intro:"Consulta el tiempo local antes de viajar. Busca una ciudad o elige compartir tu ubicación actual.",
      searchLabel:"Buscar una ciudad", placeholder:"Nombre de ciudad — p. ej., Tokio, París o Ciudad de México", search:"Buscar destino",
      useLocation:"Usar mi ubicación", loading:"Buscando el tiempo del destino…", searching:"Buscando ciudades…",
      noResults:"No encontramos esa ciudad. Prueba a añadir el país.", geoDenied:"No se concedió permiso de ubicación. Puedes buscar una ciudad.",
      geoUnavailable:"Tu dispositivo no pudo proporcionar la ubicación. Busca una ciudad.", geoUnsupported:"La ubicación no está disponible en este navegador.",
      error:"El tiempo no está disponible temporalmente. Inténtalo más tarde.", current:"Tiempo actual", feels:"Sensación térmica",
      humidity:"Humedad", wind:"Viento", today:"Hoy", forecast:"Pronóstico de 5 días", high:"Máxima", low:"Mínima",
      updated:"Datos meteorológicos consultados", nearby:"Tu zona actual", attribution:"Datos meteorológicos de MET Norway (CC BY 4.0). Los pronósticos son estimaciones y pueden cambiar; consulta las alertas oficiales locales ante tiempo severo.",
      clear:"Despejado", mainly:"Mayormente despejado", partly:"Parcialmente nuboso", overcast:"Nublado", fog:"Niebla", drizzle:"Llovizna",
      rain:"Lluvia", snow:"Nieve", showers:"Chubascos", snowShowers:"Chubascos de nieve", thunder:"Tormenta",
      choose:"Elige una ciudad para consultar el tiempo.", locationPrivacy:"Tu ubicación solo se solicita al pulsar «Usar mi ubicación». Se utiliza para esta consulta meteorológica y FLYSMARTGLOBAL no la guarda.", fxTitle:"Conversor de divisas de referencia", fxIntro:"Tipos de referencia orientativos de Frankfurter. No son cotizaciones bancarias, de tarjeta ni de efectivo.", fxAmount:"Importe", fxFrom:"De", fxTo:"A", fxConvert:"Convertir", fxLoading:"Consultando el tipo de referencia…", fxError:"Este par de divisas no está disponible ahora.", fxRate:"Tipo de referencia", fxUpdated:"Fecha del tipo"
    },
    vi: {
      title:"Bảng thông tin điểm đến", intro:"Kiểm tra thời tiết địa phương trước chuyến đi. Tìm thành phố hoặc chủ động chia sẻ vị trí hiện tại.",
      searchLabel:"Tìm thành phố", placeholder:"Tên thành phố — ví dụ: Tokyo, Paris hoặc Mexico City", search:"Tìm điểm đến",
      useLocation:"Dùng vị trí của tôi", loading:"Đang tìm thời tiết điểm đến…", searching:"Đang tìm thành phố…",
      noResults:"Không tìm thấy thành phố phù hợp. Hãy thử thêm tên quốc gia.", geoDenied:"Bạn chưa cấp quyền vị trí. Bạn có thể tìm thành phố thay thế.",
      geoUnavailable:"Thiết bị không cung cấp được vị trí. Hãy tìm thành phố.", geoUnsupported:"Trình duyệt này không hỗ trợ vị trí.",
      error:"Thời tiết tạm thời chưa khả dụng. Vui lòng thử lại sau.", current:"Thời tiết hiện tại", feels:"Cảm giác như",
      humidity:"Độ ẩm", wind:"Gió", today:"Hôm nay", forecast:"Dự báo 5 ngày", high:"Cao nhất", low:"Thấp nhất",
      updated:"Dữ liệu thời tiết được truy xuất", nearby:"Khu vực hiện tại của bạn", attribution:"Dữ liệu thời tiết từ MET Norway (CC BY 4.0). Dự báo chỉ mang tính ước tính và có thể thay đổi; hãy kiểm tra cảnh báo chính thức tại địa phương khi có thời tiết nguy hiểm.",
      clear:"Trời quang", mainly:"Ít mây", partly:"Có mây rải rác", overcast:"Nhiều mây", fog:"Sương mù", drizzle:"Mưa phùn",
      rain:"Mưa", snow:"Tuyết", showers:"Mưa rào", snowShowers:"Mưa tuyết", thunder:"Dông",
      choose:"Chọn thành phố để xem thời tiết.", locationPrivacy:"Vị trí chỉ được yêu cầu khi bạn nhấn “Dùng vị trí của tôi”. Vị trí chỉ dùng cho lần tra cứu thời tiết này và FLYSMARTGLOBAL không lưu lại.", fxTitle:"Công cụ quy đổi tỷ giá tham khảo", fxIntro:"Tỷ giá tham khảo từ Frankfurter. Không phải tỷ giá tiền mặt, thẻ hoặc ngân hàng.", fxAmount:"Số tiền", fxFrom:"Từ", fxTo:"Sang", fxConvert:"Quy đổi", fxLoading:"Đang kiểm tra tỷ giá tham khảo…", fxError:"Hiện chưa có dữ liệu cho cặp tiền tệ này.", fxRate:"Tỷ giá tham khảo", fxUpdated:"Ngày tỷ giá"
    }
  };
  const t = () => copy[language && copy[language.value] ? language.value : "en"];
  const panel = document.createElement("section");
  panel.id = "fsg-destination-dashboard";
  panel.className = "fsg-destination-dashboard";
  panel.setAttribute("aria-labelledby", "fsg-ddash-title");
  panel.innerHTML = `
    <div class="fsg-ddash-heading">
      <div><span class="fsg-ddash-kicker">DESTINATION INTELLIGENCE</span><h3 id="fsg-ddash-title"></h3><p id="fsg-ddash-intro"></p></div>
      <span class="fsg-ddash-icon" aria-hidden="true">🌤️</span>
    </div>
    <form id="fsg-ddash-form" class="fsg-ddash-form">
      <label for="fsg-ddash-query" id="fsg-ddash-search-label"></label>
      <div class="fsg-ddash-controls">
        <input id="fsg-ddash-query" type="search" maxlength="100" autocomplete="off" required>
        <button type="submit" id="fsg-ddash-search"></button>
        <button type="button" id="fsg-ddash-location" class="secondary"></button>
      </div>
    </form>
    <p id="fsg-ddash-status" role="status" aria-live="polite"></p>
    <div id="fsg-ddash-results" class="fsg-ddash-results"></div>
    <p id="fsg-ddash-privacy" class="fsg-ddash-privacy"></p>
    <p id="fsg-ddash-attribution" class="fsg-ddash-attribution"></p>
  `;
  root.appendChild(panel);
  const fx=document.createElement("section");
  fx.className="fsg-ddash-fx";
  fx.innerHTML='<h4 id="fsg-fx-title"></h4><p id="fsg-fx-intro"></p><div class="fsg-fx-controls"><label><span id="fsg-fx-amount-label"></span><input id="fsg-fx-amount" type="number" min="0.01" max="1000000000" step="any" value="100"></label><label><span id="fsg-fx-from-label"></span><select id="fsg-fx-from"><option>USD</option><option>MXN</option><option>EUR</option><option>VND</option></select></label><label><span id="fsg-fx-to-label"></span><select id="fsg-fx-to"><option>MXN</option><option>USD</option><option>EUR</option><option>VND</option></select></label><button id="fsg-fx-convert" type="button"></button></div><p id="fsg-fx-status" role="status" aria-live="polite"></p><p id="fsg-fx-result"></p>';
  panel.appendChild(fx);
  const $ = id => document.getElementById(id);
  const style = document.createElement("style");
  style.textContent = `
    .fsg-ddash-fx{margin-top:16px;padding:15px;border:1px solid #dce6f1;border-radius:13px;background:#fff}
    .fsg-ddash-fx h4{margin:0 0 5px;color:#10233f;font-size:15px}
    .fsg-ddash-fx p{margin:5px 0;color:#637187;font-size:12px;line-height:1.5}
    .fsg-fx-controls{display:grid;grid-template-columns:1.2fr 1fr 1fr auto;gap:8px;align-items:end}
    .fsg-fx-controls label{display:grid;gap:5px;color:#33445d;font-size:11px;font-weight:700}
    .fsg-fx-controls input,.fsg-fx-controls select{min-width:0;width:100%;height:40px;padding:8px;border:1px solid #cbd8e8;border-radius:8px;background:#fff;color:#17243a}
    .fsg-fx-controls button{height:40px;padding:8px 12px;border:0;border-radius:8px;background:#1769e0;color:#fff;font-weight:700;cursor:pointer}
    #fsg-fx-status{min-height:16px}
    #fsg-fx-result{font-weight:750;color:#10233f}
    #fsg-destination-dashboard{margin:20px 0 0;padding:20px;border:1px solid #dce6f1;border-radius:17px;background:linear-gradient(145deg,#f7fbff,#fff);box-shadow:0 8px 24px rgba(16,35,63,.05)}
    .fsg-ddash-heading{display:flex;justify-content:space-between;align-items:center;gap:14px}
    .fsg-ddash-heading h3{margin:3px 0 7px;color:#10233f;font-size:21px}
    .fsg-ddash-heading p{margin:0;color:#637187;font-size:13px;line-height:1.6}
    .fsg-ddash-kicker{color:#1769e0;font-size:10px;font-weight:800;letter-spacing:.13em}
    .fsg-ddash-icon{display:grid;place-items:center;flex:0 0 54px;width:54px;height:54px;border:1px solid #dce8f6;border-radius:15px;background:#fff;font-size:28px}
    .fsg-ddash-form{margin:16px 0 8px}
    .fsg-ddash-form label{display:block;margin-bottom:7px;color:#33445d;font-size:12px;font-weight:750}
    .fsg-ddash-controls{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px}
    .fsg-ddash-controls input{min-width:0;min-height:44px;padding:10px 12px;border:1px solid #cbd8e8;border-radius:9px;background:#fff;color:#17243a;font:inherit}
    .fsg-ddash-controls button{min-height:44px;padding:9px 13px;border:0;border-radius:9px;background:#1769e0;color:#fff;font-weight:750;cursor:pointer}
    .fsg-ddash-controls button.secondary{border:1px solid #d4dfed;background:#fff;color:#24415f}
    #fsg-ddash-status{min-height:19px;margin:8px 0;color:#52657d;font-size:12px}
    .fsg-ddash-results:empty{display:none}
    .fsg-ddash-results{display:grid;gap:12px;margin-top:12px}
    .fsg-ddash-city{font-size:14px;font-weight:800;color:#10233f}
    .fsg-ddash-conditions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    .fsg-ddash-condition{padding:12px;border:1px solid #e0e9f3;border-radius:11px;background:#fff}
    .fsg-ddash-condition strong{display:block;color:#10233f;font-size:20px}
    .fsg-ddash-condition span{display:block;margin-top:3px;color:#637187;font-size:11px}
    .fsg-ddash-forecast{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}
    .fsg-ddash-day{padding:10px 7px;border:1px solid #e0e9f3;border-radius:10px;background:#fff;text-align:center}
    .fsg-ddash-day strong,.fsg-ddash-day span{display:block}
    .fsg-ddash-day strong{font-size:12px;color:#10233f}
    .fsg-ddash-day span{margin-top:5px;color:#52657d;font-size:11px;line-height:1.4}
    .fsg-ddash-privacy,.fsg-ddash-attribution{margin:10px 0 0;color:#718096;font-size:11px;line-height:1.55}
    @media(max-width:640px){#fsg-destination-dashboard{padding:15px}.fsg-ddash-controls{grid-template-columns:1fr 1fr}.fsg-ddash-controls input{grid-column:1/-1}.fsg-ddash-controls button{width:100%}.fsg-ddash-conditions{grid-template-columns:repeat(2,minmax(0,1fr))}.fsg-ddash-forecast{grid-template-columns:repeat(2,minmax(0,1fr))}}\n    @media(max-width:640px){.fsg-fx-controls{grid-template-columns:1fr 1fr}.fsg-fx-controls label:first-child{grid-column:1/-1}.fsg-fx-controls button{grid-column:1/-1}}
  `;
  document.head.appendChild(style);
  let requestSequence = 0;
  let selectedCity = null;
  const weatherText = symbol => {
    const s=String(symbol||"").toLowerCase(),x=t();
    if(s.startsWith("clearsky"))return x.clear;
    if(s.startsWith("fair"))return x.mainly;
    if(s.startsWith("partlycloudy"))return x.partly;
    if(s.startsWith("cloudy"))return x.overcast;
    if(s.startsWith("fog"))return x.fog;
    if(s.includes("drizzle"))return x.drizzle;
    if(s.includes("rain"))return x.rain;
    if(s.includes("snow")||s.includes("sleet"))return x.snow;
    if(s.includes("shower"))return x.showers;
    if(s.includes("thunder"))return x.thunder;
    return x.overcast;
  };
  const iconFor = symbol => {
    const s=String(symbol||"").toLowerCase();
    if(s.startsWith("clearsky"))return "☀️";
    if(s.startsWith("fair")||s.startsWith("partlycloudy"))return "🌤️";
    if(s.startsWith("cloudy"))return "☁️";
    if(s.startsWith("fog"))return "🌫️";
    if(s.includes("snow")||s.includes("sleet"))return "❄️";
    if(s.includes("thunder"))return "⛈️";
    if(s.includes("rain")||s.includes("drizzle")||s.includes("shower"))return "🌧️";
    return "🌤️";
  };
  function setStatus(message, error) {
    $("fsg-ddash-status").textContent = message || "";
    $("fsg-ddash-status").style.color = error ? "#b42318" : "#52657d";
  }
  function renderCopy() {
    const x = t();
    $("fsg-ddash-title").textContent = x.title;
    $("fsg-ddash-intro").textContent = x.intro;
    $("fsg-ddash-search-label").textContent = x.searchLabel;
    $("fsg-ddash-query").placeholder = x.placeholder;
    $("fsg-ddash-search").textContent = x.search;
    $("fsg-ddash-location").textContent = x.useLocation;
    $("fsg-ddash-privacy").textContent = x.locationPrivacy;
    $("fsg-ddash-attribution").textContent = x.attribution;
    $("fsg-fx-title").textContent=x.fxTitle;$("fsg-fx-intro").textContent=x.fxIntro;
    $("fsg-fx-amount-label").textContent=x.fxAmount;$("fsg-fx-from-label").textContent=x.fxFrom;
    $("fsg-fx-to-label").textContent=x.fxTo;$("fsg-fx-convert").textContent=x.fxConvert;
    if (selectedCity) renderWeather(selectedCity.data, selectedCity.name);
  }
  function appendMetric(container, value, label) {
    const card = document.createElement("div");
    card.className = "fsg-ddash-condition";
    const strong = document.createElement("strong");
    strong.textContent = value;
    const caption = document.createElement("span");
    caption.textContent = label;
    card.append(strong, caption);
    container.appendChild(card);
  }
  function renderWeather(data, cityName) {
    const result=$("fsg-ddash-results");result.replaceChildren();
    const series=Array.isArray(data.properties?.timeseries)?data.properties.timeseries:[];
    if(!series.length)throw new Error("No forecast timeseries");
    const current=series[0]?.data?.instant?.details||{};
    const currentSymbol=series[0]?.data?.next_1_hours?.summary?.symbol_code||series[0]?.data?.next_6_hours?.summary?.symbol_code||"";
    const name=document.createElement("div");name.className="fsg-ddash-city";name.textContent=cityName+" · "+weatherText(currentSymbol);result.appendChild(name);
    const metrics=document.createElement("div");metrics.className="fsg-ddash-conditions";
    const temperature=Number.isFinite(current.air_temperature)?Math.round(current.air_temperature)+"°C":"—";
    const feels=Number.isFinite(current.apparent_temperature)?Math.round(current.apparent_temperature)+"°C":temperature;
    const humidity=Number.isFinite(current.relative_humidity)?Math.round(current.relative_humidity)+"%":"—";
    const wind=Number.isFinite(current.wind_speed)?Math.round(current.wind_speed)+" m/s":"—";
    appendMetric(metrics,iconFor(currentSymbol)+" "+temperature,t().current);appendMetric(metrics,feels,t().feels);appendMetric(metrics,humidity,t().humidity);appendMetric(metrics,wind,t().wind);result.appendChild(metrics);
    const daily=new Map();
    for(const item of series){
      const date=String(item.time||"").slice(0,10),details=item.data?.instant?.details||{};
      if(!date||!Number.isFinite(details.air_temperature))continue;
      const row=daily.get(date)||{high:-Infinity,low:Infinity,symbol:"",symbolHour:99};
      row.high=Math.max(row.high,details.air_temperature);row.low=Math.min(row.low,details.air_temperature);
      const hour=Number(String(item.time).slice(11,13));
      if(Math.abs(hour-12)<Math.abs(row.symbolHour-12)){row.symbol=item.data?.next_6_hours?.summary?.symbol_code||item.data?.next_1_hours?.summary?.symbol_code||"";row.symbolHour=hour;}
      daily.set(date,row);
    }
    const title=document.createElement("div");title.className="fsg-ddash-city";title.textContent=t().forecast;result.appendChild(title);
    const forecast=document.createElement("div");forecast.className="fsg-ddash-forecast";
    const locale=language&&language.value==="vi"?"vi-VN":language&&language.value==="es"?"es-MX":"en-US";
    [...daily.entries()].slice(0,5).forEach(([day,values])=>{
      const card=document.createElement("div");card.className="fsg-ddash-day";
      const heading=document.createElement("strong");heading.textContent=new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short"}).format(new Date(day+"T12:00:00Z"));
      const desc=document.createElement("span");desc.textContent=iconFor(values.symbol)+" "+weatherText(values.symbol)+" · "+t().high+" "+Math.round(values.high)+"° · "+t().low+" "+Math.round(values.low)+"°";
      card.append(heading,desc);forecast.appendChild(card);
    });
    result.appendChild(forecast);
    const updated=document.createElement("div");updated.className="fsg-ddash-privacy";updated.textContent=t().updated+": "+new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(new Date());result.appendChild(updated);
  }
  async function loadWeather(latitude,longitude,cityName){
    const seq=++requestSequence;setStatus(t().loading);$("fsg-ddash-results").replaceChildren();
    try{
      const url=new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");url.search=new URLSearchParams({lat:String(latitude),lon:String(longitude)}).toString();
      const response=await fetch(url.toString(),{headers:{Accept:"application/json"}});
      if(!response.ok)throw new Error("Weather request failed");
      const data=await response.json();if(seq!==requestSequence)return;
      if(!Array.isArray(data.properties?.timeseries)||!data.properties.timeseries.length)throw new Error("Incomplete weather response");
      selectedCity={data,name:cityName};renderWeather(data,cityName);setStatus("");
    }catch(_){if(seq===requestSequence)setStatus(t().error,true);}
  }
  const cityCache=new Map();let lastGeocodeAt=0;
  async function searchCity(query){
    const seq=++requestSequence;setStatus(t().searching);$("fsg-ddash-results").replaceChildren();
    try{
      const key=query.toLocaleLowerCase()+"|"+(language?.value||"en");let place=cityCache.get(key);
      if(!place){
        const wait=Math.max(0,1100-(Date.now()-lastGeocodeAt));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
        const url=new URL("https://photon.komoot.io/api/");url.search=new URLSearchParams({q:query,limit:"8",lang:language?.value||"en"}).toString();
        lastGeocodeAt=Date.now();const response=await fetch(url.toString(),{headers:{Accept:"application/json"}});
        if(!response.ok)throw new Error("Geocoding request failed");
        const data=await response.json();if(seq!==requestSequence)return;
        const matches=Array.isArray(data.features)?data.features:[];
        const feature=matches.find(item=>["city","town"].includes(item.properties?.osm_value)||["city","town"].includes(item.properties?.type))||matches[0];
        if(!feature?.geometry?.coordinates){setStatus(t().noResults,true);return;}
        const p=feature.properties||{},coordinates=feature.geometry.coordinates;
        place={latitude:Number(coordinates[1]),longitude:Number(coordinates[0]),name:[p.name,p.state,p.country].filter(Boolean).join(", ")};
        if(!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude))throw new Error("Invalid geocoding result");
        cityCache.set(key,place);
      }
      if(seq!==requestSequence)return;await loadWeather(place.latitude,place.longitude,place.name);
    }catch(_){if(seq===requestSequence)setStatus(t().error,true);}
  }
  $("fsg-ddash-form").addEventListener("submit",event=>{
    event.preventDefault();
    const query = $("fsg-ddash-query").value.trim().slice(0,100);
    if (query) searchCity(query);
  });
  $("fsg-ddash-location").addEventListener("click",()=>{
    if (!navigator.geolocation) {setStatus(t().geoUnsupported,true);return;}
    setStatus(t().loading);
    navigator.geolocation.getCurrentPosition(position=>{
      const c=position.coords;
      loadWeather(c.latitude,c.longitude,t().nearby);
    },error=>{
      const x=t();
      setStatus(error && error.code===1?x.geoDenied:x.geoUnavailable,true);
    },{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  });
  const fxCache=new Map();
  $("fsg-fx-convert").addEventListener("click",async()=>{
    const amount=Number($("fsg-fx-amount").value),from=$("fsg-fx-from").value,to=$("fsg-fx-to").value;
    const status=$("fsg-fx-status"),result=$("fsg-fx-result");
    result.textContent="";
    if(!Number.isFinite(amount)||amount<=0||amount>1000000000){status.textContent=t().fxError;return;}
    if(from===to){status.textContent="";result.textContent=new Intl.NumberFormat(language?.value==="vi"?"vi-VN":language?.value==="es"?"es-MX":"en-US",{style:"currency",currency:to,maximumFractionDigits:2}).format(amount);return;}
    status.textContent=t().fxLoading;
    try{
      const key=from+"/"+to;let rate=fxCache.get(key);
      if(!rate){const response=await fetch("https://api.frankfurter.dev/v2/rate/"+encodeURIComponent(from)+"/"+encodeURIComponent(to),{headers:{Accept:"application/json"}});
        if(!response.ok)throw new Error("Rate unavailable");rate=await response.json();if(!Number.isFinite(Number(rate.rate)))throw new Error("Invalid rate");fxCache.set(key,rate);}
      const locale=language?.value==="vi"?"vi-VN":language?.value==="es"?"es-MX":"en-US";
      result.textContent=new Intl.NumberFormat(locale,{style:"currency",currency:to,maximumFractionDigits:to==="VND"?0:2}).format(amount*Number(rate.rate))+" · "+t().fxRate+": 1 "+from+" = "+Number(rate.rate).toLocaleString(locale,{maximumFractionDigits:6})+" "+to+" · "+t().fxUpdated+": "+rate.date;
      status.textContent="";
    }catch(_){status.textContent=t().fxError;}
  });
  language?.addEventListener("change",renderCopy);
  window.addEventListener("fsg:destination-selected",event=>{
    const destination=String(event.detail&&event.detail.destination||"").trim();
    if(destination) $("fsg-ddash-query").value=destination;
  });
  renderCopy();
})();
