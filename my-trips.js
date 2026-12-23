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
      local: "Trips are saved only in this browser on this device. They are not synced to an account or backed up.",
      saved: "Trip saved on this device.", updated: "Trip updated.", deleted: "Trip deleted.",
      invalid: "Enter a destination and check that the return date is not before departure.",
      storage: "This browser could not save your trip. Check browser storage settings and try again.",
      editButton: "Edit", deleteButton: "Delete", from: "From", to: "To", dates: "Dates not set",
      noReturn: "One-way / return date not set", confirmDelete: "Delete this saved trip?"
    },
    es: {
      add: "Añadir un viaje", edit: "Editar viaje", origin: "Origen (opcional)", destination: "Destino *",
      start: "Fecha de salida", end: "Fecha de regreso", notes: "Notas del viaje (opcional)",
      notesHint: "No añadas datos del pasaporte, información de pago ni contraseñas de reservas.",
      save: "Guardar viaje", update: "Actualizar viaje", cancel: "Cancelar", empty: "Aún no hay viajes guardados.",
      emptyText: "Añade un destino y fechas para empezar a organizar tu viaje.",
      local: "Los viajes se guardan solo en este navegador y dispositivo. No se sincronizan con una cuenta ni tienen copia de seguridad.",
      saved: "Viaje guardado en este dispositivo.", updated: "Viaje actualizado.", deleted: "Viaje eliminado.",
      invalid: "Introduce un destino y comprueba que el regreso no sea anterior a la salida.",
      storage: "Este navegador no pudo guardar el viaje. Revisa el almacenamiento e inténtalo de nuevo.",
      editButton: "Editar", deleteButton: "Eliminar", from: "Desde", to: "Hasta", dates: "Fechas no establecidas",
      noReturn: "Solo ida / sin fecha de regreso", confirmDelete: "¿Eliminar este viaje guardado?"
    },
    vi: {
      add: "Thêm chuyến đi", edit: "Chỉnh sửa chuyến đi", origin: "Điểm khởi hành (không bắt buộc)", destination: "Điểm đến *",
      start: "Ngày khởi hành", end: "Ngày trở về", notes: "Ghi chú chuyến đi (không bắt buộc)",
      notesHint: "Không nhập thông tin hộ chiếu, thanh toán hoặc mật khẩu đặt chỗ.",
      save: "Lưu chuyến đi", update: "Cập nhật chuyến đi", cancel: "Hủy", empty: "Bạn chưa lưu chuyến đi nào.",
      emptyText: "Thêm điểm đến và ngày đi để bắt đầu sắp xếp hành trình.",
      local: "Chuyến đi chỉ được lưu trong trình duyệt trên thiết bị này. Chưa đồng bộ tài khoản hoặc sao lưu.",
      saved: "Đã lưu chuyến đi trên thiết bị này.", updated: "Đã cập nhật chuyến đi.", deleted: "Đã xóa chuyến đi.",
      invalid: "Hãy nhập điểm đến và kiểm tra ngày trở về không trước ngày khởi hành.",
      storage: "Trình duyệt không lưu được chuyến đi. Hãy kiểm tra cài đặt bộ nhớ rồi thử lại.",
      editButton: "Sửa", deleteButton: "Xóa", from: "Từ", to: "Đến", dates: "Chưa chọn ngày",
      noReturn: "Một chiều / chưa chọn ngày về", confirmDelete: "Bạn có muốn xóa chuyến đi đã lưu này không?"
    }
  };

  let trips = [];
  let editingId = null;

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
    setTimeout(() => el("fsg-trip-destination")?.focus(), 0);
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
    el("fsg-trip-notes").value = trip.notes || "";
    render();
    el("fsg-trip-cancel").hidden = false;
    el("fsg-trip-destination").focus();
  }

  function deleteTrip(id) {
    if (!window.confirm(t().confirmDelete)) return;
    const previous = trips;
    trips = trips.filter(trip => trip.id !== id);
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

  el("fsg-trip-cancel").addEventListener("click", () => { resetForm(); render(); });
  openButton?.addEventListener("click", openModal);
  closeButton?.addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && modal.classList.contains("fsg-trips-open")) closeModal(); });
  languageSelect?.addEventListener("change", render);
  window.addEventListener("fsg:language-changed", render);

  readTrips();
  render();
})();
