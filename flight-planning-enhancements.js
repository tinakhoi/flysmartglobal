/* FSG flight planning enhancements: structured multi-city routes, ranked cached fares, and opt-in price alerts. */
(function(){
 "use strict";
 const root=document.getElementById("fsg-trip-planning");if(!root||root.dataset.enhanced==="1")return;root.dataset.enhanced="1";
 const $=id=>document.getElementById(id),lang=()=>["en","es","vi"].includes($("language")?.value)?$("language").value:"en";
 const words={
 en:{stops:"Add your stops in travel order",stop:"Stop",add:"Add stop",remove:"Remove",routeHint:"Add each city or airport in the order you plan to visit. The route is passed to the trip planner; it does not book flights.",alertTitle:"Create a flight price alert",alertText:"Save a target price for this route and month. Checks run on the six-hour schedule and require an account, partner fare data and configured email delivery.",target:"Notify me at or below",save:"Save price alert",loading:"Saving…",saved:"Alert saved to your account.",signIn:"Please sign in to save price alerts.",savedList:"Your saved price alerts",noAlerts:"No saved alerts yet.",disable:"Turn off",disabled:"Alert turned off.",monitorOff:"Price alert saved, but this API has no fare-source token. Configure the token in both the website API and scheduled Worker before checks can run.",emailOff:"Email settings are not detected here. Configure Resend on the scheduled Worker too; confirm recent checks in your account.",monitorOn:"Fare-source and email settings are detected here. The scheduled Worker must also use the same settings; check the last-checked time before relying on alerts. Fares are indicative cached data.",checked:"Last checked",lastPrice:"Latest cached fare",checkError:"Latest check needs attention",active:"Active",off:"Off",limitReached:"You can keep up to 20 active alerts. Turn one off before adding another.",error:"Could not save or load alerts. Please try again.",cheapest:"Lowest cached fare",noToken:"Live fare source is not configured. Ask the site administrator to connect the Travelpayouts API token.",found:"Lowest cached fare first. These are indicative partner cache results, not live quotes."},
 es:{stops:"Añade las paradas en orden",stop:"Parada",add:"Añadir parada",remove:"Eliminar",routeHint:"Añade cada ciudad o aeropuerto en el orden del viaje. La ruta se envía al planificador; no reserva vuelos.",alertTitle:"Crear alerta de precio",alertText:"Guarda un precio objetivo para esta ruta y mes. Las comprobaciones se ejecutan cada seis horas y requieren una cuenta, datos de tarifas del socio y correo configurado.",target:"Avisarme si el precio es igual o inferior a",save:"Guardar alerta",loading:"Guardando…",saved:"Alerta guardada en tu cuenta.",signIn:"Inicia sesión para guardar alertas.",savedList:"Tus alertas guardadas",noAlerts:"Todavía no hay alertas.",disable:"Desactivar",disabled:"Alerta desactivada.",monitorOff:"Alerta guardada, pero esta API no tiene token de tarifas. Configúralo en la API del sitio y en el Worker programado.",emailOff:"No se detecta el correo aquí. Configura Resend también en el Worker y comprueba la última revisión.",monitorOn:"Aquí se detectan la fuente de tarifas y el correo. El Worker programado también debe tener la misma configuración; revisa la última comprobación. Los precios son orientativos.",checked:"Última comprobación",lastPrice:"Última tarifa almacenada",checkError:"La última comprobación requiere atención",active:"Activa",off:"Desactivada",limitReached:"Puedes tener hasta 20 alertas activas. Desactiva una antes de añadir otra.",error:"No se pudieron guardar o cargar las alertas.",cheapest:"Tarifa almacenada más baja",noToken:"La fuente de tarifas no está configurada. El administrador debe conectar el token API de Travelpayouts.",found:"Primero se muestra la tarifa almacenada más baja. No es una cotización en tiempo real."},
 vi:{stops:"Thêm các điểm dừng theo thứ tự hành trình",stop:"Điểm dừng",add:"Thêm điểm dừng",remove:"Xóa",routeHint:"Thêm từng thành phố hoặc sân bay theo thứ tự bạn muốn đi. Tuyến này được gửi cho công cụ lập kế hoạch, không tự đặt vé.",alertTitle:"Tạo cảnh báo giá vé",alertText:"Lưu mức giá mục tiêu cho tuyến và tháng này. Kiểm tra chạy theo lịch sáu giờ một lần; cần tài khoản, dữ liệu giá từ đối tác và dịch vụ email được cấu hình.",target:"Thông báo khi giá bằng hoặc thấp hơn",save:"Lưu cảnh báo giá",loading:"Đang lưu…",saved:"Đã lưu cảnh báo vào tài khoản.",signIn:"Vui lòng đăng nhập để lưu cảnh báo giá.",savedList:"Cảnh báo giá đã lưu",noAlerts:"Chưa có cảnh báo nào.",disable:"Tắt",disabled:"Đã tắt cảnh báo.",monitorOff:"Đã lưu cảnh báo nhưng API này chưa có token giá. Cần cấu hình token cho cả API website và Worker chạy định kỳ.",emailOff:"Chưa phát hiện cấu hình email tại đây. Cần cấu hình Resend trên Worker định kỳ và kiểm tra lần cập nhật gần nhất.",monitorOn:"Đã phát hiện cấu hình nguồn giá và email tại đây. Worker định kỳ cũng phải dùng cùng cấu hình; hãy kiểm tra lần cập nhật gần nhất. Giá chỉ mang tính tham khảo.",checked:"Kiểm tra gần nhất",lastPrice:"Giá lưu gần nhất",checkError:"Lần kiểm tra gần nhất cần được chú ý",active:"Đang bật",off:"Đã tắt",limitReached:"Bạn có thể giữ tối đa 20 cảnh báo đang bật. Hãy tắt một cảnh báo trước khi thêm mới.",error:"Không thể lưu hoặc tải cảnh báo. Vui lòng thử lại.",cheapest:"Giá lưu thấp nhất",noToken:"Nguồn giá chưa được cấu hình. Quản trị viên cần kết nối Travelpayouts API token.",found:"Giá lưu thấp nhất được xếp lên đầu. Đây là dữ liệu tham khảo, không phải báo giá trực tiếp."}
 };
 const t=()=>words[lang()];
 // Structured stop builder; existing destination field remains the canonical value consumed by the AI planner and My Trips.
 const destination=$("fsg-tp-destination"),hint=$("fsg-tp-destination-hint");
 if(destination&&hint){
  const box=document.createElement("div");box.className="fsg-route-builder fsg-tp-wide";box.innerHTML='<strong class="fsg-route-title"></strong><div class="fsg-route-stops"></div><button type="button" class="fsg-route-add"></button><p class="fsg-route-hint"></p>';
  hint.insertAdjacentElement("afterend",box);
  const stops=box.querySelector(".fsg-route-stops");
  function renderStops(values){
   stops.replaceChildren();
   values.forEach((value,index)=>{
    const row=document.createElement("div");row.className="fsg-route-stop";
    const label=document.createElement("label");label.textContent=t().stop+" "+(index+1);
    const input=document.createElement("input");input.type="text";input.maxLength=80;input.value=value;input.placeholder=lang()==="vi"?"Ví dụ: Tokyo":lang()==="es"?"Ejemplo: Tokio":"e.g. Tokyo";
    input.setAttribute("aria-label",label.textContent);input.addEventListener("input",sync);
    const remove=document.createElement("button");remove.type="button";remove.textContent=t().remove;remove.disabled=values.length<=1;remove.addEventListener("click",()=>{const next=currentStops().filter((_,i)=>i!==index);renderStops(next);sync();});
    row.append(label,input,remove);stops.append(row);
   });
   box.querySelector(".fsg-route-add").disabled=values.length>=6;
  }
  function currentStops(){return [...stops.querySelectorAll("input")].map(x=>x.value.trim());}
  function sync(){const vals=currentStops().filter(Boolean);if(vals.length)destination.value=vals.join(" → ");else destination.value="";}
  box.querySelector(".fsg-route-add").addEventListener("click",()=>{const vals=currentStops();if(vals.length<6){vals.push("");renderStops(vals);stops.querySelector("input:last-of-type")?.focus();}});
  function translateRoute(){box.querySelector(".fsg-route-title").textContent=t().stops;box.querySelector(".fsg-route-add").textContent="+ "+t().add;box.querySelector(".fsg-route-hint").textContent=t().routeHint;const vals=currentStops();renderStops(vals.length?vals:[""]);sync();}
  renderStops([""]);translateRoute();$("language")?.addEventListener("change",translateRoute);window.addEventListener("fsg:language-changed",translateRoute);
  destination.addEventListener("input",()=>{if(!destination.value.includes("→")){const input=stops.querySelector("input");if(input)input.value=destination.value;}});
 }
 // Sort cached fare calendar rows from lowest to highest, and visually mark the lowest result.
 const results=$("fsg-tp-fare-results");
 if(results){
  const observer=new MutationObserver(()=>{
   const table=results.querySelector("table"),body=table?.querySelector("tbody");if(!body)return;
   const rows=[...body.rows];rows.sort((a,b)=>Number(a.dataset.price||0)-Number(b.dataset.price||0));
   rows.forEach((row,i)=>{body.append(row);row.classList.toggle("fsg-lowest-fare",i===0);});
   const note=results.querySelector(".fsg-tp-note");if(note)note.textContent=t().found;
  });observer.observe(results,{childList:true,subtree:true});
 }
 const farePanel=root.querySelector(".fsg-tp-fare-panel");
 if(farePanel){
  const panel=document.createElement("section");panel.className="fsg-price-alert-panel";panel.innerHTML='<h3 class="fsg-alert-title"></h3><p class="fsg-alert-copy"></p><form class="fsg-alert-form"><label>Origin<input name="origin" maxlength="3" pattern="[A-Za-z]{3}" required></label><label>Destination<input name="destination" maxlength="3" pattern="[A-Za-z]{3}" required></label><label>Travel month<input name="month" type="month" required></label><label>Currency<select name="currency"><option>USD</option><option>MXN</option><option>EUR</option><option>VND</option></select></label><label class="fsg-alert-target"></label><button type="submit" class="fsg-tp-primary"></button></form><p class="fsg-alert-status" role="status" aria-live="polite"></p><h4 class="fsg-alert-list-title"></h4><div class="fsg-alert-list"></div>';
  farePanel.append(panel);
  const form=panel.querySelector("form"),status=panel.querySelector(".fsg-alert-status"),list=panel.querySelector(".fsg-alert-list");
  const now=new Date(),month=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");form.elements.month.min=month;form.elements.month.value=month;
  const targetInput=document.createElement("input");targetInput.type="number";targetInput.name="targetPrice";targetInput.min="0.01";targetInput.step="0.01";targetInput.required=true;targetInput.placeholder="e.g. 250";
  const targetLabel=panel.querySelector(".fsg-alert-target");targetLabel.append(document.createTextNode(t().target+" "),targetInput);
  function fillFromCalendar(){form.elements.origin.value=$("fsg-tp-fare-origin").value.trim().toUpperCase();form.elements.destination.value=$("fsg-tp-fare-destination").value.trim().toUpperCase();form.elements.month.value=$("fsg-tp-fare-month").value||month;form.elements.currency.value=$("fsg-tp-currency").value;targetInput.step=form.elements.currency.value==="VND"?"1":"0.01";}
  $("fsg-tp-fare-search").addEventListener("click",fillFromCalendar);
  function translateAlert(){panel.querySelector(".fsg-alert-title").textContent=t().alertTitle;panel.querySelector(".fsg-alert-copy").textContent=t().alertText;targetLabel.firstChild&&(targetLabel.firstChild.textContent=t().target+" ");panel.querySelector("button[type=submit]").textContent=t().save;panel.querySelector(".fsg-alert-list-title").textContent=t().savedList;form.querySelector('[name=origin]').previousSibling.textContent=lang()==="vi"?"Mã nơi đi":lang()==="es"?"Origen":"Origin";form.querySelector('[name=destination]').previousSibling.textContent=lang()==="vi"?"Mã nơi đến":lang()==="es"?"Destino":"Destination";form.querySelector('[name=month]').previousSibling.textContent=lang()==="vi"?"Tháng bay":lang()==="es"?"Mes de viaje":"Travel month";form.querySelector('[name=currency]').previousSibling.textContent=lang()==="vi"?"Tiền tệ":lang()==="es"?"Moneda":"Currency";}
  async function loadAlerts(){
   try{
    const r=await fetch("/api/flights/price-alerts",{credentials:"same-origin"});if(r.status===401){list.textContent=t().signIn;return;}const d=await r.json();if(!r.ok||!d.ok)throw new Error();
    list.replaceChildren();if(!d.alerts.length){list.textContent=t().noAlerts;return;}
    d.alerts.forEach(a=>{const row=document.createElement("div");row.className="fsg-alert-row";const text=document.createElement("span");text.textContent=a.origin+" → "+a.destination+" · "+a.travelMonth+" · ≤ "+(a.targetPriceMinor/(a.currency==="VND"?1:100)).toFixed(a.currency==="VND"?0:2)+" "+a.currency+" · "+(a.active?t().active:t().off)+(a.lastCheckedAt?" · "+t().checked+": "+new Date(a.lastCheckedAt).toLocaleString(lang()):"")+(a.lastPriceMinor!==null&&a.lastPriceMinor!==undefined?" · "+t().lastPrice+": "+new Intl.NumberFormat(lang(),{style:"currency",currency:a.currency,maximumFractionDigits:a.currency==="VND"?0:2}).format(a.lastPriceMinor/(a.currency==="VND"?1:100)):"")+(a.lastError?" · "+t().checkError:"");const btn=document.createElement("button");btn.type="button";btn.textContent=t().disable;btn.disabled=!a.active;btn.addEventListener("click",async()=>{const response=await fetch("/api/flights/price-alerts/"+encodeURIComponent(a.id),{method:"DELETE",credentials:"same-origin"});if(response.ok){status.textContent=t().disabled;loadAlerts();}});row.append(text,btn);list.append(row);});
    if(!d.fareSourceConfigured)status.textContent=t().monitorOff;else if(!d.emailConfigured)status.textContent=t().emailOff;else status.textContent=t().monitorOn;
   }catch{status.textContent=t().error;}
  }
  form.addEventListener("submit",async e=>{
   e.preventDefault();const button=form.querySelector("button");button.disabled=true;button.textContent=t().loading;status.textContent="";
   const currency=form.elements.currency.value;targetInput.step=currency==="VND"?"1":"0.01";const payload={origin:form.elements.origin.value.trim().toUpperCase(),destination:form.elements.destination.value.trim().toUpperCase(),month:form.elements.month.value,currency,targetPrice:Number(targetInput.value)};
   try{const r=await fetch("/api/flights/price-alerts",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(r.status===401){status.textContent=t().signIn;return;}if(r.status===429){status.textContent=t().limitReached;return;}if(!r.ok||!d.ok)throw new Error();status.textContent=t().saved;await loadAlerts();}
   catch{status.textContent=t().error;}finally{button.disabled=false;button.textContent=t().save;}
  });
  translateAlert();$("language")?.addEventListener("change",translateAlert);window.addEventListener("fsg:language-changed",translateAlert);loadAlerts();
 }
 const style=document.createElement("style");style.textContent=`
 #fsg-trip-planning .fsg-route-builder{margin:8px 0 12px;padding:12px;border:1px solid #dce5f0;border-radius:10px;background:#f7faff}
 #fsg-trip-planning .fsg-route-title{display:block;margin-bottom:9px;color:#142b49;font-size:13px}
 #fsg-trip-planning .fsg-route-stop{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;margin:8px 0}
 #fsg-trip-planning .fsg-route-stop label{grid-column:1/-1;margin:0}
 #fsg-trip-planning .fsg-route-stop button{padding:9px;background:#edf1f6;color:#334155}
 #fsg-trip-planning .fsg-route-add{margin-top:6px;background:#e7effb;color:#174a86}
 #fsg-trip-planning .fsg-route-hint,#fsg-trip-planning .fsg-alert-copy{font-size:12px;line-height:1.55;color:#64748b}
 #fsg-trip-planning .fsg-lowest-fare{font-weight:800;background:#eef8f3}
 #fsg-trip-planning .fsg-price-alert-panel{margin-top:16px;padding:16px;border:1px solid #dce5f0;border-radius:13px;background:#f8fbff}
 #fsg-trip-planning .fsg-alert-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #fsg-trip-planning .fsg-alert-form label{display:block;font-size:12px}
 #fsg-trip-planning .fsg-alert-form input,#fsg-trip-planning .fsg-alert-form select{margin-top:5px}
 #fsg-trip-planning .fsg-alert-form button{grid-column:1/-1}
 #fsg-trip-planning .fsg-alert-status{font-size:12px;color:#53657a;line-height:1.5}
 #fsg-trip-planning .fsg-alert-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #e1e8f0;font-size:12px}
 #fsg-trip-planning .fsg-alert-row button{background:#edf1f6;color:#334155;white-space:nowrap}
 @media(max-width:560px){#fsg-trip-planning .fsg-alert-form{grid-template-columns:1fr}#fsg-trip-planning .fsg-alert-row{align-items:flex-start;flex-direction:column}}
 `;document.head.append(style);
})();
