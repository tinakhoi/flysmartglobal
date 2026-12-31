/* FLYSMARTGLOBAL Emergency & Consular Finder.
 * GPS is opt-in. Coordinates are used only in memory for the current page session.
 * Nearby listings open a live map search; verify availability and call local emergency services.
 */
(() => {
  "use strict";
  if (document.getElementById("fsg-emergency-help")) return;

  const langEl = document.getElementById("language");
  const lang = () => ["en","es","vi"].includes(langEl?.value) ? langEl.value : "en";
  const copy = {
    en: {
      title:"Emergency & Consular Support", intro:"Choose a destination city or voluntarily share your location to find local emergency numbers and nearby services.",
      city:"Destination city or address", cityHint:"Enter a city, e.g. Mexico City", search:"Find destination", gps:"Use my current location", gpsWait:"Requesting location permission…", gpsDenied:"Location was not shared. You can still search by city.", locating:"Finding your area…", locationFound:"Location found:", locationFail:"Could not determine your location. Enter a city instead.",
      passport:"Passport issuing country / nationality", destination:"Country you are visiting", embassy:"Find my embassy", emergency:"Local emergency numbers", nearby:"Nearby services on the map", hospital:"Hospitals & emergency departments", police:"Police stations", ambulance:"Ambulance & medical rescue", fire:"Fire & rescue", pharmacy:"Pharmacies", consular:"Embassies & consulates", tourist:"Tourist assistance", openMap:"Open map results", verify:"Emergency numbers and map listings can change. Confirm details with official local authorities. If there is immediate danger, call the local emergency number now.", select:"Select a country", noLocation:"Enter a destination or share your location first.", numberUnknown:"We do not have a verified number for this country in this guide. Check the official government website.", privacy:"Your location is requested only after you tap the button. Coordinates are sent to OpenStreetMap to identify the area, are not saved by FLYSMARTGLOBAL, and map links open Google Maps.", cityError:"We could not find that city. Try adding the country name.", countryUnknown:"Confirm the emergency number with an official government source."
    },
    es: {
      title:"Emergencias y asistencia consular", intro:"Elige una ciudad de destino o comparte tu ubicación voluntariamente para encontrar números de emergencia y servicios cercanos.",
      city:"Ciudad o dirección de destino", cityHint:"Escribe una ciudad, por ejemplo Ciudad de México", search:"Buscar destino", gps:"Usar mi ubicación actual", gpsWait:"Solicitando permiso de ubicación…", gpsDenied:"No compartiste tu ubicación. También puedes buscar por ciudad.", locating:"Buscando tu zona…", locationFound:"Ubicación encontrada:", locationFail:"No pudimos determinar tu ubicación. Introduce una ciudad.",
      passport:"País emisor del pasaporte / nacionalidad", destination:"País que visitas", embassy:"Buscar mi embajada", emergency:"Números locales de emergencia", nearby:"Servicios cercanos en el mapa", hospital:"Hospitales y urgencias", police:"Comisarías", ambulance:"Ambulancia y rescate médico", fire:"Bomberos y rescate", pharmacy:"Farmacias", consular:"Embajadas y consulados", tourist:"Asistencia al turista", openMap:"Ver resultados en el mapa", verify:"Los números y lugares pueden cambiar. Confirma la información con las autoridades locales oficiales. Si existe peligro inmediato, llama ahora al número local de emergencias.", select:"Selecciona un país", noLocation:"Primero introduce un destino o comparte tu ubicación.", numberUnknown:"No tenemos un número verificado para este país. Consulta el sitio oficial del gobierno.", privacy:"La ubicación solo se solicita al pulsar el botón. Las coordenadas se envían a OpenStreetMap para identificar la zona; FLYSMARTGLOBAL no las guarda y los enlaces de mapas abren Google Maps.", cityError:"No encontramos esa ciudad. Añade el nombre del país.", countryUnknown:"Confirma el número de emergencia con una fuente oficial del gobierno."
    },
    vi: {
      title:"Hỗ trợ khẩn cấp & lãnh sự", intro:"Nhập thành phố điểm đến hoặc chủ động chia sẻ vị trí để tìm số khẩn cấp và dịch vụ gần bạn.",
      city:"Thành phố hoặc địa chỉ điểm đến", cityHint:"Nhập thành phố, ví dụ: Mexico City", search:"Tìm điểm đến", gps:"Chia sẻ vị trí hiện tại", gpsWait:"Đang yêu cầu quyền truy cập vị trí…", gpsDenied:"Bạn chưa chia sẻ vị trí. Bạn vẫn có thể tìm bằng tên thành phố.", locating:"Đang xác định khu vực…", locationFound:"Đã xác định vị trí:", locationFail:"Không xác định được vị trí. Vui lòng nhập thành phố.",
      passport:"Quốc gia cấp hộ chiếu / quốc tịch", destination:"Quốc gia đang đến", embassy:"Tìm đại sứ quán của tôi", emergency:"Số điện thoại khẩn cấp địa phương", nearby:"Dịch vụ gần bạn trên bản đồ", hospital:"Bệnh viện & khoa cấp cứu", police:"Đồn cảnh sát", ambulance:"Xe cứu thương & cứu hộ y tế", fire:"Cứu hỏa & cứu nạn", pharmacy:"Nhà thuốc", consular:"Đại sứ quán & lãnh sự quán", tourist:"Hỗ trợ khách du lịch", openMap:"Mở kết quả trên bản đồ", verify:"Số khẩn cấp và địa điểm có thể thay đổi. Hãy xác nhận với cơ quan địa phương chính thức. Nếu đang gặp nguy hiểm, hãy gọi số khẩn cấp địa phương ngay.", select:"Chọn quốc gia", noLocation:"Vui lòng nhập điểm đến hoặc chia sẻ vị trí trước.", numberUnknown:"Chưa có số điện thoại được xác minh cho quốc gia này. Hãy kiểm tra website chính thức của chính phủ.", privacy:"Vị trí chỉ được yêu cầu sau khi bạn nhấn nút. Tọa độ được gửi tới OpenStreetMap để xác định khu vực; FLYSMARTGLOBAL không lưu vị trí và liên kết bản đồ sẽ mở Google Maps.", cityError:"Không tìm thấy thành phố. Hãy nhập thêm tên quốc gia.", countryUnknown:"Hãy xác nhận số khẩn cấp trên nguồn chính thức của chính phủ."
    }
  };

  const countries = [
    ["MX","Mexico"],["US","United States"],["CA","Canada"],["GB","United Kingdom"],["IE","Ireland"],["FR","France"],["DE","Germany"],["ES","Spain"],["IT","Italy"],["PT","Portugal"],["NL","Netherlands"],["BE","Belgium"],["CH","Switzerland"],["AT","Austria"],["SE","Sweden"],["NO","Norway"],["DK","Denmark"],["FI","Finland"],["GR","Greece"],["TR","Türkiye"],["JP","Japan"],["KR","South Korea"],["CN","China"],["HK","Hong Kong"],["SG","Singapore"],["TH","Thailand"],["VN","Vietnam"],["PH","Philippines"],["ID","Indonesia"],["MY","Malaysia"],["IN","India"],["AU","Australia"],["NZ","New Zealand"],["BR","Brazil"],["AR","Argentina"],["CL","Chile"],["CO","Colombia"],["PE","Peru"],["ZA","South Africa"],["AE","United Arab Emirates"],["SA","Saudi Arabia"],["EG","Egypt"],["MA","Morocco"]
  ];
  const emergency = {MX:["911"],US:["911"],CA:["911"],GB:["999","112"],IE:["112","999"],FR:["112","15","17","18"],DE:["112","110"],ES:["112"],IT:["112"],PT:["112"],NL:["112"],BE:["112"],CH:["112"],AT:["112","133","144","122"],SE:["112"],NO:["112"],DK:["112"],FI:["112"],GR:["112"],TR:["112"],JP:["110","119"],KR:["112","119"],CN:["110","120","119"],HK:["999"],SG:["999","995"],TH:["191","1669","199"],VN:["113","115","114"],PH:["911"],ID:["112"],MY:["999"],IN:["112"],AU:["000"],NZ:["111"],BR:["190","192","193"],AR:["911"],CL:["133","131","132"],CO:["123"],PE:["105","106","116"],ZA:["112","10111","10177"],AE:["999","998","997"],SA:["999","997","998"],EG:["122","123","180"],MA:["19","15","150"]};

  const section = document.createElement("section");
  section.id = "fsg-emergency-help";
  section.className = "panel";
  section.innerHTML = `
    <style>
      #fsg-emergency-help{margin:26px auto;max-width:1180px}
      #fsg-emergency-help .fsg-emg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      #fsg-emergency-help .fsg-emg-card{border:1px solid #dbe5f0;border-radius:14px;padding:15px;background:#fff;min-width:0}
      #fsg-emergency-help label{display:block;font-weight:650;margin:10px 0 6px}
      #fsg-emergency-help input,#fsg-emergency-help select{box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#10233f}
      #fsg-emergency-help button{padding:11px 14px;border:0;border-radius:9px;background:#1264d8;color:white;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
      #fsg-emergency-help .fsg-emg-secondary{background:#eaf2ff;color:#124b9b;border:1px solid #c9dcfa}
      #fsg-emergency-help a{color:#145fc5;font-weight:650}
      #fsg-emergency-help .fsg-emg-muted{font-size:13px;line-height:1.55;color:#64748b}
      #fsg-emergency-help .fsg-emg-result{padding:10px 0;border-bottom:1px solid #edf1f6}
      #fsg-emergency-help .fsg-emg-result:last-child{border-bottom:0}
      #fsg-emergency-help .fsg-emg-status{min-height:22px;margin:8px 0;color:#334155}
      @media(max-width:650px){#fsg-emergency-help .fsg-emg-grid{grid-template-columns:1fr}}
    </style>
    <h2 id="fsg-emg-title"></h2><p id="fsg-emg-intro" class="sub"></p>
    <div class="fsg-emg-grid">
      <div class="fsg-emg-card">
        <label id="fsg-emg-city-label" for="fsg-emg-city"></label>
        <input id="fsg-emg-city" type="text" maxlength="120" autocomplete="off">
        <button id="fsg-emg-search" type="button"></button>
        <button id="fsg-emg-gps" type="button" class="fsg-emg-secondary"></button>
        <p id="fsg-emg-status" class="fsg-emg-status" aria-live="polite"></p>
        <p id="fsg-emg-privacy" class="fsg-emg-muted"></p>
      </div>
      <div class="fsg-emg-card">
        <label id="fsg-emg-passport-label" for="fsg-emg-passport"></label>
        <select id="fsg-emg-passport"></select>
        <label id="fsg-emg-destination-label" for="fsg-emg-destination"></label>
        <select id="fsg-emg-destination"></select>
        <button id="fsg-emg-embassy" type="button" class="fsg-emg-secondary"></button>
      </div>
    </div>
    <div class="fsg-emg-grid" style="margin-top:14px">
      <div class="fsg-emg-card"><h3 id="fsg-emg-emergency-title"></h3><div id="fsg-emg-numbers"></div></div>
      <div class="fsg-emg-card"><h3 id="fsg-emg-nearby-title"></h3><div id="fsg-emg-nearby"></div></div>
    </div>
    <p id="fsg-emg-verify" class="fsg-emg-muted"></p>
  `;
  const main = document.querySelector("main");
  if (main) main.appendChild(section);
  else document.body.appendChild(section);

  const $ = id => document.getElementById(id);
  const passport = $("fsg-emg-passport"), destination = $("fsg-emg-destination");
  countries.forEach(([code,name]) => {
    for (const select of [passport,destination]) {
      const option=document.createElement("option"); option.value=code; option.textContent=name; select.appendChild(option);
    }
  });
  passport.value = "";
  destination.value = "";
  for (const select of [passport,destination]) { const option=document.createElement("option"); option.value=""; option.textContent=copy[lang()].select; option.disabled=true; option.selected=true; select.prepend(option); }

  let current = null;
  const mapsUrl = (query, location) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query + (location ? " near " + location : ""));
  function render(){
    const t=copy[lang()];
    passport.options[0].textContent=t.select; destination.options[0].textContent=t.select;
    $("fsg-emg-title").textContent=t.title; $("fsg-emg-intro").textContent=t.intro;
    $("fsg-emg-city-label").textContent=t.city; $("fsg-emg-city").placeholder=t.cityHint;
    $("fsg-emg-search").textContent=t.search; $("fsg-emg-gps").textContent=t.gps;
    $("fsg-emg-passport-label").textContent=t.passport; $("fsg-emg-destination-label").textContent=t.destination;
    $("fsg-emg-embassy").textContent=t.embassy; $("fsg-emg-emergency-title").textContent=t.emergency;
    $("fsg-emg-nearby-title").textContent=t.nearby; $("fsg-emg-privacy").textContent=t.privacy;
    $("fsg-emg-verify").textContent=t.verify;
    if(current) renderResults();
  }
  function renderResults(){
    const t=copy[lang()], code=current.countryCode || destination.value, nums=emergency[code];
    const box=$("fsg-emg-numbers"); box.replaceChildren();
    if(nums?.length){
      nums.forEach((n,i)=>{const p=document.createElement("p");p.className="fsg-emg-result";const a=document.createElement("a");a.href="tel:"+n.replace(/[^0-9+]/g,"");a.textContent=n;a.setAttribute("aria-label","Call emergency number "+n);const label=document.createTextNode(i===0?" Emergency services":" · "+t.countryUnknown);p.append(a,label);box.append(p);});
    }else{const p=document.createElement("p");p.textContent=t.numberUnknown;box.append(p);}
    const near=$("fsg-emg-nearby");near.replaceChildren();
    const groups=[["hospital",t.hospital],["police",t.police],["ambulance",t.ambulance],["fire station",t.fire],["pharmacy",t.pharmacy],["tourist information",t.tourist]];
    groups.forEach(([q,label])=>{const p=document.createElement("p");p.className="fsg-emg-result";const a=document.createElement("a");a.href=mapsUrl(label,current.label);a.target="_blank";a.rel="noopener noreferrer";a.textContent=label+" — "+t.openMap;p.append(a);near.append(p);});
    const embassy=$("fsg-emg-embassy");
    embassy.onclick=()=>window.open(mapsUrl("Embassy or consulate of "+passport.options[passport.selectedIndex].text+" in "+destination.options[destination.selectedIndex].text),"_blank","noopener");
  }
  async function geocodeCity(city){
    const response=await fetch("/api/emergency/geocode",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({q:city})});
    if(!response.ok)throw new Error("geocode");
    const data=await response.json(),item=data.results?.[0];if(!item)throw new Error("notfound");
    const parts=String(item.display_name||item.name||"").split(",").map(x=>x.trim());
    const code=String(item.country_code||"").toUpperCase();
    if(code&&countries.some(x=>x[0]===code))destination.value=code;
    current={lat:Number(item.lat),lon:Number(item.lon),countryCode:code,label:parts.slice(0,3).join(", ")||city};
    $("fsg-emg-status").textContent=copy[lang()].locationFound+" "+current.label;
    renderResults();
  }
  $("fsg-emg-search").addEventListener("click",async()=>{
    const city=$("fsg-emg-city").value.trim();if(!city){$("fsg-emg-status").textContent=copy[lang()].noLocation;return;}
    $("fsg-emg-status").textContent=copy[lang()].locating;
    try{await geocodeCity(city);}catch{$("fsg-emg-status").textContent=copy[lang()].cityError;}
  });
  $("fsg-emg-city").addEventListener("keydown",e=>{if(e.key==="Enter")$("fsg-emg-search").click();});
  $("fsg-emg-gps").addEventListener("click",()=>{
    const t=copy[lang()];
    if(!navigator.geolocation){$("fsg-emg-status").textContent=t.locationFail;return;}
    $("fsg-emg-status").textContent=t.gpsWait;
    navigator.geolocation.getCurrentPosition(async pos=>{
      try{
        const {latitude,longitude}=pos.coords;
        const response=await fetch("/api/emergency/geocode",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({lat:latitude,lon:longitude})});
        if(!response.ok)throw new Error("reverse");
        const data=await response.json(),place=data.results?.[0];if(!place)throw new Error("reverse-not-found");
        const code=String(place.country_code||"").toUpperCase();
        if(code&&countries.some(x=>x[0]===code))destination.value=code;
        const label=String(place.display_name||place.name||"");
        current={lat:latitude,lon:longitude,countryCode:code,label:label.split(",").slice(0,3).join(", ")||latitude.toFixed(3)+", "+longitude.toFixed(3)};
        $("fsg-emg-city").value=current.label;
        $("fsg-emg-status").textContent=t.locationFound+" "+current.label;
        renderResults();
      }catch{$("fsg-emg-status").textContent=t.locationFail;}
    },err=>{$("fsg-emg-status").textContent=err.code===1?t.gpsDenied:t.locationFail;},{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
  });
  destination.addEventListener("change",()=>{if(current){current.countryCode=destination.value;renderResults();}});
  passport.addEventListener("change",()=>{if(current)renderResults();});
  langEl?.addEventListener("change",render);
  window.addEventListener("fsg:language-changed",render);
  render();
})();
