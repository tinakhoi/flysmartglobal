/* FLYSMARTGLOBAL native Aviasales pre-filled flight search.
 * The form stays on FSG; only the user's Search action opens the affiliate search.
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
      #fsg-native-flight-form input{box-sizing:border-box;width:100%;min-width:0;padding:12px;border:1px solid #cbd5e1;border-radius:9px;color:#10233f;background:#fff}
      #fsg-native-flight-form button{grid-column:1/-1;padding:14px;border:0;border-radius:10px;background:#1264d8;color:white;font-size:16px;font-weight:750;cursor:pointer}
      #fsg-native-flight-form .fsg-flight-wide{grid-column:1/-1}
      #fsg-native-flight-form .fsg-flight-brand{grid-column:1/-1;margin:0;font-size:12px;color:#52647d}#fsg-native-flight-form .fsg-flight-brand a{color:#1264d8;font-weight:700}#fsg-native-flight-form .fsg-flight-note{grid-column:1/-1;margin:0;font-size:12px;line-height:1.5;color:#64748b}
      @media(max-width:560px){#fsg-native-flight-form{grid-template-columns:1fr}#fsg-native-flight-form .fsg-flight-wide{grid-column:auto}}
    </style>
    <div><label for="fsg-flight-origin" data-i18n="origin"></label><input id="fsg-flight-origin" name="origin" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" placeholder="e.g. MEX" autocomplete="off" required></div>
    <div><label for="fsg-flight-destination" data-i18n="destination"></label><input id="fsg-flight-destination" name="destination" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" placeholder="e.g. JFK" autocomplete="off" required></div>
    <div><label for="fsg-flight-depart" data-i18n="depart"></label><input id="fsg-flight-depart" name="depart" type="date" required></div>
    <div><label for="fsg-flight-return" data-i18n="return"></label><input id="fsg-flight-return" name="return" type="date"></div>
    <div class="fsg-flight-wide"><label for="fsg-flight-adults" data-i18n="adults"></label><input id="fsg-flight-adults" name="adults" type="number" min="1" max="9" step="1" value="1" required></div>
    <button type="submit" data-i18n="search"></button>
    <p class="fsg-flight-brand">Powered by <strong>Aviasales</strong> · <a id="fsg-aviasales-direct-link" href="https://www.aviasales.com/?marker=825546&trs=620597&shmarker=825546.flight_search&locale=en" target="_blank" rel="sponsored nofollow noopener" data-i18n="openAviasales">Visit Aviasales</a></p>
    <p class="fsg-flight-note" data-i18n="note"></p>
  `;
  host.appendChild(form);
  const words={
    en:{origin:"From (3-letter airport/city code)",destination:"To (3-letter airport/city code)",depart:"Departure",return:"Return (optional)",adults:"Adults",search:"Search flights",openAviasales:"Visit Aviasales",note:"Your search opens on Aviasales with the FLYSMARTGLOBAL partner marker. Prices and booking are handled by the provider.",sameAirport:"Choose two different airports or cities."},
    es:{origin:"Origen (código de aeropuerto/ciudad de 3 letras)",destination:"Destino (código de aeropuerto/ciudad de 3 letras)",depart:"Salida",return:"Regreso (opcional)",adults:"Adultos",search:"Buscar vuelos",openAviasales:"Visitar Aviasales",note:"La búsqueda se abrirá en Aviasales con el identificador de socio de FLYSMARTGLOBAL. El proveedor gestiona los precios y la reserva.",sameAirport:"Elige dos aeropuertos o ciudades diferentes."},
    vi:{origin:"Điểm khởi hành (mã sân bay/thành phố 3 chữ)",destination:"Điểm đến (mã sân bay/thành phố 3 chữ)",depart:"Ngày khởi hành",return:"Ngày về (không bắt buộc)",adults:"Số người lớn",search:"Tìm chuyến bay",openAviasales:"Mở Aviasales",note:"Kết quả tìm kiếm mở trên Aviasales cùng mã đối tác FLYSMARTGLOBAL. Nhà cung cấp chịu trách nhiệm về giá và đặt vé.",sameAirport:"Hãy chọn hai sân bay hoặc thành phố khác nhau."}
  };
  const lang=()=>["en","es","vi"].includes(document.getElementById("language")?.value)?document.getElementById("language").value:"en";
  function translate(){const current=lang(),t=words[current],direct=form.querySelector("#fsg-aviasales-direct-link");form.querySelectorAll("[data-i18n]").forEach(el=>{el.textContent=t[el.dataset.i18n];});if(direct){const locale=current==="es"?"es":"en";direct.href="https://www.aviasales.com/?marker=825546&trs=620597&shmarker=825546.flight_search&locale="+locale;}}
  const depart=form.querySelector("#fsg-flight-depart"),ret=form.querySelector("#fsg-flight-return");
  const today=new Date();const iso=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");
  depart.min=iso;ret.min=iso;
  depart.addEventListener("change",()=>{ret.min=depart.value||iso;if(ret.value&&ret.value<depart.value)ret.value="";});
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const origin=form.origin.value.trim().toUpperCase(),dest=form.destination.value.trim().toUpperCase(),departure=depart.value,returnDate=ret.value,adults=Number(form.adults.value);
    if(origin===dest&&/^[A-Z]{3}$/.test(origin)){form.querySelector("#fsg-flight-destination").setCustomValidity(words[lang()].sameAirport);form.reportValidity();form.querySelector("#fsg-flight-destination").setCustomValidity("");return;}if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(dest)||!departure||adults<1||adults>9||!Number.isInteger(adults)||(returnDate&&returnDate<departure)){form.reportValidity();return;}
    const ddmm=d=>d.slice(8,10)+d.slice(5,7);
    const params=origin+ddmm(departure)+dest+(returnDate?ddmm(returnDate):"")+String(adults);
    const locale=lang()==="es"?"es":"en";
    const url="https://www.aviasales.com/?params="+encodeURIComponent(params)+"&marker=825546&trs=620597&shmarker=825546.flight_search&locale="+locale;
    window.dispatchEvent(new CustomEvent("fsg:flight-search",{detail:{origin,destination:dest,departure,returnDate}}));
    const outbound=document.createElement("a");outbound.href=url;outbound.target="_blank";outbound.rel="sponsored nofollow noopener";outbound.style.display="none";document.body.appendChild(outbound);outbound.click();outbound.remove();
  });
  document.getElementById("language")?.addEventListener("change",translate);
  window.addEventListener("fsg:language-changed",translate);
  translate();
})();
