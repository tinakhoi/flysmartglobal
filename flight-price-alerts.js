/* FLYSMARTGLOBAL A7 — account-owned flight price alerts */
(function(){
  "use strict";
  if(window.__FSG_PRICE_ALERTS__)return;
  window.__FSG_PRICE_ALERTS__=true;
  const copy={
    en:{title:"Flight price alerts",intro:"Get one email when cached partner fare data shows your target price or lower. Sign in is required.",origin:"Origin IATA code",destination:"Destination IATA code",month:"Travel month",currency:"Currency",market:"Market",target:"Target price",consent:"I confirm I can access my account email and agree to receive one email when a matching fare is found. Partner fares are cached estimates, not guaranteed live prices.",create:"Create price alert",loading:"Creating…",signin:"Sign in to create and manage alerts.",unconfigured:"Email alerts or fare data are not configured yet. No alert has been created.",list:"Your alerts",refresh:"Refresh",cancel:"Cancel alert",cancelled:"Alert cancelled.",created:"Alert created. We will check partner fare data periodically for up to 30 days.",none:"No alerts yet.",source:"Source: Travelpayouts Aviasales cached fare data. Checks run periodically; fare availability and final prices may change. Maximum 10 active alerts per account.",statuses:{active:"Active",triggered:"Price matched — email sent",cancelled:"Cancelled",expired:"Expired"},error:"Could not complete this request. Please try again.",price:"Target",departure:"Travel month",expires:"Expires",email:"Email alerts are sent to your signed-in account email.",lastObserved:"Last observed fare",lastChecked:"Last checked",markets:{US:"United States",MX:"Mexico",ES:"Spain",VN:"Vietnam"}},
    es:{title:"Alertas de precios de vuelos",intro:"Recibe un correo cuando los datos almacenados del socio muestren tu precio objetivo o uno inferior. Debes iniciar sesión.",origin:"Código IATA de origen",destination:"Código IATA de destino",month:"Mes del viaje",currency:"Moneda",market:"Mercado",target:"Precio objetivo",consent:"Confirmo que puedo acceder al correo de mi cuenta y acepto recibir un mensaje cuando se encuentre una tarifa coincidente. Los precios del socio son estimaciones almacenadas, no precios en vivo garantizados.",create:"Crear alerta",loading:"Creando…",signin:"Inicia sesión para crear y administrar alertas.",unconfigured:"Las alertas por correo o los datos de tarifas aún no están configurados. No se creó ninguna alerta.",list:"Tus alertas",refresh:"Actualizar",cancel:"Cancelar alerta",cancelled:"Alerta cancelada.",created:"Alerta creada. Revisaremos periódicamente los datos del socio durante un máximo de 30 días.",none:"Todavía no hay alertas.",source:"Fuente: datos almacenados de tarifas de Travelpayouts Aviasales. Las comprobaciones son periódicas; la disponibilidad y el precio final pueden cambiar. Máximo 10 alertas activas por cuenta.",statuses:{active:"Activa",triggered:"Precio encontrado — correo enviado",cancelled:"Cancelada",expired:"Caducada"},error:"No se pudo completar la solicitud. Inténtalo de nuevo.",price:"Objetivo",departure:"Mes del viaje",expires:"Caduca",email:"Los avisos se envían al correo de tu cuenta.",lastObserved:"Última tarifa observada",lastChecked:"Última comprobación",markets:{US:"Estados Unidos",MX:"México",ES:"España",VN:"Vietnam"}},
    vi:{title:"Cảnh báo giá vé máy bay",intro:"Nhận một email khi dữ liệu giá lưu trữ từ đối tác có giá bằng hoặc thấp hơn mức bạn đặt. Cần đăng nhập.",origin:"Mã IATA điểm đi",destination:"Mã IATA điểm đến",month:"Tháng khởi hành",currency:"Tiền tệ",market:"Thị trường",target:"Giá mục tiêu",consent:"Tôi xác nhận có thể truy cập email tài khoản và đồng ý nhận một email khi tìm thấy giá phù hợp. Giá đối tác là dữ liệu tham khảo được lưu trữ, không phải giá trực tiếp được bảo đảm.",create:"Tạo cảnh báo giá",loading:"Đang tạo…",signin:"Đăng nhập để tạo và quản lý cảnh báo.",unconfigured:"Chưa cấu hình nguồn giá hoặc email. Chưa tạo cảnh báo nào.",list:"Cảnh báo của bạn",refresh:"Làm mới",cancel:"Hủy cảnh báo",cancelled:"Đã hủy cảnh báo.",created:"Đã tạo cảnh báo. Hệ thống sẽ kiểm tra dữ liệu giá đối tác định kỳ trong tối đa 30 ngày.",none:"Chưa có cảnh báo nào.",source:"Nguồn: dữ liệu giá lưu trữ Travelpayouts Aviasales. Hệ thống kiểm tra định kỳ; giá và chỗ có thể thay đổi. Tối đa 10 cảnh báo đang hoạt động mỗi tài khoản.",statuses:{active:"Đang hoạt động",triggered:"Đã khớp giá — đã gửi email",cancelled:"Đã hủy",expired:"Đã hết hạn"},error:"Không thể hoàn tất yêu cầu. Vui lòng thử lại.",price:"Giá mục tiêu",departure:"Tháng đi",expires:"Hết hạn",email:"Email cảnh báo được gửi đến địa chỉ tài khoản đã đăng nhập.",lastObserved:"Giá ghi nhận gần nhất",lastChecked:"Lần kiểm tra gần nhất",markets:{US:"Hoa Kỳ",MX:"Mexico",ES:"Tây Ban Nha",VN:"Việt Nam"}}
  };
  const root=document.getElementById("fsg-trip-planning")||document.getElementById("fsg-my-trips");
  if(!root)return;
  root.classList.add("fsg-alert-root");
  const panel=document.createElement("section");
  panel.className="fsg-tp-fare-panel fsg-alert-panel";
  panel.innerHTML='<h3 id="fsg-pa-title"></h3><p class="sub" id="fsg-pa-intro"></p><form id="fsg-pa-form" class="fsg-tp-fields"><label><span id="fsg-pa-origin-label"></span><input id="fsg-pa-origin" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" autocomplete="off" required></label><label><span id="fsg-pa-destination-label"></span><input id="fsg-pa-destination" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" autocomplete="off" required></label><label><span id="fsg-pa-month-label"></span><input id="fsg-pa-month" type="month" required></label><label><span id="fsg-pa-currency-label"></span><select id="fsg-pa-currency"><option>USD</option><option>MXN</option><option>EUR</option><option>VND</option></select></label><label><span id="fsg-pa-market-label"></span><select id="fsg-pa-market"><option value="US">United States</option><option value="MX">Mexico</option><option value="ES">Spain</option><option value="VN">Vietnam</option></select></label><label><span id="fsg-pa-target-label"></span><input id="fsg-pa-target" type="number" min="1" max="100000000" step="0.01" required></label><label class="fsg-tp-wide fsg-pa-consent"><span><input id="fsg-pa-consent" type="checkbox" required> <span id="fsg-pa-consent-text"></span></span></label><div class="fsg-tp-wide"><button class="fsg-tp-primary" id="fsg-pa-create" type="submit"></button></div></form><p class="fsg-tp-note" id="fsg-pa-source"></p><p class="fsg-tp-note" id="fsg-pa-email"></p><p id="fsg-pa-status" role="status" aria-live="polite"></p><div class="fsg-pa-list-head"><h3 id="fsg-pa-list-title"></h3><button class="fsg-tp-secondary" id="fsg-pa-refresh" type="button"></button></div><div id="fsg-pa-list" aria-live="polite"></div>';
  const container=root.querySelector(".fsg-trips-box")||root;
  const fare=container.querySelector(".fsg-tp-fare-panel");
  if(fare)fare.insertAdjacentElement("afterend",panel);else container.appendChild(panel);
  const style=document.createElement("style");
  style.textContent=`.fsg-alert-root .fsg-alert-panel{margin-top:16px}.fsg-alert-root .fsg-pa-consent>span{display:flex;gap:9px;align-items:flex-start;font-weight:500;line-height:1.5}.fsg-alert-root .fsg-pa-consent input[type="checkbox"]{width:18px!important;min-width:18px!important;max-width:18px!important;height:18px!important;flex:0 0 18px!important;appearance:auto;margin-top:2px}.fsg-alert-root .fsg-pa-list-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:18px}.fsg-alert-root .fsg-pa-list-head h3{margin:0}.fsg-alert-root .fsg-pa-item{margin-top:10px;padding:13px;border:1px solid #dce5f0;border-radius:10px;background:#fff}.fsg-alert-root .fsg-pa-item p{margin:6px 0;font-size:13px;line-height:1.5;color:#52657a}.fsg-alert-root #fsg-pa-status{font-size:13px;line-height:1.5}`;
  root.appendChild(style);
  const $=id=>document.getElementById(id);
  const lang=()=>copy[$("language")?.value]||copy.en;
  const money=(minor,currency)=>new Intl.NumberFormat($("language")?.value||"en",{style:"currency",currency,maximumFractionDigits:currency==="VND"?0:2}).format(Number(minor)/(currency==="VND"?1:100));
  const status=(value,error=false)=>{const el=$("fsg-pa-status");el.textContent=value;el.style.color=error?"#b42318":"#166534";};
  function renderText(){
    const t=lang();
    const pairs={ "fsg-pa-title":"title","fsg-pa-intro":"intro","fsg-pa-origin-label":"origin","fsg-pa-destination-label":"destination","fsg-pa-month-label":"month","fsg-pa-currency-label":"currency","fsg-pa-market-label":"market","fsg-pa-target-label":"target","fsg-pa-consent-text":"consent","fsg-pa-create":"create","fsg-pa-source":"source","fsg-pa-email":"email","fsg-pa-list-title":"list","fsg-pa-refresh":"refresh"};
    Object.entries(pairs).forEach(([id,key])=>{const el=$(id);if(el)el.textContent=t[key];});
    [...$("fsg-pa-market").options].forEach(option=>{option.textContent=t.markets[option.value]||option.value;});
  }
  function renderList(alerts){
    const host=$("fsg-pa-list");host.replaceChildren();
    if(!alerts.length){host.textContent=lang().none;return;}
    alerts.forEach(a=>{
      const card=document.createElement("article");card.className="fsg-pa-item";
      const heading=document.createElement("strong");heading.textContent=a.origin+" → "+a.destination;card.appendChild(heading);
      const detail=document.createElement("p");detail.textContent=lang().price+": "+money(a.targetPriceMinor,a.currency)+" · "+lang().departure+": "+a.month+" · "+lang().expires+": "+new Date(a.expiresAt).toLocaleDateString($("language")?.value||"en");card.appendChild(detail);
      if(a.lastPriceMinor!==null&&a.lastPriceMinor!==undefined){const observed=document.createElement("p");observed.textContent=lang().lastObserved+": "+money(a.lastPriceMinor,a.currency)+(a.lastPriceDate?" · "+a.lastPriceDate:"");card.appendChild(observed);}
      if(a.lastCheckedAt){const checked=document.createElement("p");checked.textContent=lang().lastChecked+": "+new Date(a.lastCheckedAt).toLocaleString($("language")?.value||"en");card.appendChild(checked);}
      const state=document.createElement("p");state.textContent=lang().statuses[a.status]||a.status;card.appendChild(state);
      if(a.status==="active"){const button=document.createElement("button");button.type="button";button.className="fsg-tp-secondary";button.textContent=lang().cancel;button.addEventListener("click",()=>cancel(a.id,button));card.appendChild(button);}
      host.appendChild(card);
    });
  }
  async function api(path,options={}){
    const response=await fetch(path,{credentials:"same-origin",cache:"no-store",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{})},...options});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok!==true)throw new Error(data.error||"request_failed");
    return data;
  }
  async function refresh(){
    try{
      const data=await api("/api/flight-price-alerts");
      renderList(data.alerts||[]);
      status("");
    }catch(e){
      if(e.message==="Authentication required."){
        // Keep fields touch-enabled on mobile. Authentication is required
        // to submit, but disabling every form control blocks input interaction.
        $("fsg-pa-list").textContent=lang().signin;
        status(lang().signin,true);
      }else{
        status(lang().error,true);
      }
    }
  }
  async function cancel(id,button){
    button.disabled=true;
    try{await api("/api/flight-price-alerts/"+encodeURIComponent(id),{method:"DELETE"});status(lang().cancelled);await refresh();}
    catch(e){status(e.message||lang().error,true);button.disabled=false;}
  }
  $("fsg-pa-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=$("fsg-pa-create"),t=lang();
    const payload={origin:$("fsg-pa-origin").value.trim().toUpperCase(),destination:$("fsg-pa-destination").value.trim().toUpperCase(),month:$("fsg-pa-month").value,currency:$("fsg-pa-currency").value,market:$("fsg-pa-market").value,targetPrice:Number($("fsg-pa-target").value),consent:$("fsg-pa-consent").checked};
    button.disabled=true;button.textContent=t.loading;status("");
    try{await api("/api/flight-price-alerts",{method:"POST",body:JSON.stringify(payload)});$("fsg-pa-form").reset();status(t.created);await refresh();}
    catch(e){const message=String(e.message||"");status(message==="Authentication required."?t.signin:(message.toLowerCase().includes("not configured")?t.unconfigured:(message||t.error)),true);}
    finally{button.disabled=false;button.textContent=lang().create;}
  });
  $("fsg-pa-refresh").addEventListener("click",refresh);
  const languageControl=$("language");languageControl?.addEventListener("change",()=>{renderText();refresh();});
  window.addEventListener("fsg:language-changed",()=>{renderText();refresh();});
  const now=new Date(),month=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
  $("fsg-pa-month").min=month;$("fsg-pa-month").value=month;
  const max=new Date(now.getFullYear(),now.getMonth()+12,1);$("fsg-pa-month").max=max.getFullYear()+"-"+String(max.getMonth()+1).padStart(2,"0");
  const currencyByLang={en:"USD",es:"MXN",vi:"VND"},marketByLang={en:"US",es:"MX",vi:"VN"};
  const setMarket=()=>{const l=$("language")?.value||"en";$("fsg-pa-currency").value=currencyByLang[l]||"USD";$("fsg-pa-market").value=marketByLang[l]||"US";};
  languageControl?.addEventListener("change",setMarket);setMarket();renderText();refresh();
})();
