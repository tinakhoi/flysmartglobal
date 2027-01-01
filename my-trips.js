"use strict";

(() => {
  const STORAGE_KEY = "fsg_my_trips_v1";
  const modal = document.getElementById("fsg-my-trips");
  const openButton = document.getElementById("myTripsButton");
  const closeButton = document.getElementById("fsg-my-trips-close");
  const form = document.getElementById("fsg-trip-form");
  const list = document.getElementById("fsg-trip-list");
  const status = document.getElementById("fsg-trip-status");
  const languageSelect = document.getElementById("language");
  if (!modal || !form || !list) return;

  const copy = {
    en: {
      add: "Add a trip", edit: "Edit trip", origin: "From (optional)", destination: "Destination *",
      start: "Departure date", end: "Return date", notes: "Trip notes (optional)",
      notesHint: "Do not add passport details, payment information or booking passwords.",
      save: "Save trip", update: "Update trip", cancel: "Cancel", empty: "No trips saved yet.",
      emptyText: "Add a destination and dates to start organizing your journey.",
      local: "Trips stay on this device until you choose Sync to account. Sync uploads trip details and notes to your signed-in account.", sync:"Sync to account", syncing:"Syncing trips…", syncDone:"Trips merged with your account.", syncConsent:"Sync trip origin, destination, dates and notes to your FLYSMARTGLOBAL account? Do not sync notes containing sensitive information. This merges copies; removing a trip here does not delete the account copy.", signIn:"Sign in to sync trips. Your local trips remain on this device.", syncUnavailable:"Account sync is temporarily unavailable. Your local trips are safe on this device. Please try again later.", syncFailed:"Could not sync trips. Please try again.", deleteSignIn:"Sign in to remove the account copy of this trip.", deleteFailed:"Could not delete the account copy. The trip was kept on this device.", removeHere:"Remove on this device", deleteEverywhere:"Delete from account and this device", confirmRemove:"Remove this trip from this device? The account copy will remain.", confirmDeleteAccount:"Delete this trip from your account and this device?", removedHere:"Trip removed from this device. The account copy remains.", accountDeleted:"Trip deleted from your account and this device.", accountDeletedStorageError:"The account copy was deleted, but this device could not update its saved list.",
      saved: "Trip saved on this device.", updated: "Trip updated.", deleted: "Trip deleted.",
      invalid: "Enter a destination and check that the return date is not before departure.",
      storage: "This browser could not save your trip. Check browser storage settings and try again.",
      editButton: "Edit", deleteButton: "Delete", from: "From", to: "To", dates: "Dates not set",
      noReturn: "One-way / return date not set", confirmDelete: "Delete this saved trip?", visaReportsTitle:"Visa readiness reports",visaReportsIntro:"Only the summary you explicitly chose to save is stored. Passport or document numbers and document images are never stored.",visaAlertsTitle:"Official immigration change alerts",visaRefresh:"Refresh visa reports and alerts",visaSignIn:"Sign in to view saved visa reports and official change alerts.",visaNoReports:"No visa readiness reports saved yet.",visaNoAlerts:"No new official immigration alerts.",visaRead:"Mark as read",visaAlertsOn:"Official update alerts enabled",visaAlertsOff:"Alerts are off",visaOfficialSource:"Official source",confirmDeleteVisaReport:"Delete this saved visa-readiness report?",visaLoadFailed:"Could not load visa readiness reports or alerts.",flightTitle:"Flight tracking",flightIntro:"Track a flight linked to this saved trip. FlightByte Free currently supports tracking up to 7 days before departure and has a limited monthly allowance.",flightCarrier:"Airline IATA code",flightNumber:"Flight number",flightDate:"Departure date",flightOrigin:"Origin airport (optional)",flightDestination:"Destination airport (optional)",flightWatch:"Track flight",flightNeedSync:"Sync this trip to your account before adding flight tracking.",flightNone:"No flights are being tracked for this trip.",flightCancel:"Stop tracking",flightNotifications:"Flight notifications",flightNoNotifications:"No flight updates yet.",flightSignIn:"Sign in to view flight tracking and notifications.",flightLoadError:"Could not load flight tracking.",flightCreated:"Flight tracking started.",flightCancelled:"Flight tracking stopped.",flightDateLimit:"FlightByte Free supports tracking within 7 days of departure."
    },
    es: {
      add: "Añadir un viaje", edit: "Editar viaje", origin: "Origen (opcional)", destination: "Destino *",
      start: "Fecha de salida", end: "Fecha de regreso", notes: "Notas del viaje (opcional)",
      notesHint: "No añadas datos del pasaporte, información de pago ni contraseñas de reservas.",
      save: "Guardar viaje", update: "Actualizar viaje", cancel: "Cancelar", empty: "Aún no hay viajes guardados.",
      emptyText: "Añade un destino y fechas para empezar a organizar tu viaje.",
      local: "Los viajes permanecen en este dispositivo hasta que elijas Sincronizar con la cuenta. La sincronización envía los datos y notas al iniciar sesión.", sync:"Sincronizar con la cuenta", syncing:"Sincronizando viajes…", syncDone:"Viajes combinados con tu cuenta.", syncConsent:"¿Sincronizar origen, destino, fechas y notas con tu cuenta FLYSMARTGLOBAL? No sincronices notas con información sensible. Se combinan copias; quitar un viaje de este dispositivo no elimina la copia de la cuenta.", signIn:"Inicia sesión para sincronizar. Tus viajes locales permanecen en este dispositivo.", syncUnavailable:"La sincronización no está disponible temporalmente. Tus viajes locales siguen seguros en este dispositivo. Inténtalo de nuevo más tarde.", syncFailed:"No se pudieron sincronizar los viajes. Inténtalo de nuevo.", deleteSignIn:"Inicia sesión para eliminar la copia de este viaje en tu cuenta.", deleteFailed:"No se pudo eliminar la copia de la cuenta. El viaje se conservó en este dispositivo.", removeHere:"Quitar de este dispositivo", deleteEverywhere:"Eliminar de la cuenta y de este dispositivo", confirmRemove:"¿Quitar este viaje de este dispositivo? La copia de la cuenta permanecerá.", confirmDeleteAccount:"¿Eliminar este viaje de tu cuenta y de este dispositivo?", removedHere:"Viaje quitado de este dispositivo. La copia de la cuenta permanece.", accountDeleted:"Viaje eliminado de tu cuenta y de este dispositivo.", accountDeletedStorageError:"La copia de la cuenta se eliminó, pero este dispositivo no pudo actualizar la lista guardada.",
      saved: "Viaje guardado en este dispositivo.", updated: "Viaje actualizado.", deleted: "Viaje eliminado.",
      invalid: "Introduce un destino y comprueba que el regreso no sea anterior a la salida.",
      storage: "Este navegador no pudo guardar el viaje. Revisa el almacenamiento e inténtalo de nuevo.",
      editButton: "Editar", deleteButton: "Eliminar", from: "Desde", to: "Hasta", dates: "Fechas no establecidas",
      noReturn: "Solo ida / sin fecha de regreso", confirmDelete: "¿Eliminar este viaje guardado?", visaReportsTitle:"Informes de preparación migratoria",visaReportsIntro:"Solo se guarda el resumen que aceptaste guardar. Nunca se almacenan números de pasaporte/documentos ni imágenes.",visaAlertsTitle:"Alertas oficiales de cambios migratorios",visaRefresh:"Actualizar informes y alertas",visaSignIn:"Inicia sesión para ver informes guardados y alertas oficiales.",visaNoReports:"Todavía no hay informes de visa guardados.",visaNoAlerts:"No hay nuevas alertas migratorias oficiales.",visaRead:"Marcar como leída",visaAlertsOn:"Alertas oficiales activadas",visaAlertsOff:"Alertas desactivadas",visaOfficialSource:"Fuente oficial",confirmDeleteVisaReport:"¿Eliminar este informe migratorio guardado?",visaLoadFailed:"No se pudieron cargar los informes ni las alertas.",flightTitle:"Seguimiento de vuelos",flightIntro:"Vincula un vuelo a este viaje guardado. FlightByte Free permite seguimiento hasta 7 días antes de la salida y tiene una cuota mensual limitada.",flightCarrier:"Código IATA de aerolínea",flightNumber:"Número de vuelo",flightDate:"Fecha de salida",flightOrigin:"Aeropuerto de origen (opcional)",flightDestination:"Aeropuerto de destino (opcional)",flightWatch:"Seguir vuelo",flightNeedSync:"Sincroniza este viaje con tu cuenta antes de añadir el seguimiento.",flightNone:"No hay vuelos en seguimiento para este viaje.",flightCancel:"Dejar de seguir",flightNotifications:"Notificaciones de vuelos",flightNoNotifications:"Aún no hay actualizaciones de vuelos.",flightSignIn:"Inicia sesión para ver el seguimiento y las notificaciones.",flightLoadError:"No se pudo cargar el seguimiento de vuelos.",flightCreated:"Seguimiento de vuelo iniciado.",flightCancelled:"Seguimiento de vuelo detenido.",flightDateLimit:"FlightByte Free permite seguimiento dentro de los 7 días previos a la salida."
    },
    vi: {
      add: "Thêm chuyến đi", edit: "Chỉnh sửa chuyến đi", origin: "Điểm khởi hành (không bắt buộc)", destination: "Điểm đến *",
      start: "Ngày khởi hành", end: "Ngày trở về", notes: "Ghi chú chuyến đi (không bắt buộc)",
      notesHint: "Không nhập thông tin hộ chiếu, thanh toán hoặc mật khẩu đặt chỗ.",
      save: "Lưu chuyến đi", update: "Cập nhật chuyến đi", cancel: "Hủy", empty: "Bạn chưa lưu chuyến đi nào.",
      emptyText: "Thêm điểm đến và ngày đi để bắt đầu sắp xếp hành trình.",
      local: "Chuyến đi lưu trên thiết bị này cho đến khi bạn chọn Đồng bộ tài khoản. Khi đồng bộ, thông tin hành trình và ghi chú sẽ được tải lên tài khoản.", sync:"Đồng bộ tài khoản", syncing:"Đang đồng bộ chuyến đi…", syncDone:"Đã hợp nhất chuyến đi với tài khoản.", syncConsent:"Đồng bộ điểm đi, điểm đến, ngày tháng và ghi chú lên tài khoản FLYSMARTGLOBAL? Không đồng bộ ghi chú có thông tin nhạy cảm. Hệ thống hợp nhất các bản sao; gỡ chuyến đi khỏi thiết bị này không xóa bản trong tài khoản.", signIn:"Hãy đăng nhập để đồng bộ. Chuyến đi trên thiết bị vẫn được giữ nguyên.", syncUnavailable:"Tạm thời chưa thể đồng bộ tài khoản. Chuyến đi trên thiết bị này vẫn an toàn. Vui lòng thử lại sau.", syncFailed:"Không thể đồng bộ chuyến đi. Vui lòng thử lại.", deleteSignIn:"Hãy đăng nhập để xóa bản chuyến đi trong tài khoản.", deleteFailed:"Không thể xóa bản trong tài khoản. Chuyến đi vẫn được giữ trên thiết bị này.", removeHere:"Gỡ khỏi thiết bị này", deleteEverywhere:"Xóa khỏi tài khoản và thiết bị này", confirmRemove:"Gỡ chuyến đi khỏi thiết bị này? Bản lưu trong tài khoản vẫn được giữ.", confirmDeleteAccount:"Xóa chuyến đi khỏi tài khoản và thiết bị này?", removedHere:"Đã gỡ chuyến đi khỏi thiết bị này. Bản trong tài khoản vẫn được giữ.", accountDeleted:"Đã xóa chuyến đi khỏi tài khoản và thiết bị này.", accountDeletedStorageError:"Đã xóa bản trong tài khoản nhưng thiết bị này không thể cập nhật danh sách đã lưu.",
      saved: "Đã lưu chuyến đi trên thiết bị này.", updated: "Đã cập nhật chuyến đi.", deleted: "Đã xóa chuyến đi.",
      invalid: "Hãy nhập điểm đến và kiểm tra ngày trở về không trước ngày khởi hành.",
      storage: "Trình duyệt không lưu được chuyến đi. Hãy kiểm tra cài đặt bộ nhớ rồi thử lại.",
      editButton: "Sửa", deleteButton: "Xóa", from: "Từ", to: "Đến", dates: "Chưa chọn ngày",
      noReturn: "Một chiều / chưa chọn ngày về", confirmDelete: "Bạn có muốn xóa chuyến đi đã lưu này không?", visaReportsTitle:"Báo cáo sẵn sàng visa",visaReportsIntro:"Chỉ lưu phần tóm tắt bạn đã chủ động đồng ý. Không lưu số hộ chiếu, số giấy tờ hoặc ảnh giấy tờ.",visaAlertsTitle:"Cảnh báo thay đổi di trú chính thức",visaRefresh:"Làm mới báo cáo và cảnh báo",visaSignIn:"Đăng nhập để xem báo cáo visa đã lưu và cảnh báo chính thức.",visaNoReports:"Chưa lưu báo cáo visa nào.",visaNoAlerts:"Không có cảnh báo di trú chính thức mới.",visaRead:"Đánh dấu đã đọc",visaAlertsOn:"Đã bật cảnh báo cập nhật chính thức",visaAlertsOff:"Đang tắt cảnh báo",visaOfficialSource:"Nguồn chính thức",confirmDeleteVisaReport:"Xóa báo cáo visa đã lưu này?",visaLoadFailed:"Không tải được báo cáo visa hoặc cảnh báo.",flightTitle:"Theo dõi chuyến bay",flightIntro:"Theo dõi chuyến bay gắn với chuyến đi đã lưu. FlightByte Free hiện hỗ trợ theo dõi trong vòng 7 ngày trước ngày khởi hành và có hạn mức hàng tháng.",flightCarrier:"Mã IATA hãng hàng không",flightNumber:"Số hiệu chuyến bay",flightDate:"Ngày khởi hành",flightOrigin:"Sân bay đi (không bắt buộc)",flightDestination:"Sân bay đến (không bắt buộc)",flightWatch:"Theo dõi chuyến bay",flightNeedSync:"Hãy đồng bộ chuyến đi vào tài khoản trước khi thêm theo dõi chuyến bay.",flightNone:"Chưa có chuyến bay nào được theo dõi cho hành trình này.",flightCancel:"Dừng theo dõi",flightNotifications:"Thông báo chuyến bay",flightNoNotifications:"Chưa có cập nhật chuyến bay.",flightSignIn:"Đăng nhập để xem theo dõi và thông báo chuyến bay.",flightLoadError:"Không tải được thông tin theo dõi chuyến bay.",flightCreated:"Đã bắt đầu theo dõi chuyến bay.",flightCancelled:"Đã dừng theo dõi chuyến bay.",flightDateLimit:"FlightByte Free hỗ trợ theo dõi trong vòng 7 ngày trước ngày khởi hành."
    }
  };

  let trips = [];
  let editingId = null;
  const syncButton = document.createElement("button");
  syncButton.type = "button";
  syncButton.id = "fsg-trip-sync";
  syncButton.className = "fsg-trip-sync";
  syncButton.style.cssText = "margin:0 0 14px;padding:10px 14px;border:0;border-radius:9px;background:#102f56;color:#fff;font-weight:700;cursor:pointer";
  const description = modal.querySelector("#fsg-trips-description");
  if (description) description.insertAdjacentElement("afterend", syncButton);
  const visaPanel=document.createElement("section");
  visaPanel.id="fsg-trip-visa-panel";
  visaPanel.style.cssText="margin:14px 0;padding:16px;border:1px solid #dce5f0;border-radius:14px;background:#f8fbff";
  visaPanel.innerHTML='<h3 id="fsg-trip-visa-title"></h3><p id="fsg-trip-visa-intro"></p><button type="button" id="fsg-trip-visa-refresh"></button><div id="fsg-trip-visa-reports"></div><h4 id="fsg-trip-visa-alerts-title"></h4><div id="fsg-trip-visa-alerts"></div><p><a id="fsg-trip-visa-link" href="/visa-immigration/"></a></p>';
  syncButton.insertAdjacentElement("afterend",visaPanel);
  const flightPanel=document.createElement("section");
  flightPanel.id="fsg-trip-flight-panel";
  flightPanel.style.cssText="margin:14px 0;padding:16px;border:1px solid #dce5f0;border-radius:14px;background:#f8fbff";
  flightPanel.innerHTML='<h3 id="fsg-trip-flight-title"></h3><p id="fsg-trip-flight-intro"></p><h4 id="fsg-trip-flight-notifications-title"></h4><div id="fsg-trip-flight-notifications"></div>';
  visaPanel.insertAdjacentElement("afterend",flightPanel);


  const lang = () => copy[languageSelect?.value] ? languageSelect.value : "en";
  const t = () => copy[lang()];
  const el = id => document.getElementById(id);

  function readTrips() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      trips = Array.isArray(value) ? value.filter(x =>
        x && typeof x.id === "string" && typeof x.destination === "string"
      ).slice(0, 100) : [];
    } catch (_) {
      trips = [];
      setStatus(t().storage, true);
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
      return true;
    } catch (_) {
      setStatus(t().storage, true);
      return false;
    }
  }

  function setStatus(message, error = false) {
    if (!status) return;
    status.textContent = message;
    status.dataset.state = error ? "error" : "success";
  }

  function openModal() {
    modal.classList.add("fsg-trips-open");
    modal.setAttribute("aria-hidden", "false");
    render();
    loadVisaPanel();
    loadFlightNotifications();
    // Avoid forcing the mobile keyboard open when My Trips opens; it can cover
    // lower panels such as Smart Alerts. Keep the desktop keyboard shortcut.
    if (window.matchMedia("(min-width: 768px)").matches) {
      setTimeout(() => el("fsg-trip-destination")?.focus(), 0);
    }
  }

  function closeModal() {
    modal.classList.remove("fsg-trips-open");
    modal.setAttribute("aria-hidden", "true");
  }

  function resetForm() {
    form.reset();
    editingId = null;
    el("fsg-trip-form-title").textContent = t().add;
    el("fsg-trip-save").textContent = t().save;
    el("fsg-trip-cancel").hidden = true;
  }

  function dateText(trip) {
    if (!trip.start && !trip.end) return t().dates;
    const start = trip.start || "—";
    const end = trip.end || t().noReturn;
    return start + " – " + end;
  }

  function render() {
    const words = t();
    el("fsg-trips-description").textContent = words.local;
    syncButton.textContent = words.sync;
    el("fsg-trip-visa-title").textContent=words.visaReportsTitle;
    el("fsg-trip-visa-intro").textContent=words.visaReportsIntro;
    el("fsg-trip-visa-refresh").textContent=words.visaRefresh;
    el("fsg-trip-visa-alerts-title").textContent=words.visaAlertsTitle;
    el("fsg-trip-visa-link").textContent=words.visaReportsTitle;
    el("fsg-trip-flight-title").textContent=words.flightTitle;
    el("fsg-trip-flight-intro").textContent=words.flightIntro;
    el("fsg-trip-flight-notifications-title").textContent=words.flightNotifications;
    el("fsg-trip-form-title").textContent = editingId ? words.edit : words.add;
    el("fsg-trip-origin-label").textContent = words.origin;
    el("fsg-trip-destination-label").textContent = words.destination;
    el("fsg-trip-start-label").textContent = words.start;
    el("fsg-trip-end-label").textContent = words.end;
    el("fsg-trip-notes-label").textContent = words.notes;
    el("fsg-trip-notes-hint").textContent = words.notesHint;
    el("fsg-trip-save").textContent = editingId ? words.update : words.save;
    el("fsg-trip-cancel").textContent = words.cancel;

    list.replaceChildren();
    const sorted = [...trips].sort((a, b) => (a.start || "9999").localeCompare(b.start || "9999"));
    if (!sorted.length) {
      const empty = document.createElement("div");
      empty.className = "fsg-trips-empty";
      const strong = document.createElement("strong");
      strong.textContent = words.empty;
      const p = document.createElement("p");
      p.textContent = words.emptyText;
      empty.append(strong, p);
      list.append(empty);
      return;
    }

    sorted.forEach(trip => {
      const card = document.createElement("article");
      card.className = "fsg-trip-card";
      const title = document.createElement("h3");
      title.textContent = trip.destination;
      const route = document.createElement("p");
      route.className = "fsg-trip-route";
      route.textContent = trip.origin ? words.from + ": " + trip.origin + " · " + words.to + ": " + trip.destination : words.to + ": " + trip.destination;
      const dates = document.createElement("p");
      dates.className = "fsg-trip-dates";
      dates.textContent = dateText(trip);
      card.append(title, route, dates);
      if (trip.notes) {
        const notes = document.createElement("p");
        notes.className = "fsg-trip-notes";
        notes.textContent = trip.notes;
        card.append(notes);
      }
      const actions = document.createElement("div");
      actions.className = "fsg-trip-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = words.editButton;
      edit.addEventListener("click", () => beginEdit(trip));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "fsg-trip-delete";
      remove.textContent = words.removeHere;
      remove.addEventListener("click", () => removeTripHere(trip.id));
      actions.append(edit, remove);
      if (trip.remoteId) {
        const deleteAccount = document.createElement("button");
        deleteAccount.type = "button";
        deleteAccount.className = "fsg-trip-delete-account";
        deleteAccount.textContent = words.deleteEverywhere;
        deleteAccount.addEventListener("click", () => deleteAccountTrip(trip.id));
        actions.append(deleteAccount);
      }
      card.append(actions);
      const flightBox=document.createElement("section");
      flightBox.className="fsg-trip-flight-watch";
      flightBox.style.cssText="margin-top:14px;padding:13px;border:1px solid #e1e8f0;border-radius:12px;background:#fbfdff";
      const flightHeading=document.createElement("h4");flightHeading.textContent=words.flightTitle;flightBox.append(flightHeading);
      if(!trip.remoteId){
        const syncHint=document.createElement("p");syncHint.textContent=words.flightNeedSync;flightBox.append(syncHint);
      }else{
        const watchForm=document.createElement("form");
        watchForm.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0";
        const makeField=(type,placeholder,name,required=false)=>{const input=document.createElement("input");input.type=type;input.name=name;input.placeholder=placeholder;input.setAttribute("aria-label",placeholder);input.required=required;input.style.cssText="min-width:0;width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#fff";if(type==="text")input.maxLength=12;if(type==="date"){input.min=new Date().toISOString().slice(0,10);input.max=new Date(Date.now()+7*86400000).toISOString().slice(0,10);input.value=trip.start&&trip.start>=input.min&&trip.start<=input.max?trip.start:"";}return input;};
        watchForm.append(makeField("text",words.flightCarrier,"carrier",true),makeField("text",words.flightNumber,"flightNumber",true),makeField("date",words.flightDate,"date",true),makeField("text",words.flightOrigin,"origin"),makeField("text",words.flightDestination,"destination"));
        const watchButton=document.createElement("button");watchButton.type="submit";watchButton.textContent=words.flightWatch;watchButton.style.cssText="padding:10px 14px;border:0;border-radius:8px;background:#1769e0;color:white;font-weight:700;cursor:pointer";watchForm.append(watchButton);
        watchForm.addEventListener("submit",async event=>{event.preventDefault();watchButton.disabled=true;try{const values=Object.fromEntries(new FormData(watchForm).entries());const response=await fetch("/api/trips/"+encodeURIComponent(String(trip.remoteId))+"/flight-watches",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});const data=await response.json().catch(()=>null);if(!response.ok||!data?.ok)throw new Error(data?.error||words.flightLoadError);setStatus(words.flightCreated);watchForm.reset();await loadFlightWatches(trip,watchList);await loadFlightNotifications();}catch(error){setStatus(error.message||words.flightLoadError,true);}finally{watchButton.disabled=false;}});
        const watchList=document.createElement("div");watchList.className="fsg-trip-flight-watch-list";
        flightBox.append(watchForm,watchList);loadFlightWatches(trip,watchList);
      }
      card.append(flightBox);
      list.append(card);
    });
  }

  async function loadFlightWatches(trip,box) {
    if(!modal.classList.contains("fsg-trips-open")||!trip.remoteId||!box)return;
    box.textContent="…";
    try{
      const response=await fetch("/api/trips/"+encodeURIComponent(String(trip.remoteId))+"/flight-watches",{credentials:"same-origin"});
      const data=await response.json().catch(()=>null);
      if(response.status===401){box.textContent=t().flightSignIn;return;}
      if(!response.ok||!data?.ok)throw new Error();
      box.replaceChildren();
      if(!data.watches?.length){box.textContent=t().flightNone;return;}
      (data.watches||[]).forEach(watch=>{
        const item=document.createElement("article");item.style.cssText="padding:10px 0;border-top:1px solid #e2e8f0";
        const title=document.createElement("strong");title.textContent=(watch.flight_key||watch.carrier+watch.flight_number)+" · "+watch.flight_date+" · "+watch.status;
        const detail=document.createElement("p");detail.textContent=watch.last_event_at?new Date(watch.last_event_at).toLocaleString():"";
        item.append(title,detail);
        if(!["cancelled","completed","failed"].includes(watch.status)){const stop=document.createElement("button");stop.type="button";stop.textContent=t().flightCancel;stop.addEventListener("click",async()=>{stop.disabled=true;try{const result=await fetch("/api/flight-watches/"+encodeURIComponent(watch.id),{method:"DELETE",credentials:"same-origin"});if(!result.ok)throw new Error();setStatus(t().flightCancelled);await loadFlightWatches(trip,box);}catch{setStatus(t().flightLoadError,true);}finally{stop.disabled=false;}});item.append(stop);}
        box.append(item);
      });
    }catch{box.textContent=t().flightLoadError;}
  }

  async function loadFlightNotifications() {
    if(!modal.classList.contains("fsg-trips-open"))return;
    const box=el("fsg-trip-flight-notifications");box.textContent="…";
    try{
      const response=await fetch("/api/flight-notifications",{credentials:"same-origin"});
      const data=await response.json().catch(()=>null);
      if(response.status===401){box.textContent=t().flightSignIn;return;}
      if(!response.ok||!data?.ok)throw new Error();
      box.replaceChildren();
      if(!data.notifications?.length){box.textContent=t().flightNoNotifications;return;}
      (data.notifications||[]).forEach(notice=>{
        const item=document.createElement("article");item.style.cssText="padding:10px 0;border-top:1px solid #e2e8f0";
        const title=document.createElement("strong");title.textContent=notice.title;
        const message=document.createElement("p");message.textContent=notice.message;
        const date=document.createElement("small");date.textContent=new Date(notice.created_at).toLocaleString();
        item.append(title,message,date);
        if(!notice.read_at){const read=document.createElement("button");read.type="button";read.textContent=t().visaRead;read.addEventListener("click",async()=>{try{const result=await fetch("/api/flight-notifications/"+encodeURIComponent(notice.id)+"/read",{method:"POST",credentials:"same-origin"});if(!result.ok)throw new Error();await loadFlightNotifications();}catch{setStatus(t().flightLoadError,true);}});item.append(read);}
        box.append(item);
      });
    }catch{box.textContent=t().flightLoadError;}
  }

  async function loadVisaPanel() {
    if(!modal.classList.contains("fsg-trips-open"))return;
    const reportsBox=el("fsg-trip-visa-reports"),alertsBox=el("fsg-trip-visa-alerts");
    reportsBox.textContent="…";alertsBox.textContent="…";
    try{
      const [rr,ar]=await Promise.all([fetch("/api/visa/reports",{credentials:"same-origin"}),fetch("/api/visa/alerts",{credentials:"same-origin"})]);
      const [rd,ad]=await Promise.all([rr.json().catch(()=>null),ar.json().catch(()=>null)]);
      if(rr.status===401||ar.status===401){reportsBox.textContent=t().visaSignIn;alertsBox.textContent=t().visaSignIn;return;}
      if(!rr.ok||!ar.ok||!rd?.ok||!ad?.ok)throw new Error(t().syncUnavailable);
      reportsBox.replaceChildren();alertsBox.replaceChildren();
      if(!rd.reports?.length)reportsBox.textContent=t().visaNoReports;
      (rd.reports||[]).forEach(report=>{
        const card=document.createElement("article");card.className="fsg-trip-card";
        const title=document.createElement("strong");title.textContent=report.trip_destination+" · "+report.destination_country+" · "+report.departure_date+(report.stay_days?" · "+report.stay_days+" days":"");
        const details=document.createElement("p");details.textContent=Object.entries(report.result_summary||{}).map(([key,value])=>key.replace(/([A-Z])/g," $1")+": "+value.status).join(" · ");
        const alertState=document.createElement("p");alertState.textContent=report.alerts_enabled?t().visaAlertsOn:t().visaAlertsOff;
        const remove=document.createElement("button");remove.type="button";remove.className="fsg-trip-delete";remove.textContent=t().deleteButton;
        remove.addEventListener("click",async()=>{if(!window.confirm(t().confirmDeleteVisaReport))return;try{const response=await fetch("/api/visa/reports/"+encodeURIComponent(report.id),{method:"DELETE",credentials:"same-origin"});if(!response.ok)throw new Error();await loadVisaPanel();}catch{setStatus(t().syncFailed,true);}});
        card.append(title,details,alertState,remove);reportsBox.append(card);
      });
      if(!ad.alerts?.length)alertsBox.textContent=t().visaNoAlerts;
      (ad.alerts||[]).forEach(alert=>{
        const card=document.createElement("article");card.className="fsg-trip-card";
        const msg=lang()==="vi"?alert.message_vi:lang()==="es"?alert.message_es:alert.message;
        const p=document.createElement("p");p.textContent=msg+" · "+alert.trip_destination+" · "+alert.created_at;
        const link=document.createElement("a");link.href=alert.source_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=t().visaOfficialSource;
        card.append(p,link);
        if(!alert.read_at){const read=document.createElement("button");read.type="button";read.textContent=t().visaRead;read.addEventListener("click",async()=>{try{await fetch("/api/visa/alerts/"+encodeURIComponent(alert.id)+"/read",{method:"POST",credentials:"same-origin"});await loadVisaPanel();}catch{setStatus(t().syncFailed,true);}});card.append(read);}
        alertsBox.append(card);
      });
    }catch{reportsBox.textContent=t().visaLoadFailed;alertsBox.textContent=t().visaLoadFailed;}
  }
  function beginEdit(trip) {
    editingId = trip.id;
    el("fsg-trip-origin").value = trip.origin || "";
    el("fsg-trip-destination").value = trip.destination || "";
    el("fsg-trip-start").value = trip.start || "";
    el("fsg-trip-end").value = trip.end || "";
    el("fsg-trip-notes").value = trip.notes || "";
    render();
    el("fsg-trip-cancel").hidden = false;
    el("fsg-trip-destination").focus();
  }

  function removeTripHere(id) {
    if (!window.confirm(t().confirmRemove)) return;
    const previous = trips;
    trips = trips.filter(item => item.id !== id);
    if (!persist()) { trips = previous; return; }
    if (editingId === id) resetForm();
    render();
    setStatus(t().removedHere);
  }

  async function deleteAccountTrip(id) {
    if (!window.confirm(t().confirmDeleteAccount)) return;
    const trip = trips.find(item => item.id === id);
    if (!trip || !trip.remoteId) return;
    try {
      const response = await fetch("/api/trips/" + encodeURIComponent(String(trip.remoteId)), {
        method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" }
      });
      if (response.status === 401) { setStatus(t().deleteSignIn, true); return; }
      if (!response.ok) throw new Error("remote delete failed");
    } catch (_) { setStatus(t().deleteFailed, true); return; }
    const previous = trips;
    trips = trips.filter(item => item.id !== id);
    if (!persist()) {
      trips = previous;
      setStatus(t().accountDeletedStorageError, true);
      return;
    }
    if (editingId === id) resetForm();
    render();
    setStatus(t().accountDeleted);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const origin = el("fsg-trip-origin").value.trim().slice(0, 120);
    const destination = el("fsg-trip-destination").value.trim().slice(0, 120);
    const start = el("fsg-trip-start").value;
    const end = el("fsg-trip-end").value;
    const notes = el("fsg-trip-notes").value.trim().slice(0, 1000);
    if (!destination || (start && end && end < start)) {
      setStatus(t().invalid, true);
      return;
    }
    const previous = trips;
    if (editingId) {
      trips = trips.map(trip => trip.id === editingId ? { ...trip, origin, destination, start, end, notes, updatedAt: new Date().toISOString() } : trip);
    } else {
      if (trips.length >= 100) {
        setStatus(t().storage, true);
        return;
      }
      trips.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2), origin, destination, start, end, notes, createdAt: new Date().toISOString() });
    }
    if (!persist()) { trips = previous; return; }
    const wasEditing = !!editingId;
    resetForm();
    render();
    setStatus(wasEditing ? t().updated : t().saved);
  });

  async function syncTrips() {
    if (!window.confirm(t().syncConsent)) return;
    syncButton.disabled = true;
    setStatus(t().syncing);
    try {
      const authResponse = await fetch("/api/auth/me", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (!authResponse.ok) throw new Error("unavailable");
      const authData = await authResponse.json();
      if (!authData.user) {
        setStatus(t().signIn, true);
        document.getElementById("fsg-account-button")?.click();
        return;
      }
      const listResponse = await fetch("/api/trips", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (!listResponse.ok) throw new Error("unavailable");
      const listData = await listResponse.json();
      const remote = Array.isArray(listData.trips) ? listData.trips : [];
      const remoteById = new Map(remote.map(item => [String(item.id), item]));
      const remoteByClientId = new Map(remote.filter(item => item.client_id).map(item => [String(item.client_id), item]));
      let uploaded = 0;
      for (const trip of trips) {
        const payload = {
          origin: String(trip.origin || "").slice(0, 120),
          destination: String(trip.destination || "").slice(0, 120),
          start: trip.start || "",
          end: trip.end || "",
          notes: String(trip.notes || "").slice(0, 1000)
        };
        let remoteId = String(trip.remoteId || "");
        if (!remoteId && remoteByClientId.has(String(trip.id))) remoteId = String(remoteByClientId.get(String(trip.id)).id);
        if (remoteId) trip.remoteId = remoteId;
        if (remoteId && remoteById.has(remoteId)) {
          const update = await fetch("/api/trips/" + encodeURIComponent(remoteId), {
            method: "PUT", credentials: "same-origin",
            headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
          });
          if (!update.ok) throw new Error("sync");
        } else {
          const create = await fetch("/api/trips", {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, clientId: String(trip.id).slice(0, 80) })
          });
          const created = await create.json();
          if (!create.ok || !created.ok || !created.id) throw new Error(created.error || "sync");
          remoteId = String(created.id);
          trip.remoteId = remoteId;
          remoteById.set(remoteId, { id: remoteId, ...payload });
        }
        uploaded++;
      }
      for (const item of remoteById.values()) {
        if (trips.some(trip => String(trip.remoteId || "") === String(item.id))) continue;
        trips.push({
          id: String(item.client_id || ("cloud-" + String(item.id))),
          remoteId: String(item.id),
          origin: String(item.origin || ""),
          destination: String(item.destination || ""),
          start: String(item.start || ""),
          end: String(item.end || ""),
          notes: String(item.notes || ""),
          createdAt: item.created_at || new Date().toISOString()
        });
      }
      if (!persist()) throw new Error("storage");
      render();
      setStatus(t().syncDone + " (" + trips.length + ")");
    } catch (error) {
      setStatus(error && error.message === "unavailable" ? t().syncUnavailable : t().syncFailed, true);
    } finally {
      syncButton.disabled = false;
    }
  }

  el("fsg-trip-cancel").addEventListener("click", () => { resetForm(); render(); });
  syncButton.addEventListener("click", syncTrips);
  el("fsg-trip-visa-refresh").addEventListener("click",loadVisaPanel);
  languageSelect?.addEventListener("change",loadFlightNotifications);
  openButton?.addEventListener("click", openModal);
  closeButton?.addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && modal.classList.contains("fsg-trips-open")) closeModal(); });
  languageSelect?.addEventListener("change", () => { render(); loadVisaPanel(); });
  window.addEventListener("fsg:language-changed", render);

  readTrips();
  render();
})();
