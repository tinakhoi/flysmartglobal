/* FLYSMARTGLOBAL native Aviasales flight search with hierarchical global airport picker.
 * Airport candidates: OurAirports public-domain dataset; IATA codes are not guaranteed by that source.
 * The provider handles live fares, availability, booking and payment.
 */
(() => {
  "use strict";
  const host=document.querySelector("#flights .widget-area");
  if(!host||document.getElementById("fsg-native-flight-form"))return;
  host.replaceChildren();
  const form=document.createElement("form");form.id="fsg-native-flight-form";
  form.innerHTML=`
    <style>
      #fsg-native-flight-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:18px;border:1px solid #d9e3ef;border-radius:14px;background:#fff;box-shadow:0 8px 24px #10233f0d}
      #fsg-native-flight-form label{display:block;font-weight:650;font-size:13px;color:#26364d;margin-bottom:6px}
      #fsg-native-flight-form input,#fsg-native-flight-form select{box-sizing:border-box;width:100%;min-width:0;padding:12px;border:1px solid #cbd5e1;border-radius:9px;color:#10233f;background:#fff}
      #fsg-native-flight-form button{grid-column:1/-1;padding:14px;border:0;border-radius:10px;background:#1264d8;color:white;font-size:16px;font-weight:750;cursor:pointer}
      #fsg-native-flight-form .fsg-flight-wide{grid-column:1/-1}
      #fsg-native-flight-form .fsg-flight-brand{grid-column:1/-1;margin:0;font-size:12px;color:#52647d}#fsg-native-flight-form .fsg-flight-brand a{color:#1264d8;font-weight:700}
      #fsg-native-flight-form .fsg-flight-note,#fsg-native-flight-form .fsg-airport-status{grid-column:1/-1;margin:0;font-size:12px;line-height:1.5;color:#64748b}
      @media(max-width:560px){#fsg-native-flight-form{grid-template-columns:1fr}#fsg-native-flight-form .fsg-flight-wide{grid-column:auto}}
    </style>
    <div class="fsg-flight-wide"><label for="fsg-flight-origin-country" data-i18n="originCountry"></label><select id="fsg-flight-origin-country" required><option value="">—</option></select></div>
    <div class="fsg-flight-wide"><label for="fsg-flight-origin" data-i18n="origin"></label><select id="fsg-flight-origin" name="origin" required disabled><option value="">—</option></select></div>
    <div class="fsg-flight-wide"><label for="fsg-flight-destination-country" data-i18n="destinationCountry"></label><select id="fsg-flight-destination-country" required><option value="">—</option></select></div>
    <div class="fsg-flight-wide"><label for="fsg-flight-destination" data-i18n="destination"></label><select id="fsg-flight-destination" name="destination" required disabled><option value="">—</option></select></div>
    <p class="fsg-airport-status" id="fsg-airport-status" role="status" aria-live="polite"></p>
    <div><label for="fsg-flight-depart" data-i18n="depart"></label><input id="fsg-flight-depart" name="depart" type="date" required></div>
    <div><label for="fsg-flight-return" data-i18n="return"></label><input id="fsg-flight-return" name="return" type="date"></div>
    <div class="fsg-flight-wide"><label for="fsg-flight-adults" data-i18n="adults"></label><input id="fsg-flight-adults" name="adults" type="number" min="1" max="9" step="1" value="1" required></div>
    <button type="submit" data-i18n="search"></button>
    <p class="fsg-flight-brand">Powered by <strong>Aviasales</strong> · <a id="fsg-aviasales-direct-link" href="https://www.aviasales.com/?marker=825546&trs=620597&shmarker=825546.flight_search&locale=en" target="_blank" rel="sponsored nofollow noopener" data-i18n="openAviasales">Visit Aviasales</a></p>
    <p class="fsg-flight-note" data-i18n="note"></p>
  `;
  host.appendChild(form);
  const words={
    en:{originCountry:"Departure country",origin:"Departure airport",destinationCountry:"Destination country",destination:"Destination airport",depart:"Departure",return:"Return (optional)",adults:"Adults",search:"Search flights",openAviasales:"Visit Aviasales",note:"Select a country first, then an airport. Airport data is sourced from OurAirports; verify codes and schedules with the airline/provider. Prices and booking are handled by Aviasales.",loading:"Loading global airport directory…",loaded:"Airport directory loaded. Choose a country, then an airport.",loadError:"Airport directory unavailable. Please try again later.",chooseCountry:"Choose a country",chooseAirport:"Choose an airport",noAirports:"No listed IATA airports for this country.",sameAirport:"Choose two different airports or cities.",invalidDates:"Return date must be on or after departure."},
    es:{originCountry:"País de salida",origin:"Aeropuerto de salida",destinationCountry:"País de destino",destination:"Aeropuerto de destino",depart:"Salida",return:"Regreso (opcional)",adults:"Adultos",search:"Buscar vuelos",openAviasales:"Visitar Aviasales",note:"Primero selecciona un país y después un aeropuerto. Los datos proceden de OurAirports; confirma códigos y horarios con la aerolínea/proveedor. Aviasales gestiona precios y reservas.",loading:"Cargando el directorio mundial de aeropuertos…",loaded:"Directorio cargado. Elige un país y después un aeropuerto.",loadError:"El directorio no está disponible. Inténtalo más tarde.",chooseCountry:"Selecciona un país",chooseAirport:"Selecciona un aeropuerto",noAirports:"No hay aeropuertos IATA registrados para este país.",sameAirport:"Elige dos aeropuertos o ciudades diferentes.",invalidDates:"La fecha de regreso debe ser igual o posterior a la salida."},
    vi:{originCountry:"Quốc gia khởi hành",origin:"Sân bay khởi hành",destinationCountry:"Quốc gia điểm đến",destination:"Sân bay điểm đến",depart:"Ngày khởi hành",return:"Ngày về (không bắt buộc)",adults:"Số người lớn",search:"Tìm chuyến bay",openAviasales:"Mở Aviasales",note:"Chọn quốc gia trước, sau đó chọn sân bay. Dữ liệu sân bay lấy từ OurAirports; hãy xác nhận mã và lịch bay với hãng bay/nhà cung cấp. Giá và đặt vé do Aviasales xử lý.",loading:"Đang tải danh bạ sân bay toàn cầu…",loaded:"Đã tải danh bạ. Hãy chọn quốc gia rồi chọn sân bay.",loadError:"Danh bạ sân bay tạm thời không khả dụng. Vui lòng thử lại sau.",chooseCountry:"Chọn quốc gia",chooseAirport:"Chọn sân bay",noAirports:"Không có sân bay IATA được liệt kê tại quốc gia này.",sameAirport:"Hãy chọn hai sân bay hoặc thành phố khác nhau.",invalidDates:"Ngày về phải bằng hoặc sau ngày khởi hành."}
  };
  const lang=()=>["en","es","vi"].includes(document.getElementById("language")?.value)?document.getElementById("language").value:"en";
  const originCountry=form.querySelector("#fsg-flight-origin-country"),origin=form.querySelector("#fsg-flight-origin"),destCountry=form.querySelector("#fsg-flight-destination-country"),dest=form.querySelector("#fsg-flight-destination"),status=form.querySelector("#fsg-airport-status");
  let directoryPromise=null,airports=[],countries=[];
  function csvRows(text){
    const rows=[];let row=[],field="",quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i],next=text[i+1];if(quoted){if(c==='"'&&next==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"')quoted=true;else if(c===","){row.push(field);field="";}else if(c==="\n"){row.push(field.replace(/\r$/,""));rows.push(row);row=[];field="";}else field+=c;}
    if(field.length||row.length){row.push(field.replace(/\r$/,""));rows.push(row);}return rows;
  }
  async function loadDirectory(){
    if(directoryPromise)return directoryPromise;
    directoryPromise=(async()=>{
      const base="https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/";
      const [a,c]=await Promise.all([fetch(base+"airports.csv",{cache:"force-cache"}),fetch(base+"countries.csv",{cache:"force-cache"})]);
      if(!a.ok||!c.ok)throw new Error("Airport data unavailable");
      const [at,ct]=await Promise.all([a.text(),c.text()]);
      const ar=csvRows(at),ah=ar.shift(),ci=Object.fromEntries(["type","name","iso_country","iata_code","municipality","scheduled_service"].map(k=>[k,ah.indexOf(k)]));
      airports=ar.map(r=>({type:r[ci.type],name:r[ci.name],country:r[ci.iso_country],code:r[ci.iata_code],city:r[ci.municipality],scheduled:r[ci.scheduled_service]})).filter(x=>x.code&&/^[A-Z]{3}$/.test(x.code)&&["large_airport","medium_airport","small_airport"].includes(x.type));
      const cr=csvRows(ct),ch=cr.shift(),ix=Object.fromEntries(["code","name"].map(k=>[k,ch.indexOf(k)]));
      countries=cr.map(r=>({code:r[ix.code],name:r[ix.name]})).filter(x=>x.code&&x.name).sort((x,y)=>x.name.localeCompare(y.name));
      if(!airports.length||!countries.length)throw new Error("Empty airport directory");
      return true;
    })().catch(error=>{directoryPromise=null;throw error;});
    return directoryPromise;
  }
  function fillCountries(select){
    const t=words[lang()];select.replaceChildren(new Option(t.chooseCountry,""));
    countries.forEach(c=>select.add(new Option(c.name+" ("+c.code+")",c.code)));
  }
  function fillAirports(country,select){
    const t=words[lang()];select.replaceChildren(new Option(t.chooseAirport,""));
    const rows=airports.filter(a=>a.country===country).sort((a,b)=>(a.city||a.name).localeCompare(b.city||b.name)||a.name.localeCompare(b.name));
    rows.forEach(a=>select.add(new Option(a.code+" — "+a.name+(a.city?", "+a.city:""),a.code)));
    select.disabled=!rows.length;
    if(!rows.length)select.options[0].textContent=t.noAirports;
  }
  async function initDirectory(){
    status.textContent=words[lang()].loading;originCountry.disabled=true;destCountry.disabled=true;
    try{await loadDirectory();fillCountries(originCountry);fillCountries(destCountry);originCountry.disabled=false;destCountry.disabled=false;status.textContent=words[lang()].loaded;}
    catch{status.textContent=words[lang()].loadError;}
  }
  originCountry.addEventListener("change",()=>{fillAirports(originCountry.value,origin);});
  destCountry.addEventListener("change",()=>{fillAirports(destCountry.value,dest);});
  const depart=form.querySelector("#fsg-flight-depart"),ret=form.querySelector("#fsg-flight-return");
  const today=new Date(),iso=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");depart.min=iso;ret.min=iso;
  depart.addEventListener("change",()=>{ret.min=depart.value||iso;if(ret.value&&ret.value<depart.value)ret.value="";});
  function translate(){
    const current=lang(),t=words[current],direct=form.querySelector("#fsg-aviasales-direct-link");
    form.querySelectorAll("[data-i18n]").forEach(el=>{el.textContent=t[el.dataset.i18n];});
    if(direct){const locale=current==="es"?"es":"en";direct.href="https://www.aviasales.com/?marker=825546&trs=620597&shmarker=825546.flight_search&locale="+locale;}
    if(countries.length){const oc=originCountry.value,dc=destCountry.value;fillCountries(originCountry);fillCountries(destCountry);originCountry.value=oc;destCountry.value=dc;if(oc)fillAirports(oc,origin);if(dc)fillAirports(dc,dest);}
  }
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const from=origin.value.trim().toUpperCase(),to=dest.value.trim().toUpperCase(),departure=depart.value,returnDate=ret.value,adults=Number(form.adults.value),current=lang(),t=words[current];
    if(from&&from===to){dest.setCustomValidity(t.sameAirport);form.reportValidity();dest.setCustomValidity("");return;}
    if(!from||!to||!departure||adults<1||adults>9||!Number.isInteger(adults)||(returnDate&&returnDate<departure)){if(returnDate&&returnDate<departure)ret.setCustomValidity(t.invalidDates);form.reportValidity();ret.setCustomValidity("");return;}
    const ddmm=d=>d.slice(8,10)+d.slice(5,7),params=from+ddmm(departure)+to+(returnDate?ddmm(returnDate):"")+String(adults),locale=current==="es"?"es":"en";
    window.dispatchEvent(new CustomEvent("fsg:flight-search",{detail:{origin:from,destination:to,originCountry:originCountry.value,destinationCountry:destCountry.value,departure,returnDate}}));
    const outbound=document.createElement("a");outbound.href="https://www.aviasales.com/?params="+encodeURIComponent(params)+"&marker=825546&trs=620597&shmarker=825546.flight_search&locale="+locale;outbound.target="_blank";outbound.rel="sponsored nofollow noopener";outbound.style.display="none";document.body.appendChild(outbound);outbound.click();outbound.remove();
  });
  document.getElementById("language")?.addEventListener("change",translate);window.addEventListener("fsg:language-changed",translate);
  translate();initDirectory();
})();