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
      start: "Departure date", end: "Return date", bookingLabel:"Booking reference (optional; saved on this device only)", bookingReference:"Booking reference", notes: "Trip notes (optional)",
      notesHint: "Booking references stay on this device and are not included in account sync. Never add passport numbers, payment information or booking passwords.", checklist:"Open travel checklist",safetyPlanner:"Open Personal Safety Planner",
      save: "Save trip", update: "Update trip", cancel: "Cancel", empty: "No trips saved yet.",
      emptyText: "Add a destination and dates to start organizing your journey.",
      local: "Trips stay on this device until you choose Sync to account. Sync uploads trip details and notes to your signed-in account. Booking references stay only on this device.", sync:"Sync to account", syncing:"Syncing trips…", syncDone:"Trips merged with your account.", syncConsent:"Sync trip origin, destination, dates and notes to your FLYSMARTGLOBAL account? Booking references remain on this device and are not uploaded. Do not sync notes containing sensitive information. This merges copies; deleting here removes only this device copy. The account copy remains and may return on the next sync.", signIn:"Sign in to sync trips. Your local trips remain on this device.", syncUnavailable:"Account sync is not available yet. Your local trips are safe on this device.", syncFailed:"Could not sync trips. Please try again.", deleteSignIn:"Sign in to remove the account copy of this trip.", deleteFailed:"Could not delete the account copy. The trip was kept on this device.",
      saved: "Trip saved on this device.", updated: "Trip updated.", deleted: "Trip deleted.",
      invalid: "Enter a destination and check that the return date is not before departure.",
      storage: "This browser could not save your trip. Check browser storage settings and try again.",
      editButton: "Edit", deleteButton: "Delete on this device", from: "From", to: "To", dates: "Dates not set",
      noReturn: "One-way / return date not set", confirmDelete: "Delete this trip from this device only? Its account copy will remain."
    },
    es: {
      add: "Añadir un viaje", edit: "Editar viaje", origin: "Origen (opcional)", destination: "Destino *",
      start: "Fecha de salida", end: "Fecha de regreso", bookingLabel:"Referencia de reserva (opcional; solo en este dispositivo)", bookingReference:"Referencia de reserva", notes: "Notas del viaje (opcional)",
      notesHint: "Las referencias de reserva permanecen en este dispositivo y no se sincronizan con la cuenta. No añadas números de pasaporte, datos de pago ni contraseñas.", checklist:"Abrir lista de preparación",safetyPlanner:"Abrir planificador de seguridad",
      save: "Guardar viaje", update: "Actualizar viaje", cancel: "Cancelar", empty: "Aún no hay viajes guardados.",
      emptyText: "Añade un destino y fechas para empezar a organizar tu viaje.",
      local: "Los viajes permanecen en este dispositivo hasta que elijas Sincronizar con la cuenta. La sincronización envía los datos y notas al iniciar sesión. Las referencias de reserva permanecen solo en este dispositivo.", sync:"Sincronizar con la cuenta", syncing:"Sincronizando viajes…", syncDone:"Viajes combinados con tu cuenta.", syncConsent:"¿Sincronizar origen, destino, fechas y notas con tu cuenta FLYSMARTGLOBAL? Las referencias de reserva permanecen en este dispositivo y no se suben. No sincronices notas con información sensible. Se combinan copias; eliminar aquí solo borra la copia de este dispositivo. La copia de la cuenta permanece y puede volver a aparecer al sincronizar.", signIn:"Inicia sesión para sincronizar. Tus viajes locales permanecen en este dispositivo.", syncUnavailable:"La sincronización aún no está disponible. Tus viajes locales siguen seguros en este dispositivo.", syncFailed:"No se pudieron sincronizar los viajes. Inténtalo de nuevo.", deleteSignIn:"Inicia sesión para eliminar la copia de este viaje en tu cuenta.", deleteFailed:"No se pudo eliminar la copia de la cuenta. El viaje se conservó en este dispositivo.",
      saved: "Viaje guardado en este dispositivo.", updated: "Viaje actualizado.", deleted: "Viaje eliminado.",
      invalid: "Introduce un destino y comprueba que el regreso no sea anterior a la salida.",
      storage: "Este navegador no pudo guardar el viaje. Revisa el almacenamiento e inténtalo de nuevo.",
      editButton: "Editar", deleteButton: "Eliminar de este dispositivo", from: "Desde", to: "Hasta", dates: "Fechas no establecidas",
      noReturn: "Solo ida / sin fecha de regreso", confirmDelete: "¿Eliminar este viaje solo de este dispositivo? La copia de la cuenta permanecerá."
    },
    vi: {
      add: "Thêm chuyến đi", edit: "Chỉnh sửa chuyến đi", origin: "Điểm khởi hành (không bắt buộc)", destination: "Điểm đến *",
      start: "Ngày khởi hành", end: "Ngày trở về", bookingLabel:"Mã đặt chỗ (không bắt buộc; chỉ lưu trên thiết bị này)", bookingReference:"Mã đặt chỗ", notes: "Ghi chú chuyến đi (không bắt buộc)",
      notesHint: "Mã đặt chỗ chỉ lưu trên thiết bị này và không được đồng bộ lên tài khoản. Không nhập số hộ chiếu, thông tin thanh toán hoặc mật khẩu.", checklist:"Mở danh sách chuẩn bị du lịch",safetyPlanner:"Mở công cụ lập kế hoạch an toàn",
      save: "Lưu chuyến đi", update: "Cập nhật chuyến đi", cancel: "Hủy", empty: "Bạn chưa lưu chuyến đi nào.",
      emptyText: "Thêm điểm đến và ngày đi để bắt đầu sắp xếp hành trình.",
      local: "Chuyến đi lưu trên thiết bị này cho đến khi bạn chọn Đồng bộ tài khoản. Khi đồng bộ, thông tin hành trình và ghi chú sẽ được tải lên tài khoản. Mã đặt chỗ chỉ lưu trên thiết bị này.", sync:"Đồng bộ tài khoản", syncing:"Đang đồng bộ chuyến đi…", syncDone:"Đã hợp nhất chuyến đi với tài khoản.", syncConsent:"Đồng bộ điểm đi, điểm đến, ngày tháng và ghi chú lên tài khoản FLYSMARTGLOBAL? Mã đặt chỗ vẫn ở trên thiết bị này và không được tải lên. Không đồng bộ ghi chú có thông tin nhạy cảm. Hệ thống hợp nhất các bản sao; xóa tại đây chỉ xóa bản trên thiết bị này. Bản trong tài khoản vẫn còn và có thể xuất hiện lại khi đồng bộ.", signIn:"Hãy đăng nhập để đồng bộ. Chuyến đi trên thiết bị vẫn được giữ nguyên.", syncUnavailable:"Chức năng đồng bộ tài khoản chưa khả dụng. Chuyến đi trên thiết bị vẫn an toàn.", syncFailed:"Không thể đồng bộ chuyến đi. Vui lòng thử lại.", deleteSignIn:"Hãy đăng nhập để xóa bản chuyến đi trong tài khoản.", deleteFailed:"Không thể xóa bản trong tài khoản. Chuyến đi vẫn được giữ trên thiết bị này.",
      saved: "Đã lưu chuyến đi trên thiết bị này.", updated: "Đã cập nhật chuyến đi.", deleted: "Đã xóa chuyến đi.",
      invalid: "Hãy nhập điểm đến và kiểm tra ngày trở về không trước ngày khởi hành.",
      storage: "Trình duyệt không lưu được chuyến đi. Hãy kiểm tra cài đặt bộ nhớ rồi thử lại.",
      editButton: "Sửa", deleteButton: "Xóa khỏi thiết bị này", from: "Từ", to: "Đến", dates: "Chưa chọn ngày",
      noReturn: "Một chiều / chưa chọn ngày về", confirmDelete: "Chỉ xóa chuyến đi khỏi thiết bị này? Bản trong tài khoản vẫn được giữ."
    }
  };

  let trips = [];
  let editingId = null;
  const syncButton = document.createElement("button");
  syncButton.type = "button";
  syncButton.id = "fsg-trip-sync";
  syncButton.className = "fsg-trip-sync";
  syncButton.style.cssText = "margin:0 8px 14px 0;padding:10px 14px;border:0;border-radius:9px;background:#102f56;color:#fff;font-weight:700;cursor:pointer";
  const readinessButton = document.createElement("button");
  readinessButton.type = "button";
  readinessButton.id = "fsg-trip-open-readiness";
  readinessButton.className = "fsg-trip-sync";
  readinessButton.style.cssText = "margin:0 8px 14px 0;padding:10px 14px;border:0;border-radius:9px;background:#1769e0;color:#fff;font-weight:700;cursor:pointer";
  const safetyPlannerButton = document.createElement("button");
  safetyPlannerButton.type = "button";
  safetyPlannerButton.id = "fsg-trip-open-safety";
  safetyPlannerButton.className = "fsg-trip-sync";
  safetyPlannerButton.style.cssText = "margin:0 0 14px;padding:10px 14px;border:1px solid #c7d8ee;border-radius:9px;background:#f1f6fd;color:#164b8d;font-weight:700;cursor:pointer";
  const description = modal.querySelector("#fsg-trips-description");
  if (description) {
    description.insertAdjacentElement("afterend", syncButton);
    syncButton.insertAdjacentElement("afterend", readinessButton);
    readinessButton.insertAdjacentElement("afterend", safetyPlannerButton);
  }
  let lastTripTrigger = null;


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
    lastTripTrigger=document.activeElement;
    document.getElementById("fsg-ai-close")?.click();
    modal.classList.add("fsg-trips-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("fsg-modal-open");
    render();
    setTimeout(() => el("fsg-trip-destination")?.focus(), 0);
  }

  function closeModal() {
    modal.classList.remove("fsg-trips-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("fsg-modal-open");
    const target=lastTripTrigger&&!lastTripTrigger.hidden?lastTripTrigger:document.querySelector('[data-nav-action="trips"]');
    target?.focus();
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
    readinessButton.textContent = words.checklist;
    safetyPlannerButton.textContent = words.safetyPlanner;
    el("fsg-trip-booking-label").textContent = words.bookingLabel;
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
      if (trip.bookingReference) {
        const booking=document.createElement("p");
        booking.className="fsg-trip-booking-reference";
        booking.textContent=words.bookingReference+": "+trip.bookingReference;
        card.append(booking);
      }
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
      remove.textContent = words.deleteButton;
      remove.addEventListener("click", () => deleteTrip(trip.id));
      actions.append(edit, remove);
      card.append(actions);
      list.append(card);
    });
  }

  function beginEdit(trip) {
    editingId = trip.id;
    el("fsg-trip-origin").value = trip.origin || "";
    el("fsg-trip-destination").value = trip.destination || "";
    el("fsg-trip-start").value = trip.start || "";
    el("fsg-trip-end").value = trip.end || "";
    el("fsg-trip-booking-reference").value = trip.bookingReference || "";
    el("fsg-trip-notes").value = trip.notes || "";
    render();
    el("fsg-trip-cancel").hidden = false;
    el("fsg-trip-destination").focus();
  }

  function deleteTrip(id) {
    if (!window.confirm(t().confirmDelete)) return;
    const previous = trips;
    trips = trips.filter(item => item.id !== id);
    if (trips.length === previous.length) return;
    if (!persist()) { trips = previous; return; }
    if (editingId === id) resetForm();
    render();
    setStatus(t().deleted);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const origin = el("fsg-trip-origin").value.trim().slice(0, 120);
    const destination = el("fsg-trip-destination").value.trim().slice(0, 120);
    const start = el("fsg-trip-start").value;
    const end = el("fsg-trip-end").value;
    const bookingReference = el("fsg-trip-booking-reference").value.trim().slice(0, 80);
    const notes = el("fsg-trip-notes").value.trim().slice(0, 1000);
    if (!destination || (start && end && end < start)) {
      setStatus(t().invalid, true);
      return;
    }
    const previous = trips;
    if (editingId) {
      trips = trips.map(trip => trip.id === editingId ? { ...trip, origin, destination, start, end, bookingReference, notes, updatedAt: new Date().toISOString() } : trip);
    } else {
      if (trips.length >= 100) {
        setStatus(t().storage, true);
        return;
      }
      trips.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2), origin, destination, start, end, bookingReference, notes, createdAt: new Date().toISOString() });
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
  readinessButton.addEventListener("click",()=>{
    closeModal();
    document.getElementById("fsg-readiness-launch")?.click();
  });
  safetyPlannerButton.addEventListener("click",()=>{
    closeModal();
    document.getElementById("fsg-rescue-button")?.click();
  });
  openButton?.addEventListener("click", openModal);
  closeButton?.addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  modal.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const focusable = Array.from(modal.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')).filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && modal.classList.contains("fsg-trips-open")) closeModal(); });
  languageSelect?.addEventListener("change", render);
  window.addEventListener("fsg:language-changed", render);

  readTrips();
  render();
})();
