/* FLYSMARTGLOBAL grouped traveler navigation — EN / ES / VI */
(function(){
  "use strict";
  if(window.__FSG_TRAVELER_NAV__) return;
  window.__FSG_TRAVELER_NAV__=true;
  const copy={
    en:{explore:"Explore",flights:"Flights",trips:"My Trip",safety:"Travel Safety",account:"Account",more:"More",menu:"Browse travel categories",groups:{explore:"Explore",flights:"Flights",stay:"Stay",transport:"Transport",experiences:"Experiences","money":"Money & Payments","safety":"Travel Safety","trip":"My Trip",partners:"Partners"},items:{destinations:"Destinations",guides:"Destination Guides",things:"Things to Do",search:"Global Search",flightSearch:"Flight Search",tracker:"Flight Tracker",flexible:"Flexible Dates",alerts:"Price Alerts",hotels:"Hotels",accommodation:"Accommodation",cars:"Car Rental",uber:"Uber & Ride-hailing",transfers:"Airport Transfers",tours:"Tours & Activities",tickets:"Attraction Tickets",currency:"Currency Converter",atm:"ATM Locator",transferMoney:"Money Transfer",crypto:"Crypto Services",emergency:"Emergency Assistance",immigration:"Immigration & Driving Guides",insurance:"Travel Insurance",planner:"Trip Planner",budget:"Travel Budget Calculator",wallet:"Travel Wallet",itinerary:"My Itinerary",partnerHub:"Partner Portal",affiliate:"Affiliate Center",business:"Business Registration",sponsored:"Sponsored Listings",contact:"Contact Us",trust:"Trust & Privacy",safeTrip:"Safe Trip",world:"My World",buddy:"Travel Buddy",rescue:"Emergency Resources",global:"Global Travel",emergency:"Emergency Help Center",partners:"Partner Hub"},states:{soon:"Coming soon",progress:"Integration in progress",external:"External partner service",info:"Information only"}},
    es:{explore:"Explorar",flights:"Vuelos",trips:"Mi viaje",safety:"Seguridad",account:"Cuenta",more:"Más",menu:"Explorar categorías de viaje",groups:{explore:"Explorar",flights:"Vuelos",stay:"Alojamiento",transport:"Transporte",experiences:"Experiencias",money:"Dinero y pagos",safety:"Seguridad",trip:"Mi viaje",partners:"Socios"},items:{destinations:"Destinos",guides:"Guías de destino",things:"Qué hacer",search:"Búsqueda global",flightSearch:"Buscar vuelos",tracker:"Seguimiento de vuelos",flexible:"Fechas flexibles",alerts:"Alertas de precios",hotels:"Hoteles",accommodation:"Alojamiento",cars:"Alquiler de autos",uber:"Uber y transporte privado",transfers:"Traslados al aeropuerto",tours:"Tours y actividades",tickets:"Entradas a atracciones",currency:"Conversor de divisas",atm:"Cajeros automáticos",transferMoney:"Transferencias de dinero",crypto:"Servicios cripto",emergency:"Asistencia de emergencia",immigration:"Guías de inmigración y conducción",insurance:"Seguro de viaje",planner:"Planificador de viajes",budget:"Calculadora de presupuesto",wallet:"Cartera de viaje",itinerary:"Mi itinerario",partnerHub:"Portal de socios",affiliate:"Centro de afiliados",business:"Registro de empresas",sponsored:"Anuncios patrocinados",contact:"Contáctanos",trust:"Confianza y privacidad",safeTrip:"Viaje seguro",world:"Mi mundo",buddy:"Compañero de viaje",rescue:"Recursos de emergencia",global:"Viajes globales",emergency:"Centro de ayuda de emergencia",partners:"Centro de socios"},states:{soon:"Próximamente",progress:"Integración en curso",external:"Servicio de socio externo",info:"Solo información"}},
    vi:{explore:"Khám phá",flights:"Chuyến bay",trips:"Chuyến đi",safety:"An toàn",account:"Tài khoản",more:"Thêm",menu:"Danh mục du lịch",groups:{explore:"Khám phá",flights:"Chuyến bay",stay:"Lưu trú",transport:"Di chuyển",experiences:"Trải nghiệm",money:"Tiền tệ & Thanh toán",safety:"An toàn du lịch",trip:"Chuyến đi của tôi",partners:"Đối tác"},items:{destinations:"Điểm đến",guides:"Cẩm nang điểm đến",things:"Hoạt động nên thử",search:"Tìm kiếm toàn cầu",flightSearch:"Tìm chuyến bay",tracker:"Theo dõi chuyến bay",flexible:"Ngày bay linh hoạt",alerts:"Cảnh báo giá",hotels:"Khách sạn",accommodation:"Chỗ lưu trú",cars:"Thuê xe",uber:"Uber & gọi xe",transfers:"Đưa đón sân bay",tours:"Tour & Hoạt động",tickets:"Vé tham quan",currency:"Công cụ đổi tiền",atm:"Tìm ATM",transferMoney:"Chuyển tiền",crypto:"Dịch vụ Crypto",emergency:"Hỗ trợ khẩn cấp",immigration:"Hướng dẫn nhập cảnh & lái xe",insurance:"Bảo hiểm du lịch",planner:"Lập kế hoạch chuyến đi",budget:"Tính ngân sách du lịch",wallet:"Ví du lịch",itinerary:"Lịch trình của tôi",partnerHub:"Cổng đối tác",affiliate:"Trung tâm liên kết",business:"Đăng ký doanh nghiệp",sponsored:"Danh sách tài trợ",contact:"Liên hệ",trust:"Tin cậy & quyền riêng tư",safeTrip:"An toàn chuyến đi",world:"Thế giới của tôi",buddy:"Bạn đồng hành",rescue:"Nguồn lực khẩn cấp",global:"Du lịch toàn cầu",emergency:"Trung tâm trợ giúp khẩn cấp",partners:"Đối tác du lịch"},states:{soon:"Sắp ra mắt",progress:"Đang tích hợp",external:"Dịch vụ đối tác bên ngoài",info:"Chỉ cung cấp thông tin"}}
  };
  const icon={explore:"🧭",flights:"✈️",trips:"🧳",safety:"🛡️",account:"👤",more:"☰"};
  const actionIds={trips:"myTripsButton",account:"fsg-account-button",partnerHub:"fsg-partner-button",partners:"fsg-partner-button",affiliate:"fsg-affiliate-center-button",safeTrip:"fsg-safe-trip-button",world:"myWorldButton",wallet:"fsg-account-button",buddy:"fsg-buddy-button",search:"fgGlobalSearchButton"};
  const groups=[
    ["explore", [["destinations","link","#fsg-destination-discovery"],["guides","link","/travel-guide/"],["things","link","/tours-tickets/"],["global","link","#fsg-destination-dashboard"],["search","event"],["buddy","action","buddy"]]],
    ["flights", [["flightSearch","link","#flights"],["tracker","link-status","#live-flight-tracker","external"],["flexible","disabled","progress"],["alerts","disabled","progress"]]],
    ["stay", [["hotels","link","#hotels"],["accommodation","link","#hotels"]]],
    ["transport", [["cars","link","#cars"],["uber","disabled","soon"],["transfers","link","#transfers"]]],
    ["experiences", [["tours","link","#tours"],["tickets","link","/tours-tickets/"]]],
    ["money", [["currency","link","#fsg-destination-currency"],["atm","link","/money-payments/"],["transferMoney","link","/money-payments/"],["crypto","link","/crypto-travel/"]]],
    ["safety", [["emergency","link","#fsg-emergency-help"],["rescue","link","#fsg-emergency-help"],["safeTrip","action","safeTrip"],["immigration","link","#fsg-foreigner-law-center"],["insurance","link","#insurance"],["trust","link","/trust-safety/"]]],
    ["trip", [["planner","action","trips"],["world","action","world"],["budget","link","/travel-tools/"],["wallet","action","wallet"],["itinerary","action","trips"]]],
    ["partners", [["partnerHub","action","partnerHub"],["affiliate","action","affiliate"],["business","disabled","soon"],["sponsored","disabled","soon"],["contact","link","/contact/"]]]
  ];
  function currentLang(){const el=document.getElementById("language");return el&&copy[el.value]?el.value:"en";}
  function label(key){return copy[currentLang()].items[key]||key;}
  function makeItem(def){
    const [key,type,target,status]=def, t=copy[currentLang()];
    if(type==="disabled"){const span=document.createElement("div");span.className="fsg-nav-menu-item is-disabled";span.dataset.navKey=key;span.setAttribute("aria-disabled","true");span.innerHTML='<span class="fsg-nav-menu-item__label"></span><small></small>';span.querySelector(".fsg-nav-menu-item__label").textContent=label(key);span.querySelector("small").textContent=t.states[target]||t.states.soon;return span;}
    if(type==="link-status"){const a=document.createElement("a");a.className="fsg-nav-menu-item";a.dataset.navKey=key;a.href=target;a.innerHTML='<span class="fsg-nav-menu-item__label"></span><small></small>';a.querySelector(".fsg-nav-menu-item__label").textContent=label(key);a.querySelector("small").textContent=t.states[status]||t.states.external;return a;}
    if(type==="event"){const b=document.createElement("button");b.type="button";b.className="fsg-nav-menu-item";b.dataset.navKey=key;b.dataset.navEvent=key;b.textContent=label(key);return b;}
    if(type==="action"){const b=document.createElement("button");b.type="button";b.className="fsg-nav-menu-item";b.dataset.navKey=key;b.dataset.navAction=target;b.textContent=label(key);return b;}
    const a=document.createElement("a");a.className="fsg-nav-menu-item";a.dataset.navKey=key;a.href=target;a.textContent=label(key);return a;
  }
  function makeMore(mobile){
    const wrap=document.createElement("div");wrap.className="fsg-traveler-nav__more"+(mobile?" fsg-traveler-nav__mobile-more":"");
    const trigger=document.createElement("button");trigger.type="button";trigger.id=mobile?"fsg-traveler-nav-more-trigger-mobile":"fsg-traveler-nav-more-trigger-desktop";trigger.className="fsg-traveler-nav__more-trigger"+(mobile?" fsg-traveler-nav__item":"");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls",mobile?"fsg-traveler-nav-more-menu-mobile":"fsg-traveler-nav-more-menu-desktop");trigger.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">'+(mobile?icon.explore:icon.more)+'</span><span data-nav-label="'+(mobile?"explore":"more")+'"></span>';
    const menu=document.createElement("div");menu.className="fsg-traveler-nav__menu";menu.id=mobile?"fsg-traveler-nav-more-menu-mobile":"fsg-traveler-nav-more-menu-desktop";menu.setAttribute("role","group");menu.setAttribute("aria-label",copy[currentLang()].menu);
    groups.forEach(([group,items])=>{const section=document.createElement("section");section.className="fsg-nav-menu-group";const heading=document.createElement("h3");heading.textContent=copy[currentLang()].groups[group];section.appendChild(heading);items.forEach(item=>section.appendChild(makeItem(item)));menu.appendChild(section);});
    trigger.addEventListener("click",()=>{const open=wrap.classList.toggle("is-open");trigger.setAttribute("aria-expanded",String(open));document.body.classList.toggle("fsg-more-menu-open",!!document.querySelector(".fsg-traveler-nav__more.is-open"));});
    wrap.append(trigger,menu);return wrap;
  }
  function closeMenus(root){root.querySelectorAll(".fsg-traveler-nav__more.is-open").forEach(w=>{w.classList.remove("is-open");w.querySelector(".fsg-traveler-nav__more-trigger").setAttribute("aria-expanded","false");});document.body.classList.remove("fsg-more-menu-open");}
  function build(){
    const headerNav=document.querySelector("header nav");if(!headerNav||document.getElementById("fsg-traveler-nav"))return;
    const shell=document.createElement("div");shell.id="fsg-traveler-nav";shell.className="fsg-traveler-nav";
    const bar=document.createElement("div");bar.className="fsg-traveler-nav__bar";bar.setAttribute("aria-label","Traveler navigation");
    const explore=document.createElement("a");explore.className="fsg-traveler-nav__item fsg-traveler-nav__item--active";explore.href="#fsg-destination-discovery";explore.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">🧭</span><span data-nav-label="explore"></span>';
    const flights=document.createElement("a");flights.className="fsg-traveler-nav__item";flights.href="#flights";flights.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">✈️</span><span data-nav-label="flights"></span>';
    const trips=document.createElement("button");trips.type="button";trips.className="fsg-traveler-nav__item";trips.dataset.navAction="trips";trips.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">🧳</span><span data-nav-label="trips"></span>';
    bar.append(explore,flights,trips,makeMore(false));
    const dock=document.createElement("div");dock.className="fsg-traveler-nav__mobile-dock";dock.setAttribute("role","navigation");dock.setAttribute("aria-label","Primary mobile navigation");
    const safety=document.createElement("a");safety.className="fsg-traveler-nav__item";safety.href="/travel-safety/?lang="+encodeURIComponent(currentLang());safety.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">🛡️</span><span data-nav-label="safety"></span>';
    const account=document.createElement("button");account.type="button";account.className="fsg-traveler-nav__item";account.dataset.navAction="account";account.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">👤</span><span data-nav-label="account"></span>';
    dock.append(makeMore(true),flights.cloneNode(true),trips.cloneNode(true),safety,account);
    shell.append(bar,dock);headerNav.insertAdjacentElement("afterend",shell);
    shell.addEventListener("click",event=>{
      const eventTarget=event.target.closest("[data-nav-event]");if(eventTarget){document.dispatchEvent(new CustomEvent("fsg:open-global-search"));closeMenus(shell);return;}
      const target=event.target.closest("[data-nav-action]");if(!target)return;
      const legacy=document.getElementById(actionIds[target.dataset.navAction]);if(legacy){legacy.click();closeMenus(shell);}
    });
    shell.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener("click",()=>closeMenus(shell)));
    document.addEventListener("click",event=>{if(!shell.contains(event.target))closeMenus(shell);});
    document.addEventListener("keydown",event=>{if(event.key==="Escape"){const open=shell.querySelector(".fsg-traveler-nav__more.is-open");if(open){closeMenus(shell);open.querySelector(".fsg-traveler-nav__more-trigger")?.focus();}}});
    translate();
  }
  function translate(){
    const t=copy[currentLang()];
    document.querySelectorAll("[data-nav-label]").forEach(el=>{const key=el.dataset.navLabel;if(t[key])el.textContent=t[key];});
    document.querySelectorAll(".fsg-nav-menu-group").forEach((el,i)=>{const group=groups[i]?.[0];const heading=el.querySelector("h3");if(group&&heading)heading.textContent=t.groups[group];});
    document.querySelectorAll(".fsg-traveler-nav__more-trigger").forEach(el=>{el.setAttribute("aria-label",t.menu);el.setAttribute("aria-expanded",String(el.closest(".is-open")!==null));});
    document.querySelectorAll(".fsg-traveler-nav__more .fsg-nav-menu-item").forEach(el=>{const key=el.dataset.navKey;if(key&&t.items[key])el.querySelector(".fsg-nav-menu-item__label")?(el.querySelector(".fsg-nav-menu-item__label").textContent=t.items[key]):(el.textContent=t.items[key]);});
  }
  const originalMakeItem=makeItem;
  function hideLegacy(){Object.values(actionIds).concat(["fsg-admin-button"]).forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add("fsg-legacy-nav-action");el.setAttribute("aria-hidden","true");}});}
  function start(){build();hideLegacy();const header=document.querySelector("header nav");if(header)new MutationObserver(hideLegacy).observe(header,{childList:true,subtree:true});document.getElementById("language")?.addEventListener("change",()=>{document.querySelectorAll(".fsg-traveler-nav__more").forEach(w=>{const mobile=w.classList.contains("fsg-traveler-nav__mobile-more");const replacement=makeMore(mobile);w.replaceWith(replacement);});translate();});document.addEventListener("fsg:language-changed",translate);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();