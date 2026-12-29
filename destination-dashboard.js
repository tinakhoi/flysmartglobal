/* FLYSMARTGLOBAL Destination Dashboard
 * City search + opt-in current-location weather using Open-Meteo.
 * Location is requested only after the traveler presses the location button.
 * Coordinates are sent to Open-Meteo for the forecast and are not stored by FSG.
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
      updated:"Observation time", weatherSource:"Source: Open-Meteo", nearby:"Your current area", attribution:"Weather data by Open-Meteo. Forecasts are estimates and can change; check local official alerts for severe weather.",
      clear:"Clear sky", mainly:"Mainly clear", partly:"Partly cloudy", overcast:"Overcast", fog:"Fog", drizzle:"Drizzle",
      rain:"Rain", snow:"Snow", showers:"Showers", snowShowers:"Snow showers", thunder:"Thunderstorm",
      choose:"Choose a city to see its weather.", locationPrivacy:"Your location is requested only when you tap “Use my location”. It is used for this weather lookup and is not saved by FLYSMARTGLOBAL."
    },
    es: {
      title:"Panel del destino", intro:"Consulta el tiempo local antes de viajar. Busca una ciudad o elige compartir tu ubicación actual.",
      searchLabel:"Buscar una ciudad", placeholder:"Nombre de ciudad — p. ej., Tokio, París o Ciudad de México", search:"Buscar destino",
      useLocation:"Usar mi ubicación", loading:"Buscando el tiempo del destino…", searching:"Buscando ciudades…",
      noResults:"No encontramos esa ciudad. Prueba a añadir el país.", geoDenied:"No se concedió permiso de ubicación. Puedes buscar una ciudad.",
      geoUnavailable:"Tu dispositivo no pudo proporcionar la ubicación. Busca una ciudad.", geoUnsupported:"La ubicación no está disponible en este navegador.",
      error:"El tiempo no está disponible temporalmente. Inténtalo más tarde.", current:"Tiempo actual", feels:"Sensación térmica",
      humidity:"Humedad", wind:"Viento", today:"Hoy", forecast:"Pronóstico de 5 días", high:"Máxima", low:"Mínima",
      updated:"Hora de observación", weatherSource:"Fuente: Open-Meteo", nearby:"Tu zona actual", attribution:"Datos meteorológicos de Open-Meteo. Los pronósticos son estimaciones y pueden cambiar; consulta las alertas oficiales locales ante tiempo severo.",
      clear:"Despejado", mainly:"Mayormente despejado", partly:"Parcialmente nuboso", overcast:"Nublado", fog:"Niebla", drizzle:"Llovizna",
      rain:"Lluvia", snow:"Nieve", showers:"Chubascos", snowShowers:"Chubascos de nieve", thunder:"Tormenta",
      choose:"Elige una ciudad para consultar el tiempo.", locationPrivacy:"Tu ubicación solo se solicita al pulsar «Usar mi ubicación». Se utiliza para esta consulta meteorológica y FLYSMARTGLOBAL no la guarda."
    },
    vi: {
      title:"Bảng thông tin điểm đến", intro:"Kiểm tra thời tiết địa phương trước chuyến đi. Tìm thành phố hoặc chủ động chia sẻ vị trí hiện tại.",
      searchLabel:"Tìm thành phố", placeholder:"Tên thành phố — ví dụ: Tokyo, Paris hoặc Mexico City", search:"Tìm điểm đến",
      useLocation:"Dùng vị trí của tôi", loading:"Đang tìm thời tiết điểm đến…", searching:"Đang tìm thành phố…",
      noResults:"Không tìm thấy thành phố phù hợp. Hãy thử thêm tên quốc gia.", geoDenied:"Bạn chưa cấp quyền vị trí. Bạn có thể tìm thành phố thay thế.",
      geoUnavailable:"Thiết bị không cung cấp được vị trí. Hãy tìm thành phố.", geoUnsupported:"Trình duyệt này không hỗ trợ vị trí.",
      error:"Thời tiết tạm thời chưa khả dụng. Vui lòng thử lại sau.", current:"Thời tiết hiện tại", feels:"Cảm giác như",
      humidity:"Độ ẩm", wind:"Gió", today:"Hôm nay", forecast:"Dự báo 5 ngày", high:"Cao nhất", low:"Thấp nhất",
      updated:"Thời điểm quan trắc", weatherSource:"Nguồn: Open-Meteo", nearby:"Khu vực hiện tại của bạn", attribution:"Dữ liệu thời tiết từ Open-Meteo. Dự báo chỉ mang tính ước tính và có thể thay đổi; hãy kiểm tra cảnh báo chính thức tại địa phương khi có thời tiết nguy hiểm.",
      clear:"Trời quang", mainly:"Ít mây", partly:"Có mây rải rác", overcast:"Nhiều mây", fog:"Sương mù", drizzle:"Mưa phùn",
      rain:"Mưa", snow:"Tuyết", showers:"Mưa rào", snowShowers:"Mưa tuyết", thunder:"Dông",
      choose:"Chọn thành phố để xem thời tiết.", locationPrivacy:"Vị trí chỉ được yêu cầu khi bạn nhấn “Dùng vị trí của tôi”. Vị trí chỉ dùng cho lần tra cứu thời tiết này và FLYSMARTGLOBAL không lưu lại."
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
  const $ = id => document.getElementById(id);
  const style = document.createElement("style");
  style.textContent = `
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
    @media(max-width:640px){#fsg-destination-dashboard{padding:15px}.fsg-ddash-controls{grid-template-columns:1fr 1fr}.fsg-ddash-controls input{grid-column:1/-1}.fsg-ddash-controls button{width:100%}.fsg-ddash-conditions{grid-template-columns:repeat(2,minmax(0,1fr))}.fsg-ddash-forecast{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `;
  document.head.appendChild(style);
  let requestSequence = 0;
  let selectedCity = null;
  let weatherController = null;
  let geocodingController = null;
  function cancelPendingRequests() {
    if (weatherController) { weatherController.abort(); weatherController = null; }
    if (geocodingController) { geocodingController.abort(); geocodingController = null; }
  }
  const weatherText = code => {
    const x = t();
    if (code === 0) return x.clear;
    if (code === 1) return x.mainly;
    if (code === 2) return x.partly;
    if (code === 3) return x.overcast;
    if (code === 45 || code === 48) return x.fog;
    if (code >= 51 && code <= 57) return x.drizzle;
    if (code >= 61 && code <= 67) return x.rain;
    if (code >= 71 && code <= 77) return x.snow;
    if (code >= 80 && code <= 82) return x.showers;
    if (code >= 85 && code <= 86) return x.snowShowers;
    if (code >= 95) return x.thunder;
    return x.overcast;
  };
  const iconFor = code => !Number.isFinite(code) ? "🌤️" : code === 0 ? "☀️" : code <= 2 ? "🌤️" : code === 3 ? "☁️" : code <= 48 ? "🌫️" : code <= 67 ? "🌧️" : code <= 77 ? "❄️" : code <= 82 ? "🌦️" : code <= 86 ? "🌨️" : "⛈️";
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
    const result = $("fsg-ddash-results");
    result.replaceChildren();
    const current = data.current || {};
    const daily = data.daily || {};
    const name = document.createElement("div");
    name.className = "fsg-ddash-city";
    name.textContent = cityName + " · " + weatherText(current.weather_code);
    result.appendChild(name);
    const metrics = document.createElement("div");
    metrics.className = "fsg-ddash-conditions";
    const locale = language && language.value === "vi" ? "vi-VN" : language && language.value === "es" ? "es-MX" : "en-US";
    const temperature = Number.isFinite(current.temperature_2m) ? Math.round(current.temperature_2m) + "°C" : "—";
    const feels = Number.isFinite(current.apparent_temperature) ? Math.round(current.apparent_temperature) + "°C" : "—";
    const humidity = Number.isFinite(current.relative_humidity_2m) ? Math.round(current.relative_humidity_2m) + "%" : "—";
    const wind = Number.isFinite(current.wind_speed_10m) ? Math.round(current.wind_speed_10m) + " km/h" : "—";
    appendMetric(metrics, iconFor(current.weather_code) + " " + temperature, t().current);
    appendMetric(metrics, feels, t().feels);
    appendMetric(metrics, humidity, t().humidity);
    appendMetric(metrics, wind, t().wind);
    result.appendChild(metrics);
    const title = document.createElement("div");
    title.className = "fsg-ddash-city";
    title.textContent = t().forecast;
    result.appendChild(title);
    const forecast = document.createElement("div");
    forecast.className = "fsg-ddash-forecast";
    (daily.time || []).slice(0,5).forEach((day,index) => {
      const card = document.createElement("div");
      card.className = "fsg-ddash-day";
      const date = new Date(day + "T12:00:00");
      const dateText = new Intl.DateTimeFormat(locale,{weekday:"short",day:"numeric",month:"short"}).format(date);
      const heading = document.createElement("strong");
      heading.textContent = dateText;
      const desc = document.createElement("span");
      const code = daily.weather_code && daily.weather_code[index];
      const high = daily.temperature_2m_max && daily.temperature_2m_max[index];
      const low = daily.temperature_2m_min && daily.temperature_2m_min[index];
      desc.textContent = iconFor(code) + " " + weatherText(code) + " · " + t().high + " " + (Number.isFinite(high)?Math.round(high):"—") + "° · " + t().low + " " + (Number.isFinite(low)?Math.round(low):"—") + "°";
      card.append(heading,desc);
      forecast.appendChild(card);
    });
    result.appendChild(forecast);
    const updated = document.createElement("div");
    updated.className = "fsg-ddash-privacy";
    const observationTime = String(current.time || "").trim();
    const timezone = String(data.timezone || "").trim();
    updated.textContent = [t().weatherSource, observationTime ? t().updated + ": " + observationTime : t().updated + ": unavailable", timezone].filter(Boolean).join(" · ");
    result.appendChild(updated);
  }
  async function loadWeather(latitude, longitude, cityName) {
    const seq = ++requestSequence;
    cancelPendingRequests();
    selectedCity = null;
    const controller = new AbortController();
    weatherController = controller;
    setStatus(t().loading);
    $("fsg-ddash-results").replaceChildren();
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.search = new URLSearchParams({
        latitude:String(latitude),longitude:String(longitude),
        current:"temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
        daily:"weather_code,temperature_2m_max,temperature_2m_min",
        timezone:"auto",forecast_days:"5"
      }).toString();
      const response = await fetch(url.toString(),{headers:{Accept:"application/json"},signal:controller.signal});
      if (!response.ok) throw new Error("Weather request failed");
      const data = await response.json();
      if (seq !== requestSequence) return;
      if (!data.current || !data.daily) throw new Error("Incomplete weather response");
      selectedCity = {data,name:cityName};
      renderWeather(data,cityName);
      setStatus("");
    } catch (error) {
      if (seq === requestSequence && error.name !== "AbortError") setStatus(t().error,true);
    } finally {
      if (weatherController === controller) weatherController = null;
    }
  }
  async function searchCity(query) {
    const seq = ++requestSequence;
    cancelPendingRequests();
    selectedCity = null;
    const controller = new AbortController();
    geocodingController = controller;
    setStatus(t().searching);
    $("fsg-ddash-results").replaceChildren();
    try {
      const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
      const parts = query.split(",").map(part=>part.trim()).filter(Boolean);
      const cityQuery = parts[0] || query;
      const qualifier = parts.slice(1).join(" ").toLocaleLowerCase();
      url.search = new URLSearchParams({name:cityQuery,count:"10",language:language&&language.value==="vi"?"vi":language&&language.value==="es"?"es":"en",format:"json"}).toString();
      const response = await fetch(url.toString(),{headers:{Accept:"application/json"},signal:controller.signal});
      if (!response.ok) throw new Error("Geocoding request failed");
      const data = await response.json();
      if (seq !== requestSequence) return;
      const matches = Array.isArray(data.results) ? data.results : [];
      const place = qualifier ? matches.find(item=>[item.country,item.admin1].filter(Boolean).join(" ").toLocaleLowerCase().includes(qualifier)) : matches[0];
      if (!place) {setStatus(t().noResults,true);return;}
      const name = [place.name,place.admin1,place.country].filter(Boolean).join(", ");
      await loadWeather(place.latitude,place.longitude,name);
    } catch (error) {
      if (seq === requestSequence && error.name !== "AbortError") setStatus(t().error,true);
    } finally {
      if (geocodingController === controller) geocodingController = null;
    }
  }
  $("fsg-ddash-form").addEventListener("submit",event=>{
    event.preventDefault();
    const query = $("fsg-ddash-query").value.trim().slice(0,100);
    if (query) searchCity(query);
  });
  $("fsg-ddash-location").addEventListener("click",()=>{
    if (!navigator.geolocation) {requestSequence++;cancelPendingRequests();setStatus(t().geoUnsupported,true);return;}
    const seq=++requestSequence;
    cancelPendingRequests();
    selectedCity=null;
    $("fsg-ddash-results").replaceChildren();
    setStatus(t().loading);
    navigator.geolocation.getCurrentPosition(position=>{
      if(seq!==requestSequence)return;
      const c=position.coords;
      loadWeather(c.latitude,c.longitude,t().nearby);
    },error=>{
      if(seq!==requestSequence)return;
      const x=t();
      setStatus(error && error.code===1?x.geoDenied:x.geoUnavailable,true);
    },{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  });
  language?.addEventListener("change",renderCopy);
  // Route-based locale changes use the shared event rather than a native select change.
  // Re-render cached weather immediately so EN/ES/VI labels cannot remain stale.
  window.addEventListener("fsg:language-changed",event=>{
    // Keep the dashboard selector state in sync with both legacy {language}
    // and route-switcher {locale} event payloads before repainting cached data.
    const next=event&&event.detail&&(event.detail.language||event.detail.locale);
    if(language&&typeof next==="string"&&/^[a-z]{2}(?:-[a-z]{2})?$/i.test(next))language.value=next.toLowerCase();
    renderCopy();
  });
  window.addEventListener("fsg:destination-cleared",()=>{
    requestSequence++;
    cancelPendingRequests();
    selectedCity=null;
    $("fsg-ddash-results").replaceChildren();
    setStatus(t().choose);
  });
  window.addEventListener("fsg:destination-selected",event=>{
    const detail=event.detail||{};
    const destination=String(detail.destination||"").trim();
    if(!destination)return;
    $("fsg-ddash-query").value=destination;
    const latitude=Number(detail.latitude),longitude=Number(detail.longitude);
    if(Number.isFinite(latitude)&&Number.isFinite(longitude)){
      loadWeather(latitude,longitude,destination);
    }
  });
  renderCopy();
})();
