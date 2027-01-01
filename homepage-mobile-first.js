/* Step 5.5.3 — one prominent homepage search wired to the existing global search. */
(function(){
  "use strict";
  if(window.__FSG_HOME_SEARCH__) return;
  window.__FSG_HOME_SEARCH__ = true;
  const copy = {
    en:{headline:"Where Do You Want to Go?",subtitle:"Everything You Need for Your Next Journey.",label:"Search flights, hotels, destinations and travel services",placeholder:"Where would you like to go?",button:"Search",hint:"Search across existing FLYSMARTGLOBAL modules. Booking availability is confirmed by each provider.",quick:"Quick Booking & Explore",rescue:"Travel Rescue",rescueText:"Open the emergency help and flight price alert tools.",visaGuide:"Visa application guide",visaGuideText:"View verified official application procedures.",beforeYouGo:"Before You Go",beforeYouGoText:"Check visa and transit requirements before booking.",flights:"Flights",flightsText:"Compare flight options with our travel partner.",hotels:"Hotels",hotelsText:"Hotel booking integration is not active yet.",destinations:"Explore destinations",destinationsText:"Discover places, activities and travel essentials.",safety:"Travel Safety",safetyText:"Safety information and emergency assistance.",active:"ACTIVE",progress:"IN PROGRESS",module:"OPEN MODULE"},
    es:{headline:"¿A dónde quieres viajar?",subtitle:"Todo lo que necesitas para tu próximo viaje.",label:"Busca vuelos, hoteles, destinos y servicios de viaje",placeholder:"¿A dónde te gustaría ir?",button:"Buscar",hint:"Busca en los módulos existentes de FLYSMARTGLOBAL. Cada proveedor confirma la disponibilidad.",quick:"Reservas rápidas y exploración",rescue:"Rescate de viaje",rescueText:"Abre la ayuda de emergencia y las alertas de precios de vuelos.",visaGuide:"Guía de solicitud de visa",visaGuideText:"Consulta procedimientos oficiales de solicitud verificados.",beforeYouGo:"Antes de viajar",beforeYouGoText:"Comprueba los requisitos de visa y tránsito antes de reservar.",flights:"Vuelos",flightsText:"Compara opciones de vuelos con nuestro socio.",hotels:"Hoteles",hotelsText:"La integración de reservas de hoteles aún no está activa.",destinations:"Explorar destinos",destinationsText:"Descubre lugares, actividades y servicios esenciales.",safety:"Seguridad en viajes",safetyText:"Información de seguridad y asistencia de emergencia.",active:"ACTIVO",progress:"EN PROGRESO",module:"ABRIR MÓDULO"},
    vi:{headline:"Bạn muốn đi đâu?",subtitle:"Mọi thứ bạn cần cho hành trình tiếp theo.",label:"Tìm chuyến bay, khách sạn, điểm đến và dịch vụ du lịch",placeholder:"Bạn muốn đi đâu?",button:"Tìm kiếm",hint:"Tìm trong các mô-đun FLYSMARTGLOBAL hiện có. Nhà cung cấp xác nhận tình trạng đặt dịch vụ.",quick:"Đặt dịch vụ nhanh & Khám phá",rescue:"Cứu hộ du lịch",rescueText:"Mở trợ giúp khẩn cấp và công cụ cảnh báo giá vé.",visaGuide:"Hướng dẫn xin visa",visaGuideText:"Xem quy trình nộp hồ sơ chính thức đã xác minh.",beforeYouGo:"Trước khi khởi hành",beforeYouGoText:"Kiểm tra yêu cầu visa và quá cảnh trước khi đặt vé.",flights:"Chuyến bay",flightsText:"So sánh lựa chọn chuyến bay qua đối tác.",hotels:"Khách sạn",hotelsText:"Tích hợp đặt phòng khách sạn chưa hoạt động.",destinations:"Khám phá điểm đến",destinationsText:"Khám phá địa điểm, hoạt động và tiện ích du lịch.",safety:"An toàn du lịch",safetyText:"Thông tin an toàn và hỗ trợ khẩn cấp.",active:"ĐANG HOẠT ĐỘNG",progress:"ĐANG PHÁT TRIỂN",module:"MỞ MÔ-ĐUN"}
  };
  const lang = () => (document.getElementById("language")?.value || window.FSGI18N?.language?.() || "en").toLowerCase();
  const text = key => (copy[lang()] || copy.en)[key] || copy.en[key] || key;
  function mount(){
    const header = document.querySelector("body > header");
    const hero = header?.querySelector(".hero");
    const main = document.querySelector("body > main");
    if(!header || !hero || !main || document.getElementById("fsg-home-global-search")) return;
    const search = document.createElement("form");
    search.className = "fsg-home-search";
    search.id = "fsg-home-global-search";
    search.setAttribute("role","search");
    const label = document.createElement("label");
    label.htmlFor = "fsg-home-search-input";
    label.dataset.fsgHomeCopy = "label";
    const row = document.createElement("div");
    row.className = "fsg-home-search__row";
    const input = document.createElement("input");
    input.id = "fsg-home-search-input";
    input.type = "search";
    input.autocomplete = "off";
    input.maxLength = 120;
    input.required = true;
    input.dataset.fsgHomeCopy = "placeholder";
    const button = document.createElement("button");
    button.type = "submit";
    button.dataset.fsgHomeCopy = "button";
    row.append(input,button);
    const hint = document.createElement("p");
    hint.className = "fsg-home-search__hint";
    hint.dataset.fsgHomeCopy = "hint";
    search.append(label,row,hint);
    hero.insertAdjacentElement("afterend",search);

    const quick = document.createElement("section");
    quick.id = "fsg-home-quick-actions";
    quick.setAttribute("aria-labelledby","fsg-home-quick-title");
    const heading = document.createElement("h2");
    heading.id = "fsg-home-quick-title";
    heading.className = "fsg-home-quick__heading";
    heading.dataset.fsgHomeCopy = "quick";
    const grid = document.createElement("div");
    grid.className = "fsg-home-quick";
    const entries = [
      ["flights","#flights","flightsText","active"],
      ["hotels","#hotels","hotelsText","progress"],
      ["destinations","#fsg-destination-discovery","destinationsText","module"],
      ["safety","/travel-safety/","safetyText","module"],
      ["beforeYouGo","#fsg-readiness-panel","beforeYouGoText","module"],
      ["rescue","#fsg-emergency-help","rescueText","module"],
      ["visaGuide","#fsg-visa-guide","visaGuideText","module"]
    ];
    for(const [name,href,desc,status] of entries){
      const a=document.createElement("a");
      a.className="fsg-home-quick__item";
      a.href=href;
      if(name==="beforeYouGo") a.addEventListener("click",event=>{event.preventDefault();window.__FSG_OPEN_READINESS__?.(a);});
      if(name==="rescue") a.addEventListener("click",event=>{event.preventDefault();document.getElementById("fsg-rescue-button")?.click();});
      if(name==="visaGuide") a.addEventListener("click",event=>{event.preventDefault();document.getElementById("fsg-visa-application-launch")?.click();});
      const title=document.createElement("strong");
      title.dataset.fsgHomeCopy=name;
      const description=document.createElement("span");
      description.dataset.fsgHomeCopy=desc;
      const badge=document.createElement("em");
      if(status==="progress") badge.className="is-progress";
      badge.dataset.fsgHomeCopy=status;
      a.append(title,description,badge);
      grid.append(a);
    }
    quick.append(heading,grid);
    main.insertAdjacentElement("afterbegin",quick);
    const serviceDiscovery=main.querySelector(".fsg-service-discovery");
    if(serviceDiscovery) quick.insertAdjacentElement("afterend",serviceDiscovery);

    search.addEventListener("submit",event=>{
      event.preventDefault();
      const query=input.value.trim();
      if(!query) return;
      const modalInput=document.getElementById("fgGlobalSearchInput");
      if(modalInput){
        document.dispatchEvent(new CustomEvent("fsg:open-global-search"));
        modalInput.value=query;
        modalInput.dispatchEvent(new Event("input",{bubbles:true}));
      } else {
        const target=document.querySelector("#flights, #fsg-destination-discovery");
        target?.scrollIntoView({behavior:"smooth",block:"start"});
      }
    });
    function translate(){
      const dictionary=copy[lang()]||copy.en;
      const heroTitle=document.getElementById("headline"); if(heroTitle) heroTitle.textContent=dictionary.headline||copy.en.headline;
      const heroSubtitle=document.getElementById("subtitle"); if(heroSubtitle) heroSubtitle.textContent=dictionary.subtitle||copy.en.subtitle;
      search.querySelectorAll("[data-fsg-home-copy]").forEach(el=>{
        const key=el.dataset.fsgHomeCopy;
        if(key==="placeholder") el.placeholder=dictionary[key];
        else el.textContent=dictionary[key]||copy.en[key]||key;
      });
      quick.querySelectorAll("[data-fsg-home-copy]").forEach(el=>{
        const key=el.dataset.fsgHomeCopy;
        el.textContent=dictionary[key]||copy.en[key]||key;
      });
    }
    document.getElementById("language")?.addEventListener("change",translate);
    document.addEventListener("fsg:language-changed",translate);
    translate();
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",mount,{once:true});
  else mount();
})();