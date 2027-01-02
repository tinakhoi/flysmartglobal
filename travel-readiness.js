/* FLYSMARTGLOBAL Travel Readiness Checklist.
   Stores checklist state locally only. Never asks for passport numbers, scans,
   payment data or other identity documents. Immigration rules must be checked
   with the relevant official government authority.
*/
(function () {
  "use strict";
  if (window.__FSG_TRAVEL_READINESS__ && typeof window.__FSG_OPEN_READINESS__ === "function") return;
  // Recover from a stale/partial initialization instead of leaving the feature unavailable.
  window.__FSG_TRAVEL_READINESS__ = false;
  document.getElementById("fsg-readiness-launch")?.remove();
  document.getElementById("fsg-readiness-panel")?.remove();

  const STORAGE_KEY = "fsg_travel_readiness_v1";
  const copy = {
    en: {
      button:"Before You Go", title:"Travel Readiness Checklist",
      intro:"Prepare the essentials before departure. This checklist is stored only in this browser on this device.",
      destination:"Destination", destinationHint:"Country or city", departure:"Departure date",
      progress:"Your preparation", complete:"completed", reset:"Reset checklist",
      passport:"Passport and identity", visa:"Visa and entry requirements", tickets:"Flights and transport",
      stay:"Accommodation", insurance:"Travel insurance", health:"Health and medicines",
      money:"Money and payment access", connectivity:"Connectivity and eSIM", documents:"Offline copies and contacts",
      safety:"Local safety and emergency plan", confirm:"Confirm each item only after you have checked it.",
      items:{
        passportValid:"Check passport validity and blank-page requirements with the destination authority.",
        visaCheck:"Check visa, eTA, transit visa and entry rules on official government websites.",
        nameMatch:"Confirm passenger names match travel documents and provider booking records.",
        onward:"Check return or onward-ticket requirements, if applicable.",
        stayConfirm:"Save accommodation address, booking reference and check-in details.",
        insuranceReview:"Review medical, cancellation, baggage and activity coverage and exclusions.",
        healthRules:"Check destination health guidance and any required vaccinations or certificates.",
        medicine:"Pack required medicines in original packaging and check import rules.",
        funds:"Plan access to funds, backup payment methods and local cash where appropriate.",
        connectivityPlan:"Arrange roaming, local SIM or eSIM and keep essential numbers offline.",
        copies:"Keep secure offline copies of itinerary, bookings and travel documents.",
        contacts:"Save trusted-contact, accommodation, airline and local emergency contacts.",
        localLaws:"Review local laws, customs, transport rules and current safety advisories.",
        routePlan:"Plan airport transfers and a backup route to your accommodation."
      },
      note:"Important: requirements vary by nationality, destination, transit country and travel date. This checklist is a planning aid, not legal advice or a confirmation that you qualify to enter. Verify current rules with official authorities and your transport provider.",
      privacy:"Privacy: checklist details stay in this browser's local storage. Do not enter passport numbers, document images, passwords or card details.",
      empty:"Your checklist is ready. Add a destination and tick items as you prepare.",
      saved:"Saved on this device.", print:"Print checklist"
    },
    es: {
      button:"Antes de viajar", title:"Lista de preparación del viaje",
      intro:"Prepara lo esencial antes de salir. Esta lista se guarda solo en este navegador y dispositivo.",
      destination:"Destino", destinationHint:"País o ciudad", departure:"Fecha de salida",
      progress:"Tu preparación", complete:"completado", reset:"Restablecer lista",
      passport:"Pasaporte e identidad", visa:"Visado y requisitos de entrada", tickets:"Vuelos y transporte",
      stay:"Alojamiento", insurance:"Seguro de viaje", health:"Salud y medicamentos",
      money:"Dinero y medios de pago", connectivity:"Conectividad y eSIM", documents:"Copias sin conexión y contactos",
      safety:"Seguridad local y plan de emergencia", confirm:"Marca cada punto solo después de comprobarlo.",
      items:{
        passportValid:"Comprueba la vigencia del pasaporte y las páginas libres con la autoridad del destino.",
        visaCheck:"Consulta visado, eTA, tránsito y entrada en sitios web oficiales del gobierno.",
        nameMatch:"Confirma que los nombres coincidan con los documentos y las reservas.",
        onward:"Comprueba si se exige billete de regreso o continuación.",
        stayConfirm:"Guarda la dirección del alojamiento, referencia y datos de entrada.",
        insuranceReview:"Revisa cobertura médica, cancelación, equipaje, actividades y exclusiones.",
        healthRules:"Consulta recomendaciones sanitarias y vacunas o certificados exigidos.",
        medicine:"Lleva los medicamentos necesarios y comprueba las normas de importación.",
        funds:"Planifica acceso a fondos, métodos de pago alternativos y efectivo local.",
        connectivityPlan:"Prepara roaming, SIM o eSIM y guarda números esenciales sin conexión.",
        copies:"Guarda copias seguras sin conexión del itinerario y las reservas.",
        contacts:"Guarda contactos de confianza, alojamiento, aerolínea y emergencias.",
        localLaws:"Consulta leyes, costumbres, transporte y avisos de seguridad vigentes.",
        routePlan:"Planifica el traslado desde el aeropuerto y una ruta alternativa."
      },
      note:"Importante: los requisitos dependen de la nacionalidad, destino, tránsito y fecha. Esta lista es una ayuda de planificación, no asesoramiento legal ni confirmación de admisión. Verifica las normas vigentes con las autoridades oficiales y el transportista.",
      privacy:"Privacidad: los datos se guardan en el almacenamiento local de este navegador. No introduzcas números de pasaporte, imágenes, contraseñas ni tarjetas.",
      empty:"Tu lista está lista. Añade un destino y marca los puntos al prepararte.",
      saved:"Guardado en este dispositivo.", print:"Imprimir lista"
    },
    vi: {
      button:"Chuẩn bị trước chuyến đi", title:"Danh sách chuẩn bị du lịch",
      intro:"Chuẩn bị những việc cần thiết trước ngày khởi hành. Danh sách chỉ lưu trong trình duyệt trên thiết bị này.",
      destination:"Điểm đến", destinationHint:"Quốc gia hoặc thành phố", departure:"Ngày khởi hành",
      progress:"Mức độ chuẩn bị", complete:"đã hoàn thành", reset:"Đặt lại danh sách",
      passport:"Hộ chiếu và giấy tờ tùy thân", visa:"Visa và điều kiện nhập cảnh", tickets:"Vé máy bay và phương tiện",
      stay:"Nơi lưu trú", insurance:"Bảo hiểm du lịch", health:"Sức khỏe và thuốc men",
      money:"Tiền và phương thức thanh toán", connectivity:"Kết nối và eSIM", documents:"Bản sao ngoại tuyến và liên hệ",
      safety:"An toàn địa phương và phương án khẩn cấp", confirm:"Chỉ đánh dấu sau khi bạn đã tự kiểm tra.",
      items:{
        passportValid:"Kiểm tra thời hạn hộ chiếu và số trang trống theo yêu cầu của cơ quan nước đến.",
        visaCheck:"Kiểm tra visa, eTA, visa quá cảnh và điều kiện nhập cảnh trên website chính phủ chính thức.",
        nameMatch:"Đối chiếu họ tên hành khách với giấy tờ và thông tin đặt chỗ của nhà cung cấp.",
        onward:"Kiểm tra yêu cầu vé khứ hồi hoặc vé đi tiếp nếu có.",
        stayConfirm:"Lưu địa chỉ nơi ở, mã đặt phòng và thông tin nhận phòng.",
        insuranceReview:"Đọc phạm vi bảo hiểm y tế, hủy chuyến, hành lý, hoạt động và các trường hợp loại trừ.",
        healthRules:"Kiểm tra hướng dẫn y tế, vaccine hoặc giấy chứng nhận cần thiết tại điểm đến.",
        medicine:"Mang thuốc cần thiết trong bao bì phù hợp và kiểm tra quy định nhập thuốc.",
        funds:"Chuẩn bị khả năng tiếp cận tiền, phương thức thanh toán dự phòng và tiền mặt địa phương.",
        connectivityPlan:"Chuẩn bị roaming, SIM hoặc eSIM và lưu số điện thoại cần thiết ngoại tuyến.",
        copies:"Lưu bản sao an toàn ngoại tuyến của lịch trình, đặt chỗ và giấy tờ du lịch.",
        contacts:"Lưu liên hệ người thân tin cậy, nơi ở, hãng vận chuyển và số khẩn cấp địa phương.",
        localLaws:"Tìm hiểu luật địa phương, phong tục, quy định giao thông và cảnh báo an toàn mới nhất.",
        routePlan:"Lên kế hoạch đi từ sân bay về nơi ở và một tuyến dự phòng."
      },
      note:"Quan trọng: yêu cầu phụ thuộc quốc tịch, điểm đến, nước quá cảnh và ngày đi. Đây là công cụ lập kế hoạch, không phải tư vấn pháp lý và không xác nhận bạn đủ điều kiện nhập cảnh. Hãy xác minh quy định hiện hành với cơ quan nhà nước chính thức và hãng vận chuyển.",
      privacy:"Quyền riêng tư: dữ liệu danh sách chỉ lưu trong bộ nhớ cục bộ của trình duyệt này. Không nhập số hộ chiếu, ảnh giấy tờ, mật khẩu hoặc thông tin thẻ.",
      empty:"Danh sách đã sẵn sàng. Hãy thêm điểm đến và đánh dấu khi hoàn tất từng việc.",
      saved:"Đã lưu trên thiết bị này.", print:"In danh sách"
    }
  };

  const groups = [
    ["passport", ["passportValid", "visaCheck"]],
    ["tickets", ["nameMatch", "onward"]],
    ["stay", ["stayConfirm"]],
    ["insurance", ["insuranceReview"]],
    ["health", ["healthRules", "medicine"]],
    ["money", ["funds"]],
    ["connectivity", ["connectivityPlan"]],
    ["documents", ["copies", "contacts"]],
    ["safety", ["localLaws", "routePlan"]]
  ];
  const allKeys = groups.flatMap(group => group[1]);
  const lang = () => {
    const selected = document.getElementById("language")?.value || "en";
    return copy[selected] ? selected : "en";
  };
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (_) { return {}; }
  };
  let state = read();
  if (!state.checked || typeof state.checked !== "object") state.checked = {};
  if (!state.destination) state.destination = "";
  if (!state.departure) state.departure = "";

  const style = document.createElement("style");
  style.textContent = `
    #fsg-readiness-launch{border:0;border-radius:999px;padding:10px 15px;background:#0b2a4a;color:#fff;font:700 14px system-ui;cursor:pointer}
    #fsg-readiness-panel{position:fixed;inset:0;z-index:10050;background:rgba(4,16,32,.62);display:none;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}
    #fsg-readiness-panel.is-open{display:flex}
    #fsg-readiness-panel .fsg-r-card{background:#fff;color:#14243a;width:min(760px,100%);margin:auto;border-radius:18px;padding:22px;box-shadow:0 18px 60px #06172a55;font:15px/1.5 system-ui}
    #fsg-readiness-panel .fsg-r-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
    #fsg-readiness-panel h2{font-size:23px;margin:0 0 6px}
    #fsg-readiness-panel h3{font-size:15px;margin:18px 0 8px;color:#0b4777}
    #fsg-readiness-panel p{margin:7px 0 12px;color:#53647a}
    #fsg-readiness-panel label{display:block;font-weight:600;margin:10px 0 5px}
    #fsg-readiness-panel input[type=text],#fsg-readiness-panel input[type=date]{width:100%;box-sizing:border-box;padding:11px;border:1px solid #ccd7e3;border-radius:9px;font:inherit}
    #fsg-readiness-panel .fsg-r-item{display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid #e2e9f0;border-radius:10px;margin:7px 0}
    #fsg-readiness-panel .fsg-r-item input{margin-top:4px;accent-color:#1473c9}
    #fsg-readiness-panel .fsg-r-progress{height:9px;background:#e8eef5;border-radius:20px;overflow:hidden}
    #fsg-readiness-panel .fsg-r-progress span{display:block;height:100%;background:#13845b;width:0;transition:width .2s}
    #fsg-readiness-panel .fsg-r-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:16px}
    #fsg-readiness-panel button{border:1px solid #ccd7e3;border-radius:9px;padding:9px 12px;background:#f7f9fc;color:#172b45;font:600 13px system-ui;cursor:pointer}
    #fsg-readiness-panel button.primary{background:#0b2a4a;color:#fff;border-color:#0b2a4a}
    #fsg-readiness-panel .fsg-r-note{font-size:13px;background:#fff8e8;border:1px solid #f2dfb5;border-radius:10px;padding:12px;color:#664b1e}
    #fsg-readiness-panel .fsg-r-privacy{font-size:12px;border-top:1px solid #e2e9f0;padding-top:12px}
    #fsg-readiness-panel .fsg-r-status{font-size:12px;color:#13845b;min-height:18px}
    @media(max-width:560px){#fsg-readiness-panel{padding:8px}#fsg-readiness-panel .fsg-r-card{padding:16px;border-radius:14px}#fsg-readiness-panel h2{font-size:20px}}
  `;
  document.head.appendChild(style);

  let readinessReturnFocus = null;
  const launch = document.createElement("button");
  launch.id = "fsg-readiness-launch";
  launch.type = "button";
  launch.textContent = copy[lang()].button;
  launch.addEventListener("click", open);
  const nav = document.querySelector(".fsg-traveler-nav") || document.querySelector("header nav");
  (nav || document.body).appendChild(launch);

  const panel = document.createElement("div");
  panel.id = "fsg-readiness-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "fsg-readiness-title");
  panel.addEventListener("click", event => { if (event.target === panel) close(); });
  document.body.appendChild(panel);

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const status = document.getElementById("fsg-r-status");
      if (status) status.textContent = copy[lang()].saved;
    } catch (_) {
      const status = document.getElementById("fsg-r-status");
      if (status) status.textContent = "Local storage unavailable.";
    }
  }
  function progress() {
    const count = allKeys.filter(key => state.checked[key]).length;
    return { count, total: allKeys.length, percent: Math.round(count / allKeys.length * 100) };
  }
  function render() {
    const t = copy[lang()];
    launch.textContent = t.button;
    const p = progress();
    let html = '<div class="fsg-r-card"><div class="fsg-r-top"><div><h2 id="fsg-readiness-title">' + t.title + '</h2><p>' + t.intro + '</p></div><button type="button" data-action="close" aria-label="Close">✕</button></div>';
    html += '<label for="fsg-r-destination">' + t.destination + '</label><input id="fsg-r-destination" type="text" maxlength="100" placeholder="' + t.destinationHint + '">';
    html += '<label for="fsg-r-departure">' + t.departure + '</label><input id="fsg-r-departure" type="date">';
    html += '<h3>' + t.progress + ': ' + p.count + '/' + p.total + ' ' + t.complete + ' (' + p.percent + '%)</h3><div class="fsg-r-progress" role="progressbar" aria-valuenow="' + p.percent + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + p.percent + '%"></span></div>';
    html += '<p>' + t.confirm + '</p>';
    groups.forEach(group => {
      html += '<h3>' + t[group[0]] + '</h3>';
      group[1].forEach(key => {
        html += '<label class="fsg-r-item"><input type="checkbox" data-check="' + key + '"' + (state.checked[key] ? ' checked' : '') + '><span>' + t.items[key] + '</span></label>';
      });
    });
    html += '<div class="fsg-r-note">' + t.note + '</div><p class="fsg-r-privacy">' + t.privacy + '</p>';
    html += '<div class="fsg-r-actions"><button class="primary" type="button" data-action="print">' + t.print + '</button><button type="button" data-action="reset">' + t.reset + '</button><button type="button" data-action="close">' + t.close + '</button></div><div class="fsg-r-status" id="fsg-r-status"></div></div>';
    panel.innerHTML = html;
    panel.querySelector("#fsg-r-destination").value = state.destination;
    panel.querySelector("#fsg-r-departure").value = state.departure;
    panel.querySelectorAll("[data-check]").forEach(input => input.addEventListener("change", () => {
      state.checked[input.dataset.check] = input.checked;
      save();
      render();
    }));
    panel.querySelector("#fsg-r-destination").addEventListener("input", event => { state.destination = event.target.value; save(); });
    panel.querySelector("#fsg-r-departure").addEventListener("change", event => { state.departure = event.target.value; save(); });
    panel.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
      if (button.dataset.action === "close") close();
      if (button.dataset.action === "reset") {
        if (window.confirm(lang() === "vi" ? "Đặt lại toàn bộ danh sách?" : lang() === "es" ? "¿Restablecer toda la lista?" : "Reset the entire checklist?")) {
          state.checked = {}; save(); render();
        }
      }
      if (button.dataset.action === "print") window.print();
    }));
  }
  function open(eventOrTrigger) {
    readinessReturnFocus = eventOrTrigger?.detail?.trigger || (typeof eventOrTrigger?.focus === "function" ? eventOrTrigger : eventOrTrigger?.currentTarget || document.activeElement);
    render(); panel.classList.add("is-open"); document.body.style.overflow = "hidden"; panel.querySelector('[data-action="close"]')?.focus();
  }
  // Expose the action before marking initialization complete; quick actions may call it immediately.
  window.__FSG_OPEN_READINESS__ = trigger => open(trigger || document.activeElement);
  window.__FSG_TRAVEL_READINESS__ = true;
  function close() {
    panel.classList.remove("is-open"); document.body.style.overflow = "";
    const target = readinessReturnFocus; readinessReturnFocus = null;
    if (target?.isConnected) target.focus(); else launch.focus();
  }
  document.addEventListener("keydown", event => { if (event.key === "Escape" && panel.classList.contains("is-open")) close(); });
  window.addEventListener("fsg:language-changed", () => { if (panel.classList.contains("is-open")) render(); else launch.textContent = copy[lang()].button; });
  if (window.FSGI18N?.subscribe) window.FSGI18N.subscribe(() => { if (panel.classList.contains("is-open")) render(); else launch.textContent = copy[lang()].button; });
  save();
})();


/* Load the separate Step 5.1 visa/transit pre-booking intake. */
(function(){if(document.getElementById('fsg-prebooking-visa-script'))return;var s=document.createElement('script');s.id='fsg-prebooking-visa-script';s.src='/pre-booking-visa-check.js?v=5.1.0';s.defer=true;document.head.appendChild(s);})();
