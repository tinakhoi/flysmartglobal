/* FLYSMARTGLOBAL Smart Trip Planner + Total Trip Cost
   AI plans are advisory; this module never invents live fares or supplier availability.
   Budget totals use only amounts entered by the traveler.
*/
(function () {
  "use strict";
  if (window.__FSG_SMART_TRIP_V1__) return;
  window.__FSG_SMART_TRIP_V1__ = true;

  const $ = id => document.getElementById(id);
  const language = () => ( $("language")?.value || "en" ).toLowerCase();
  const copy = {
    en: {
      kicker:"PLAN THE WHOLE JOURNEY", title:"Plan smarter. Understand your full trip cost.",
      intro:"Build a practical itinerary with AI and calculate your travel budget using the prices you enter.",
      planner:"AI Smart Trip Planner", plannerText:"Tell us where you want to go, how long you have and what matters to you.",
      origin:"Starting city", destination:"Destination or multi-city route", destinationHint:"Example: Mexico City → Los Angeles → Tokyo → Seoul → Mexico City",
      start:"Departure date", end:"Return date", days:"Trip length (days)", travelers:"Travelers",
      budget:"Target total budget", currency:"Budget currency", interests:"Interests and travel style",
      interestsHint:"Example: food, culture, museums, nature, family-friendly, relaxed pace",
      create:"Create my trip plan", planning:"Creating your plan…", result:"Your suggested itinerary",
      aiNote:"AI suggestions are planning guidance, not verified bookings, live prices or guaranteed opening hours.",
      save:"Save to My Trips", saving:"Saving…", saved:"Trip saved to your account.", signIn:"Sign in and configure the account service to save trips across devices.",
      plannerError:"The AI service is not available. Check the AI configuration and try again.",
      budgetTitle:"Total Trip Cost Calculator", budgetText:"Enter known prices below. The calculator does not fetch live supplier prices.",
      flight:"Flights", hotel:"Hotel / accommodation", food:"Food", transport:"Local transport", tours:"Tours & activities", esim:"eSIM / connectivity", insurance:"Travel insurance", other:"Other costs",
      total:"Estimated trip total", perPerson:"Per traveler", perDay:"Per traveler / day", daysLabel:"Trip days for daily estimate",
      costNote:"Estimate based only on the amounts entered. Check baggage, taxes, resort fees, deposits, exchange fees and supplier conditions separately.",
      multi:"Multi-city planning", multiText:"Use the route field above to plan multiple stops in one journey.",
      flexible:"Cheapest Dates Finder", flexibleText:"Flexible-date fare comparison requires current partner fare data. Use the flight search above for actual quotes; this guide does not claim to know the cheapest date.",
      alerts:"Price Alerts", alertsText:"Create an account-based alert and receive one email when cached partner fare data meets your target price.",
      provider:"Flight search, quotes and availability are supplied by the travel partner. Confirm final price and conditions with the provider.", flightNote:"Enter your route, travel dates and traveler details in the partner search form. Search results and prices come from Aviasales and participating providers; confirm baggage, fees and the final price before booking.",
      fareTitle:"Flexible-date price calendar",fareIntro:"Search Aviasales cached fare data by route and month. Prices are not live quotes and may be stale.",fareOrigin:"Origin IATA code",fareDestination:"Destination IATA code",fareMonth:"Travel month",fareSearch:"Find dates",fareLoading:"Checking cached fares…",fareEmpty:"No matching cached prices were returned. Try another route or month.",fareError:"Price data is not connected yet. The administrator must add the Travelpayouts API token in Cloudflare.",fareSource:"Source: Travelpayouts Aviasales Data API. Cached prices are indicative; confirm the final fare with the provider.",fareDate:"Departure",farePrice:"Cached price",fareStops:"Stops",fareFound:"Data found",currencyUSD:"US dollar (USD)", currencyMXN:"Mexican peso (MXN)", currencyEUR:"Euro (EUR)", currencyVND:"Vietnamese đồng (VND)"
    },
    es: {
      kicker:"PLANIFICA TODO EL VIAJE", title:"Planifica mejor. Conoce el coste total.",
      intro:"Crea un itinerario práctico con IA y calcula tu presupuesto con los importes que introduzcas.",
      planner:"Planificador inteligente con IA", plannerText:"Indica el destino, la duración y tus preferencias.",
      origin:"Ciudad de salida", destination:"Destino o ruta por varias ciudades", destinationHint:"Ejemplo: Ciudad de México → Los Ángeles → Tokio → Seúl → Ciudad de México",
      start:"Fecha de salida", end:"Fecha de regreso", days:"Duración (días)", travelers:"Viajeros",
      budget:"Presupuesto total objetivo", currency:"Moneda del presupuesto", interests:"Intereses y estilo de viaje",
      interestsHint:"Ejemplo: comida, cultura, museos, naturaleza, familia, ritmo tranquilo",
      create:"Crear mi itinerario", planning:"Creando tu itinerario…", result:"Itinerario sugerido",
      aiNote:"Las sugerencias de IA son orientativas; no son reservas confirmadas, precios en tiempo real ni horarios garantizados.",
      save:"Guardar en Mis viajes", saving:"Guardando…", saved:"Viaje guardado en tu cuenta.", signIn:"Inicia sesión y configura el servicio de cuenta para guardar viajes entre dispositivos.",
      plannerError:"El servicio de IA no está disponible. Comprueba la configuración e inténtalo de nuevo.",
      budgetTitle:"Calculadora del coste total", budgetText:"Introduce precios conocidos. La calculadora no consulta precios en vivo.",
      flight:"Vuelos", hotel:"Hotel / alojamiento", food:"Comida", transport:"Transporte local", tours:"Tours y actividades", esim:"eSIM / conectividad", insurance:"Seguro de viaje", other:"Otros gastos",
      total:"Coste total estimado", perPerson:"Por viajero", perDay:"Por viajero / día", daysLabel:"Días del viaje para el cálculo diario",
      costNote:"Estimación basada solo en los importes introducidos. Comprueba equipaje, impuestos, depósitos, tasas de cambio y condiciones del proveedor.",
      multi:"Planificación multidestino", multiText:"Usa el campo de ruta para organizar varias ciudades en un mismo viaje.",
      flexible:"Buscador de fechas económicas", flexibleText:"La comparación de tarifas flexibles requiere datos actuales de los socios. Usa la búsqueda de vuelos para consultar precios reales; esta guía no identifica la fecha más barata.",
      alerts:"Alertas de precio", alertsText:"Crea una alerta en tu cuenta y recibe un correo cuando los datos almacenados del socio alcancen tu precio objetivo.",
      provider:"La búsqueda, las tarifas y la disponibilidad de vuelos proceden del socio de viajes. Confirma el precio final y las condiciones con el proveedor.", flightNote:"Introduce la ruta, las fechas y los viajeros en el formulario del socio. Los resultados y precios proceden de Aviasales y proveedores participantes; confirma equipaje, cargos y precio final antes de reservar.",
      fareTitle:"Calendario de precios por fechas flexibles",fareIntro:"Consulta datos de tarifas almacenadas de Aviasales por ruta y mes. No son cotizaciones en vivo y pueden estar desactualizadas.",fareOrigin:"Código IATA de origen",fareDestination:"Código IATA de destino",fareMonth:"Mes del viaje",fareSearch:"Buscar fechas",fareLoading:"Consultando tarifas almacenadas…",fareEmpty:"No hay precios almacenados para esta ruta y mes. Prueba otra ruta o fecha.",fareError:"Los datos de precios aún no están conectados. El administrador debe añadir el token API de Travelpayouts en Cloudflare.",fareSource:"Fuente: Travelpayouts Aviasales Data API. Los precios almacenados son orientativos; confirma la tarifa final con el proveedor.",fareDate:"Salida",farePrice:"Precio almacenado",fareStops:"Escalas",fareFound:"Datos encontrados",currencyUSD:"Dólar estadounidense (USD)", currencyMXN:"Peso mexicano (MXN)", currencyEUR:"Euro (EUR)", currencyVND:"Dong vietnamita (VND)"
    },
    vi: {
      kicker:"LẬP KẾ HOẠCH TOÀN HÀNH TRÌNH", title:"Lên kế hoạch thông minh. Biết tổng chi phí.",
      intro:"Tạo lịch trình với AI và tính ngân sách dựa trên các khoản giá bạn nhập.",
      planner:"AI Smart Trip Planner", plannerText:"Cho biết điểm đến, thời gian và sở thích của bạn.",
      origin:"Thành phố khởi hành", destination:"Điểm đến hoặc tuyến nhiều thành phố", destinationHint:"Ví dụ: Mexico City → Los Angeles → Tokyo → Seoul → Mexico City",
      start:"Ngày khởi hành", end:"Ngày trở về", days:"Số ngày chuyến đi", travelers:"Số hành khách",
      budget:"Ngân sách tổng mục tiêu", currency:"Tiền tệ ngân sách", interests:"Sở thích và phong cách du lịch",
      create:"Tạo lịch trình cho tôi", planning:"Đang tạo lịch trình…", result:"Lịch trình gợi ý",
      aiNote:"Gợi ý AI chỉ để tham khảo, không phải đặt chỗ xác nhận, giá trực tiếp hoặc giờ mở cửa được bảo đảm.",
      save:"Lưu vào Chuyến đi của tôi", saving:"Đang lưu…", saved:"Đã lưu chuyến đi vào tài khoản.", signIn:"Đăng nhập và cấu hình dịch vụ tài khoản để lưu chuyến đi đồng bộ giữa các thiết bị.",
      plannerError:"Dịch vụ AI hiện chưa khả dụng. Kiểm tra cấu hình AI rồi thử lại.",
      budgetTitle:"Công cụ tính tổng chi phí chuyến đi", budgetText:"Nhập giá bạn biết. Công cụ không tự lấy giá trực tiếp từ nhà cung cấp.",
      flight:"Vé máy bay", hotel:"Khách sạn / lưu trú", food:"Ăn uống", transport:"Di chuyển địa phương", tours:"Tour & hoạt động", esim:"eSIM / kết nối", insurance:"Bảo hiểm du lịch", other:"Chi phí khác",
      total:"Tổng chi phí ước tính", perPerson:"Mỗi hành khách", perDay:"Mỗi người / ngày", daysLabel:"Số ngày để tính chi phí hằng ngày",
      costNote:"Ước tính chỉ dựa trên các khoản bạn nhập. Hãy kiểm tra hành lý, thuế, phí lưu trú, tiền đặt cọc, phí đổi tiền và điều kiện nhà cung cấp.",
      multi:"Lập kế hoạch nhiều thành phố", multiText:"Dùng ô tuyến đường phía trên để sắp xếp nhiều thành phố trong một chuyến đi.",
      flexible:"Tìm ngày bay tiết kiệm", flexibleText:"So sánh giá theo ngày linh hoạt cần dữ liệu giá vé cập nhật từ đối tác. Hãy dùng tìm kiếm chuyến bay phía trên để xem báo giá thực tế; công cụ này không tự khẳng định ngày rẻ nhất.",
      alerts:"Cảnh báo giá vé", alertsText:"Tạo cảnh báo trong tài khoản và nhận một email khi dữ liệu giá lưu trữ từ đối tác đạt mức giá mục tiêu.",
      provider:"Tìm kiếm chuyến bay, báo giá và tình trạng chỗ do đối tác du lịch cung cấp. Xác nhận giá cuối cùng và điều kiện với nhà cung cấp.", flightNote:"Nhập tuyến bay, ngày đi và số hành khách trong biểu mẫu tìm kiếm của đối tác. Kết quả và giá do Aviasales cùng nhà cung cấp tham gia cung cấp; hãy kiểm tra hành lý, phụ phí và giá cuối cùng trước khi đặt.",
      kicker:"LẬP KẾ HOẠCH TOÀN HÀNH TRÌNH", fareTitle:"Lịch giá vé theo ngày linh hoạt",fareIntro:"Tra cứu dữ liệu giá vé Aviasales đã lưu theo tuyến và tháng. Đây không phải báo giá trực tiếp và có thể đã cũ.",fareOrigin:"Mã IATA nơi đi",fareDestination:"Mã IATA nơi đến",fareMonth:"Tháng khởi hành",fareSearch:"Tìm ngày bay",fareLoading:"Đang kiểm tra dữ liệu giá đã lưu…",fareEmpty:"Không có giá phù hợp trong dữ liệu đã lưu. Hãy thử tuyến hoặc tháng khác.",fareError:"Nguồn giá chưa được kết nối. Quản trị viên cần thêm Travelpayouts API token trong Cloudflare.",fareSource:"Nguồn: Travelpayouts Aviasales Data API. Giá đã lưu chỉ để tham khảo; hãy xác nhận giá cuối cùng với nhà cung cấp.",fareDate:"Ngày đi",farePrice:"Giá đã lưu",fareStops:"Điểm dừng",fareFound:"Thời điểm dữ liệu",currencyUSD:"Đô la Mỹ (USD)", currencyMXN:"Peso Mexico (MXN)", currencyEUR:"Euro (EUR)", currencyVND:"Đồng Việt Nam (VND)"
    }
  };

  const root = document.createElement("section");
  root.id = "fsg-trip-planning";
  root.className = "panel";
  root.innerHTML = `
    <div class="fsg-tp-head"><span id="fsg-tp-kicker"></span><h2 id="fsg-tp-title"></h2><p id="fsg-tp-intro" class="sub"></p></div>
    <div class="fsg-tp-grid">
      <section class="fsg-tp-card">
        <h3 id="fsg-tp-planner"></h3><p class="sub" id="fsg-tp-planner-text"></p>
        <form id="fsg-tp-form">
          <div class="fsg-tp-fields">
            <label><span id="fsg-tp-origin-label"></span><input id="fsg-tp-origin" maxlength="100" autocomplete="address-level2"></label>
            <label class="fsg-tp-wide"><span id="fsg-tp-destination-label"></span><input id="fsg-tp-destination" maxlength="240" required></label>
            <small class="fsg-tp-wide" id="fsg-tp-destination-hint"></small>
            <label><span id="fsg-tp-start-label"></span><input id="fsg-tp-start" type="date"></label>
            <label><span id="fsg-tp-end-label"></span><input id="fsg-tp-end" type="date"></label>
            <label><span id="fsg-tp-days-label"></span><input id="fsg-tp-days" type="number" min="1" max="90" value="7"></label>
            <label><span id="fsg-tp-travelers-label"></span><input id="fsg-tp-travelers" type="number" min="1" max="20" value="1"></label>
            <label><span id="fsg-tp-budget-label"></span><input id="fsg-tp-budget" type="number" min="0" step="0.01" placeholder="e.g. 2500"></label>
            <label><span id="fsg-tp-currency-label"></span><select id="fsg-tp-currency"><option value="USD"></option><option value="MXN"></option><option value="EUR"></option><option value="VND"></option></select></label>
            <label class="fsg-tp-wide"><span id="fsg-tp-interests-label"></span><textarea id="fsg-tp-interests" rows="3" maxlength="800"></textarea></label>
          </div>
          <button class="fsg-tp-primary" id="fsg-tp-create" type="submit"></button>
        </form>
        <div id="fsg-tp-output" class="fsg-tp-output" aria-live="polite" hidden><h4 id="fsg-tp-result-title"></h4><div id="fsg-tp-result-text"></div><p class="fsg-tp-note" id="fsg-tp-ai-note"></p><button class="fsg-tp-secondary" id="fsg-tp-save" type="button"></button></div>
      </section>
      <section class="fsg-tp-card">
        <h3 id="fsg-tp-budget-title"></h3><p class="sub" id="fsg-tp-budget-text"></p>
        <div class="fsg-tp-budget-grid" id="fsg-tp-budget-grid"></div>
        <div class="fsg-tp-total"><span id="fsg-tp-total-label"></span><strong id="fsg-tp-total">—</strong><div><span id="fsg-tp-person-label"></span> <b id="fsg-tp-person">—</b></div><div><span id="fsg-tp-day-label"></span> <b id="fsg-tp-day">—</b></div></div>
        <label class="fsg-tp-days-cost"><span id="fsg-tp-days-cost-label"></span><input id="fsg-tp-cost-days" type="number" min="1" max="365" value="7"></label>
        <p class="fsg-tp-note" id="fsg-tp-cost-note"></p>
      </section>
    </div>
    <div class="fsg-tp-status-grid">
      <article><h3 id="fsg-tp-multi-title"></h3><p id="fsg-tp-multi-text"></p></article>
      <article><h3 id="fsg-tp-flex-title"></h3><p id="fsg-tp-flex-text"></p></article>
      <article><h3 id="fsg-tp-alert-title"></h3><p id="fsg-tp-alert-text"></p></article>
    </div>
    <section class="fsg-tp-fare-panel" aria-labelledby="fsg-tp-fare-title">
      <h3 id="fsg-tp-fare-title"></h3><p class="sub" id="fsg-tp-fare-intro"></p>
      <form id="fsg-tp-fares" class="fsg-tp-fields">
        <label><span id="fsg-tp-fare-origin-label"></span><input id="fsg-tp-fare-origin" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" autocomplete="off" required></label>
        <label><span id="fsg-tp-fare-destination-label"></span><input id="fsg-tp-fare-destination" maxlength="3" minlength="3" pattern="[A-Za-z]{3}" autocomplete="off" required></label>
        <label><span id="fsg-tp-fare-month-label"></span><input id="fsg-tp-fare-month" type="month" required></label>
        <button class="fsg-tp-primary" id="fsg-tp-fare-search" type="submit"></button>
      </form>
      <p class="fsg-tp-note" id="fsg-tp-fare-source"></p>
      <div id="fsg-tp-fare-results" aria-live="polite"></div>
      <div id="fsg-tp-route-distance" class="fsg-tp-route-distance" aria-live="polite"></div>
    </section>
    <p class="fsg-tp-provider" id="fsg-tp-provider"></p>
  `;
  const flights = $("flights");
  const flightPanel = $("flights");
  if (flightPanel) {
    flightPanel.classList.add("fsg-flight-primary");
    const note = document.createElement("p");
    note.id = "fsg-flight-provider-note";
    note.className = "fsg-flight-provider-note";
    const widget = flightPanel.querySelector(".widget-area");
    if (widget) widget.insertAdjacentElement("afterend", note);
  }
  const discovery = $("fsg-destination-discovery");
  if (discovery) discovery.insertAdjacentElement("afterend", root);
  else if (flights) flights.insertAdjacentElement("afterend", root);
  else return;

  const style = document.createElement("style");
  style.textContent = `
    #fsg-trip-planning{margin:26px 0;padding:clamp(16px,3vw,26px);border:1px solid #d8e3f0;background:#fff}
    #fsg-trip-planning .fsg-tp-head{max-width:780px;margin-bottom:18px}
    #fsg-trip-planning .fsg-tp-head>span{font-size:11px;font-weight:800;letter-spacing:1.4px;color:#087e70}
    #fsg-trip-planning h2{font-size:clamp(23px,3vw,30px);margin:7px 0}
    #fsg-trip-planning h3{font-size:19px;margin:0 0 8px}
    #fsg-trip-planning .fsg-tp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
    #fsg-trip-planning .fsg-tp-card{min-width:0;border:1px solid #dce5f0;border-radius:14px;padding:17px;background:#fbfdff}
    #fsg-trip-planning .fsg-tp-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
    #fsg-trip-planning label{display:block;min-width:0;font-size:13px;font-weight:700;color:#24364c}
    #fsg-trip-planning label span{display:block;margin-bottom:5px}
    #fsg-trip-planning input,#fsg-trip-planning select,#fsg-trip-planning textarea{width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid #cbd6e3;border-radius:8px;background:#fff;color:#14243a;font:inherit}
    #fsg-trip-planning textarea{resize:vertical}
    #fsg-trip-planning .fsg-tp-wide{grid-column:1/-1}
    #fsg-trip-planning small{color:#64748b;line-height:1.5}
    #fsg-trip-planning button{border:0;border-radius:9px;padding:11px 15px;font-weight:750;cursor:pointer}
    #fsg-trip-planning button:disabled{opacity:.65;cursor:wait}
    #fsg-trip-planning .fsg-tp-primary{width:100%;margin-top:13px;background:#1264d8;color:#fff}
    #fsg-trip-planning .fsg-tp-secondary{margin-top:8px;background:#e7effb;color:#174a86}
    #fsg-trip-planning .fsg-tp-output{margin-top:15px;padding:14px;border:1px solid #cbdcf2;border-radius:11px;background:#fff}
    #fsg-trip-planning .fsg-tp-output h4{margin:0 0 8px}
    #fsg-trip-planning #fsg-tp-result-text{white-space:pre-wrap;line-height:1.65;font-size:14px}
    #fsg-trip-planning .fsg-tp-note{font-size:12px;line-height:1.55;color:#64748b}
    #fsg-trip-planning .fsg-tp-budget-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    #fsg-trip-planning .fsg-tp-total{margin-top:14px;padding:15px;border-radius:11px;background:#edf5ff;color:#102f55}
    #fsg-trip-planning .fsg-tp-total>span{display:block;font-size:13px}
    #fsg-trip-planning .fsg-tp-total>strong{display:block;font-size:28px;margin:4px 0 10px}
    #fsg-trip-planning .fsg-tp-total>div{font-size:13px;margin-top:4px}
    #fsg-trip-planning .fsg-tp-days-cost{margin-top:12px}
    #fsg-trip-planning .fsg-tp-status-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}
    #fsg-trip-planning .fsg-tp-status-grid article{padding:13px;border:1px solid #e0e7ef;border-radius:11px;background:#f8fafc}
    #fsg-trip-planning .fsg-tp-status-grid h3{font-size:15px}
    #fsg-trip-planning .fsg-tp-status-grid p{margin:0;font-size:13px;line-height:1.55;color:#596b80}
    #fsg-trip-planning .fsg-tp-provider{font-size:12px;line-height:1.55;color:#64748b;margin:14px 0 0}
    #fsg-trip-planning .fsg-tp-fare-panel{margin-top:16px;padding:16px;border:1px solid #dce5f0;border-radius:13px;background:#fbfdff}#fsg-trip-planning .fsg-tp-fare-panel form{max-width:760px}#fsg-trip-planning .fsg-tp-fare-panel button{align-self:end}#fsg-trip-planning .fsg-tp-route-distance{margin-top:12px;padding:12px;border:1px solid #dce5f0;border-radius:10px;background:#fff;font-size:13px;line-height:1.55}#fsg-trip-planning .fsg-tp-route-distance:empty{display:none}#fsg-trip-planning .fsg-tp-fare-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}#fsg-trip-planning .fsg-tp-fare-table th,#fsg-trip-planning .fsg-tp-fare-table td{padding:9px;border-bottom:1px solid #e2e8f0;text-align:left}
    @media(max-width:720px){#fsg-trip-planning .fsg-tp-grid{grid-template-columns:1fr}#fsg-trip-planning .fsg-tp-status-grid{grid-template-columns:1fr}}
    @media(max-width:430px){#fsg-trip-planning .fsg-tp-fields,#fsg-trip-planning .fsg-tp-budget-grid{grid-template-columns:1fr}}
    #flights.fsg-flight-primary{border:2px solid #b8d2ee;box-shadow:0 14px 34px #123a6418;scroll-margin-top:16px}
    #flights.fsg-flight-primary .widget-title{font-size:clamp(25px,3.5vw,34px);margin-bottom:6px}
    #flights.fsg-flight-primary .fsg-flight-visual{height:clamp(125px,17vw,190px);overflow:hidden;border-radius:13px;margin:14px 0}
    #flights.fsg-flight-primary .fsg-flight-visual img{width:100%;height:100%;object-fit:cover}
    #flights.fsg-flight-primary .widget-area{min-height:210px}
    .fsg-flight-provider-note{margin:12px 0 0;padding:11px 13px;border-left:3px solid #1264d8;background:#f1f6fc;border-radius:7px;color:#42566d;font-size:12px;line-height:1.55}
  `;
  document.head.appendChild(style);

  const budgetKeys = ["flight","hotel","food","transport","tours","esim","insurance","other"];
  const budgetGrid = $("fsg-tp-budget-grid");
  budgetGrid.innerHTML = budgetKeys.map(key => `<label><span data-budget-label="${key}"></span><input type="number" min="0" step="0.01" inputmode="decimal" data-budget="${key}" value="0"></label>`).join("");

  function currentCopy(){return copy[language()] || copy.en;}
  function money(value){
    const code = $("fsg-tp-currency").value;
    try{return new Intl.NumberFormat(language(),{style:"currency",currency:code,maximumFractionDigits:code==="VND"?0:2}).format(value);}
    catch{return code+" "+Number(value).toFixed(2);}
  }
  function updateBudget(){
    const values = [...root.querySelectorAll("[data-budget]")].map(input=>Math.max(0,Number(input.value)||0));
    const total = values.reduce((sum,value)=>sum+value,0);
    const travelers = Math.max(1,Number($("fsg-tp-travelers").value)||1);
    const days = Math.max(1,Number($("fsg-tp-cost-days").value)||1);
    $("fsg-tp-total").textContent = money(total);
    $("fsg-tp-person").textContent = money(total/travelers);
    $("fsg-tp-day").textContent = money(total/travelers/days);
  }
  function render(){
    const t=currentCopy();
    const ids = {
      "fsg-tp-kicker":"kicker","fsg-tp-title":"title","fsg-tp-intro":"intro",
      "fsg-tp-planner":"planner","fsg-tp-planner-text":"plannerText",
      "fsg-tp-origin-label":"origin","fsg-tp-destination-label":"destination",
      "fsg-tp-start-label":"start","fsg-tp-end-label":"end","fsg-tp-days-label":"days",
      "fsg-tp-travelers-label":"travelers","fsg-tp-budget-label":"budget",
      "fsg-tp-currency-label":"currency","fsg-tp-interests-label":"interests",
      "fsg-tp-create":"create","fsg-tp-result-title":"result","fsg-tp-ai-note":"aiNote",
      "fsg-tp-save":"save","fsg-tp-budget-title":"budgetTitle","fsg-tp-budget-text":"budgetText",
      "fsg-tp-total-label":"total","fsg-tp-person-label":"perPerson","fsg-tp-day-label":"perDay",
      "fsg-tp-days-cost-label":"daysLabel","fsg-tp-cost-note":"costNote",
      "fsg-tp-multi-title":"multi","fsg-tp-multi-text":"multiText",
      "fsg-tp-flex-title":"flexible","fsg-tp-flex-text":"flexibleText",
      "fsg-tp-alert-title":"alerts","fsg-tp-alert-text":"alertsText",
"fsg-tp-fare-title":"fareTitle","fsg-tp-fare-intro":"fareIntro","fsg-tp-fare-origin-label":"fareOrigin","fsg-tp-fare-destination-label":"fareDestination","fsg-tp-fare-month-label":"fareMonth","fsg-tp-fare-search":"fareSearch","fsg-tp-fare-source":"fareSource",
      "fsg-tp-provider":"provider"
    };
    Object.keys(ids).forEach(id=>{const node=$(id);if(node)node.textContent=t[ids[id]];});
    $("fsg-tp-destination-hint").textContent=t.destinationHint;
    const flightNote=$("fsg-flight-provider-note");if(flightNote)flightNote.textContent=t.flightNote;
    $("fsg-tp-interests").placeholder=t.interestsHint;
    $("fsg-tp-currency").options[0].text=t.currencyUSD;
    $("fsg-tp-currency").options[1].text=t.currencyMXN;
    $("fsg-tp-currency").options[2].text=t.currencyEUR;
    $("fsg-tp-currency").options[3].text=t.currencyVND;
    budgetKeys.forEach(key=>{const node=root.querySelector('[data-budget-label="'+key+'"]');if(node)node.textContent=t[key];});
    updateBudget();
  }
  let lastPlan = "";
  function renderPlannerSources(sources,status,checkedAt,aiStatus){
    let panel=$("fsg-tp-sources");
    if(!panel){panel=document.createElement("section");panel.id="fsg-tp-sources";panel.className="fsg-tp-sources";$("fsg-tp-output").appendChild(panel);}
    if(!document.getElementById("fsg-tp-sources-style")){const style=document.createElement("style");style.id="fsg-tp-sources-style";style.textContent="#fsg-tp-sources{margin-top:14px;padding:14px;border:1px solid #dce5f0;border-radius:12px;background:#fff}#fsg-tp-sources h4{margin:0 0 9px}#fsg-tp-sources ol{padding-left:22px}#fsg-tp-sources li{margin:9px 0}#fsg-tp-sources a{font-weight:700;overflow-wrap:anywhere}#fsg-tp-sources p{font-size:12px;color:#637187;line-height:1.5}";document.head.appendChild(style);}
    panel.replaceChildren();
    const labels={en:{title:"Research sources",none:"No current web sources were found. Treat this itinerary as general planning guidance, not verified destination research.",notReady:"Live global search is not configured or available.",checked:"Research checked",ai:"AI summary unavailable."},es:{title:"Fuentes de investigación",none:"No se encontraron fuentes web actuales. Trata este itinerario como orientación general, no como investigación verificada del destino.",notReady:"La búsqueda global no está configurada o no está disponible.",checked:"Consulta realizada",ai:"El resumen de IA no está disponible."},vi:{title:"Nguồn nghiên cứu",none:"Không tìm thấy nguồn web hiện tại. Hãy xem lịch trình này là gợi ý lập kế hoạch chung, chưa phải nghiên cứu điểm đến đã xác minh.",notReady:"Tìm kiếm toàn cầu chưa được cấu hình hoặc hiện không khả dụng.",checked:"Thời điểm tra cứu",ai:"AI chưa tạo được phần tổng hợp."}};
    const t=labels[language()]||labels.en,heading=document.createElement("h4");heading.textContent=t.title;panel.append(heading);
    if(sources.length){const list=document.createElement("ol");sources.forEach(source=>{const item=document.createElement("li"),link=document.createElement("a"),desc=document.createElement("p");link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";link.dataset.fsgTranslate="true";link.classList.add("fsg-translate-source");link.textContent=source.title;desc.textContent=[source.domain,source.description].filter(Boolean).join(" — ");item.append(link,desc);list.append(item);});panel.append(list);}
    else{const note=document.createElement("p");note.textContent=status==="search_not_configured"?t.notReady:t.none;panel.append(note);}
    if(aiStatus!=="generated"){const note=document.createElement("p");note.textContent=t.ai;panel.append(note);}
    if(checkedAt){const time=document.createElement("small");time.textContent=t.checked+": "+new Date(checkedAt).toLocaleString(language());panel.append(time);}
  }
  async function lookupAirportRoute(origin,destination){
    const codes=[origin.toLowerCase(),destination.toLowerCase()].sort();
    const routeUrl="https://airportmiles.com/api/v1/routes/"+codes.join("-")+".json";
    try{
      const response=await fetch(routeUrl,{headers:{Accept:"application/json"},cache:"force-cache",signal:AbortSignal.timeout(9000)});
      if(response.ok){
        const data=await response.json(),km=Number(data?.distance?.km);
        if(Number.isFinite(km)&&km>0)return {km,source:"AirportMiles route data",estimatedMinutes:Number(data?.flightTime?.estimateMin)||null};
      }
    }catch{}
    try{
      const loadAirport=async code=>{
        const response=await fetch("https://airportmiles.com/api/v1/airports/"+code.toLowerCase()+".json",{headers:{Accept:"application/json"},cache:"force-cache",signal:AbortSignal.timeout(9000)});
        if(!response.ok)return null;
        const data=await response.json();return data?.airport||null;
      };
      const [a,b]=await Promise.all([loadAirport(origin),loadAirport(destination)]);
      const lat1=Number(a?.latitude),lon1=Number(a?.longitude),lat2=Number(b?.latitude),lon2=Number(b?.longitude);
      if(![lat1,lon1,lat2,lon2].every(Number.isFinite))return null;
      const rad=Math.PI/180,dLat=(lat2-lat1)*rad,dLon=(lon2-lon1)*rad;
      const h=Math.sin(dLat/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin(dLon/2)**2;
      const km=6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
      return {km,source:"AirportMiles airport coordinates",straightLine:true};
    }catch{return null;}
  }
  function showAirportRoute(result,origin,destination){
    const target=$("fsg-tp-route-distance");if(!target)return;
    target.textContent="";
    if(!result){
      target.textContent=language()==="vi"?"Chưa có dữ liệu khoảng cách cho cặp sân bay này.":language()==="es"?"No hay datos de distancia para este par de aeropuertos.":"No distance data is available for this airport pair.";
      return;
    }
    const locale=language()==="vi"?"vi-VN":language()==="es"?"es-MX":"en-US";
    const distance=new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(result.km);
    const title=document.createElement("strong");
    title.textContent=language()==="vi"?"Khoảng cách tham khảo: ":language()==="es"?"Distancia de referencia: ":"Reference distance: ";
    const value=document.createElement("span");
    value.textContent=distance+" km ("+origin+" → "+destination+")";
    target.append(title,value);
    if(result.estimatedMinutes){
      const hours=Math.floor(result.estimatedMinutes/60),minutes=result.estimatedMinutes%60;
      const time=document.createElement("p");
      time.textContent=(language()==="vi"?"Thời gian bay ước tính: ":language()==="es"?"Tiempo de vuelo estimado: ":"Estimated flight time: ")+(hours?hours+"h ":"")+minutes+"m";
      target.appendChild(time);
    }
    if(result.straightLine){
      const note=document.createElement("p");
      note.textContent=language()==="vi"?"Đây là khoảng cách đường chim bay giữa tọa độ sân bay, không phải đường bay thực tế.":language()==="es"?"Es una distancia geodésica entre aeropuertos, no una ruta aérea real.":"This is a great-circle airport-to-airport distance, not an actual flown route.";
      target.appendChild(note);
    }
    const source=document.createElement("a");
    source.href="https://airportmiles.com/api";
    source.target="_blank";source.rel="noopener noreferrer";
    source.textContent="AirportMiles API · CC0 airport/distance data";
    target.appendChild(document.createTextNode(" "));
    target.appendChild(source);
  }
  $("fsg-tp-fares").addEventListener("submit",async event=>{
    event.preventDefault();
    const t=currentCopy(),button=$("fsg-tp-fare-search"),results=$("fsg-tp-fare-results");
    const origin=$("fsg-tp-fare-origin").value.trim().toUpperCase(),destination=$("fsg-tp-fare-destination").value.trim().toUpperCase(),month=$("fsg-tp-fare-month").value;
    if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||!month)return;
    button.disabled=true;button.textContent=t.fareLoading;results.textContent=t.fareLoading;
    const routeLookup=lookupAirportRoute(origin,destination).then(result=>showAirportRoute(result,origin,destination));
    const market=({en:"US",es:"MX",vi:"VN"}[language()]||"US"),currency=$("fsg-tp-currency").value;
    try{
      const query=new URLSearchParams({origin,destination,month,market,currency});
      const response=await fetch("/api/flights/price-calendar?"+query.toString(),{credentials:"same-origin",cache:"no-store"});
      const data=await response.json();
      if(!response.ok||!data.ok)throw new Error(data.error||"Unavailable");
      results.textContent="";
      if(!Array.isArray(data.prices)||!data.prices.length){results.textContent=t.fareEmpty;return;}
      const table=document.createElement("table");table.className="fsg-tp-fare-table";
      const head=document.createElement("thead"),row=document.createElement("tr");
      [t.fareDate,t.farePrice,t.fareStops,t.fareFound].forEach(label=>{const th=document.createElement("th");th.textContent=label;row.appendChild(th);});head.appendChild(row);table.appendChild(head);
      const body=document.createElement("tbody");
      data.prices.forEach(item=>{const tr=document.createElement("tr");const vals=[item.departureDate,money(Number(item.price)),item.stops===null?"—":String(item.stops),item.foundAt?new Date(item.foundAt).toLocaleString(language()):"—"];vals.forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.appendChild(td);});body.appendChild(tr);});
      table.appendChild(body);results.appendChild(table);
      const note=document.createElement("p");note.className="fsg-tp-note";note.textContent=t.fareSource;results.appendChild(note);
    }catch(error){results.textContent=error.message==="Flight price data is not configured yet."?t.fareError:t.fareError;}
    finally{await routeLookup;button.disabled=false;button.textContent=t.fareSearch;}
  });
  $("fsg-tp-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const t=currentCopy(),destination=$("fsg-tp-destination").value.trim();
    if(!destination)return;
    const origin=$("fsg-tp-origin").value.trim();
    const start=$("fsg-tp-start").value,end=$("fsg-tp-end").value;
    if(start&&end&&end<start){$("fsg-tp-result-text").textContent="";$("fsg-tp-output").hidden=false;$("fsg-tp-result-text").textContent=language()==="vi"?"Ngày về phải sau ngày đi.":language()==="es"?"La fecha de regreso debe ser posterior a la salida.":"Return date must be after departure.";return;}
    const days=Math.max(1,Math.min(90,Number($("fsg-tp-days").value)||7));
    const travelers=Math.max(1,Math.min(20,Number($("fsg-tp-travelers").value)||1));
    const budget=$("fsg-tp-budget").value;
    const currency=$("fsg-tp-currency").value;
    const interests=$("fsg-tp-interests").value.trim();
    const prompt = [
      "Create a practical travel itinerary for FLYSMARTGLOBAL.",
      "Reply in "+({en:"English",es:"Spanish",vi:"Vietnamese"}[language()]||"English")+".",
      "Starting city: "+(origin||"Not specified")+".",
      "Destination / route: "+destination+".",
      "Departure: "+(start||"Not specified")+". Return: "+(end||"Not specified")+". Duration: "+days+" days.",
      "Travelers: "+travelers+". Target total budget: "+(budget?budget+" "+currency:"Not specified")+".",
      "Interests and pace: "+(interests||"Balanced first-time visitor itinerary")+".",
      "Return a structured day-by-day itinerary with morning, afternoon and evening activities, realistic travel-time buffers, meal suggestions, and practical transport between stops.",
      "When a target budget is supplied, allocate it across flights, accommodation, food, local transport, activities, connectivity, insurance and contingency; show per-person and group totals and flag any likely overrun. Do not invent supplier quotes or imply these are live prices.",
      "Separate verified facts from planning assumptions. If current prices, opening hours, entry rules or transport timetables are unavailable, say what must be checked and where. Finish with a short booking-priority and preparation checklist.",
      "Do not invent live ticket, hotel or tour prices, current availability, exact opening hours, visa rules or emergency phone numbers. Flag items the traveler must verify from official sources.",
      "For multiple cities, divide days sensibly and note intercity transport as an estimate, not a quote."
    ].join("\n");
    const button=$("fsg-tp-create");button.disabled=true;button.textContent=t.planning;
    $("fsg-tp-output").hidden=false;$("fsg-tp-result-text").textContent=t.planning;
    try{
      const response=await fetch("/api/chat",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:prompt,language:language(),mode:"planner",destination,origin,start,end,days,travelers,budget,currency,interests})});
      const data=await response.json();
      if(!response.ok||!data.reply)throw new Error(data.error||"AI unavailable");
      lastPlan=data.reply;
      $("fsg-tp-result-text").textContent=lastPlan;
      renderPlannerSources(data.sources||[],data.sourceStatus,data.checkedAt,data.aiStatus);
      $("fsg-tp-save").hidden=false;
    }catch(error){
      lastPlan="";
      const oldSources=$("fsg-tp-sources");if(oldSources)oldSources.remove();
      $("fsg-tp-result-text").textContent=t.plannerError;
      $("fsg-tp-save").hidden=true;
    }finally{button.disabled=false;button.textContent=t.create;}
  });
  $("fsg-tp-save").addEventListener("click",async()=>{
    if(!lastPlan)return;
    const t=currentCopy(),button=$("fsg-tp-save");
    button.disabled=true;button.textContent=t.saving;
    const payload={origin:$("fsg-tp-origin").value.trim(),destination:$("fsg-tp-destination").value.trim(),start:$("fsg-tp-start").value,end:$("fsg-tp-end").value,notes:lastPlan.slice(0,1500)};
    try{
      const response=await fetch("/api/trips",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok||!data.ok)throw new Error(data.error||"Sign in required");
      button.textContent=t.saved;
    }catch(error){
      button.textContent=t.signIn;
    }finally{button.disabled=false;}
  });
  root.addEventListener("input",event=>{if(event.target.matches("[data-budget],#fsg-tp-travelers,#fsg-tp-cost-days"))updateBudget();});
  $("fsg-tp-currency").addEventListener("change",updateBudget);
  const languageControl=$("language");
  if(languageControl)languageControl.addEventListener("change",render);
  window.addEventListener("fsg:language-changed",render);
  const currencyByLanguage={en:"USD",es:"MXN",vi:"VND"};
  $("fsg-tp-currency").value=currencyByLanguage[language()]||"USD";
  $("fsg-tp-save").hidden=true;
  render();
})();