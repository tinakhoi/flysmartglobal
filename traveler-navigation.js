/* FLYSMARTGLOBAL refined traveler navigation — EN / ES / VI */
(function(){
  "use strict";
  if(window.__FSG_TRAVELER_NAV__) return;
  window.__FSG_TRAVELER_NAV__=true;
  const copy={
    en:{explore:"Explore",trips:"My Trips",world:"My World",buddy:"Travel Buddy",rescue:"Travel Rescue",more:"More",wallet:"Travel Wallet",global:"Global Travel",emergency:"Emergency Help Center",partners:"Partner Hub",affiliate:"Affiliate Center",trust:"Trust & Privacy",search:"Global Search",safeTrip:"Safe Trip",destinations:"Destinations",admin:"Admin Dashboard",guide:"Traveler Guide",aiTranslator:"AI Translator & Language Assistant",money:"Money & Payments",crypto:"Crypto Travel",menu:"More travel tools",exploreGroup:"Explore",flightsGroup:"Flights",flightSearch:"Flight Search",flightTracker:"Flight Tracker",stayGroup:"Stay",hotels:"Hotels & Accommodation",transportGroup:"Transport",cars:"Car Rental",transfers:"Uber & Transfers",experiencesGroup:"Experiences",tours:"Tours & Activities",tickets:"Attraction Tickets",moneyGroup:"Money & Payments",currency:"Currency Converter",safetyGroup:"Travel Safety",safety:"Travel Safety Center",immigration:"Immigration & Driving Guides",visa:"Visa & Immigration Intelligence",emergency:"Emergency Assistance",insurance:"Travel Insurance",tripGroup:"My Trip",tripPlanner:"Trip Planner & Budget",partnersGroup:"Partners"},
    es:{explore:"Explorar",trips:"Mis viajes",world:"Mi mundo",buddy:"Compañero de viaje",rescue:"Rescate de viaje",more:"Más",wallet:"Cartera de viaje",global:"Viajes globales",emergency:"Centro de ayuda de emergencia",partners:"Centro de socios",affiliate:"Centro de afiliados",trust:"Confianza y privacidad",search:"Búsqueda global",safeTrip:"Viaje seguro",destinations:"Destinos",admin:"Panel de administración",guide:"Guía del viajero",aiTranslator:"Traductor IA y asistente de idiomas",money:"Dinero y pagos",crypto:"Viajes cripto",menu:"Más herramientas de viaje",exploreGroup:"Explorar",flightsGroup:"Vuelos",flightSearch:"Buscar vuelos",flightTracker:"Seguimiento de vuelos",stayGroup:"Alojamiento",hotels:"Hoteles y alojamiento",transportGroup:"Transporte",cars:"Alquiler de coches",transfers:"Uber y traslados",experiencesGroup:"Experiencias",tours:"Tours y actividades",tickets:"Entradas a atracciones",moneyGroup:"Dinero y pagos",currency:"Conversor de divisas",safetyGroup:"Seguridad en viaje",safety:"Centro de seguridad",immigration:"Inmigración y guías de conducción",visa:"Inteligencia global de visas e inmigración",emergency:"Asistencia de emergencia",insurance:"Seguro de viaje",tripGroup:"Mi viaje",tripPlanner:"Planificador y presupuesto",partnersGroup:"Socios"},
    vi:{explore:"Khám phá",trips:"Chuyến đi của tôi",world:"Thế giới của tôi",buddy:"Bạn đồng hành",rescue:"Cứu hộ du lịch",more:"Thêm",wallet:"Ví du lịch",global:"Du lịch toàn cầu",emergency:"Trung tâm trợ giúp khẩn cấp",partners:"Trung tâm đối tác",affiliate:"Trung tâm liên kết",trust:"Tin cậy & quyền riêng tư",search:"Tìm kiếm toàn cầu",safeTrip:"An toàn chuyến đi",destinations:"Điểm đến",admin:"Bảng điều khiển quản trị",guide:"Hướng dẫn du lịch",aiTranslator:"Trình dịch AI & Trợ lý ngôn ngữ",money:"Tiền tệ & Thanh toán",crypto:"Du lịch Crypto",menu:"Thêm công cụ du lịch",exploreGroup:"Khám phá",flightsGroup:"Chuyến bay",flightSearch:"Tìm chuyến bay",flightTracker:"Theo dõi chuyến bay",stayGroup:"Lưu trú",hotels:"Khách sạn & Lưu trú",transportGroup:"Di chuyển",cars:"Thuê xe",transfers:"Uber & Đưa đón",experiencesGroup:"Trải nghiệm",tours:"Tour & Hoạt động",tickets:"Vé tham quan",moneyGroup:"Tiền tệ & Thanh toán",currency:"Công cụ quy đổi tiền tệ",safetyGroup:"An toàn du lịch",safety:"Trung tâm An toàn Du lịch",immigration:"Nhập cảnh & Hướng dẫn lái xe",visa:"Thông tin visa & di trú toàn cầu",emergency:"Hỗ trợ khẩn cấp",insurance:"Bảo hiểm du lịch",tripGroup:"Chuyến đi của tôi",tripPlanner:"Lập kế hoạch & Ngân sách",partnersGroup:"Đối tác"}
  };
  const icon={explore:"⌕",trips:"✈",world:"◎",buddy:"♧",rescue:"✚",more:"☰",wallet:"▣",global:"🌐",emergency:"🚨",partners:"🤝",affiliate:"📊",trust:"🔐",search:"⌕",safeTrip:"🛡",destinations:"🧭",admin:"⚙️",guide:"❔",aiTranslator:"🌐",money:"💱",crypto:"₿",flightSearch:"✈",flightTracker:"⌖",hotels:"▤",cars:"🚗",transfers:"🚕",tours:"🎟",tickets:"🎫",currency:"💱",safety:"🛡",immigration:"🛂",visa:"🌐",insurance:"✚",tripPlanner:"🗺"};
  const actionIds={trips:"myTripsButton",world:"myWorldButton",buddy:"fsg-buddy-button",wallet:"fsg-account-button",partners:"fsg-partner-button",affiliate:"fsg-affiliate-center-button",search:"fgGlobalSearchButton",safeTrip:"fsg-safe-trip-button",trust:"fsg-trust-button",admin:"fsg-admin-button"};
  const menuOrder=["group:exploreGroup","global","destinations","search","buddy","guide","aiTranslator","group:flightsGroup","flightSearch","flightTracker","group:stayGroup","hotels","group:transportGroup","cars","transfers","group:experiencesGroup","tours","tickets","group:moneyGroup","currency","money","crypto","group:safetyGroup","safety","immigration","visa","emergency","insurance","trust","safeTrip","group:tripGroup","trips","tripPlanner","wallet","group:partnersGroup","partners","affiliate","admin"];
  function lang(){const el=document.getElementById("language");return el&&copy[el.value]?el.value:"en";}
  function button(key){const b=document.createElement("button");b.type="button";b.className="fsg-traveler-nav__item";b.dataset.navAction=key;b.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">'+icon[key]+'</span><span data-nav-label="'+key+'"></span>';return b;}
  function link(key,href,extra){const a=document.createElement("a");a.className="fsg-traveler-nav__item"+(extra||"");a.href=href;a.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">'+icon[key]+'</span><span data-nav-label="'+key+'"></span>';return a;}
  function makeMore(mobile){
    const wrap=document.createElement("div");wrap.className="fsg-traveler-nav__more"+(mobile?" fsg-traveler-nav__mobile-more":"");
    const trigger=document.createElement("button");trigger.type="button";trigger.className="fsg-traveler-nav__more-trigger";trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-haspopup","true");trigger.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">☰</span><span data-nav-label="more"></span>';
    const menu=document.createElement("div");menu.className="fsg-traveler-nav__menu";menu.setAttribute("aria-label","More travel tools");
    const linkTargets={global:"/travel-tools/",destinations:"#fsg-destination-discovery",flightSearch:"#flights",flightTracker:"#live-flight-tracker",hotels:"#hotels",cars:"#cars",transfers:"#transfers",tours:"#tours",tickets:"/tours-tickets/",currency:"#fsg-destination-currency",money:"/money-payments/",crypto:"/crypto-travel/",safety:"/travel-safety/",immigration:"#fsg-foreigner-law-center",visa:"/visa-immigration/",emergency:"#fsg-emergency-help",insurance:"#insurance",trust:"/trust-safety/",guide:"/travel-guide/",aiTranslator:"/ai-translator/",tripPlanner:"#fsg-tp-planner"};
    menuOrder.forEach((key)=>{if(key.startsWith("group:")){const heading=document.createElement("div");heading.className="fsg-traveler-nav__group-label";heading.dataset.navLabel=key.slice(6);menu.appendChild(heading);return;}const item=linkTargets[key]?link(key,linkTargets[key]):button(key);menu.appendChild(item);});
    trigger.addEventListener("click",()=>{const open=wrap.classList.toggle("is-open");trigger.setAttribute("aria-expanded",String(open));});
    wrap.append(trigger,menu);return wrap;
  }
  function build(){
    const headerNav=document.querySelector("header nav");if(!headerNav||document.getElementById("fsg-traveler-nav"))return;
    const shell=document.createElement("div");shell.id="fsg-traveler-nav";shell.className="fsg-traveler-nav";
    const bar=document.createElement("div");bar.className="fsg-traveler-nav__bar";bar.setAttribute("aria-label","Traveler navigation");
    bar.append(link("explore","#flights"," fsg-traveler-nav__item--active"),button("trips"),button("world"),link("destinations","#fsg-destination-discovery"),button("buddy"),link("rescue","#fsg-emergency-help"),button("safeTrip"),button("wallet"),makeMore(false));
    const dock=document.createElement("div");dock.className="fsg-traveler-nav__mobile-dock";dock.setAttribute("aria-label","Mobile traveler navigation");
    dock.append(link("explore","#flights"," fsg-traveler-nav__item--active"),button("trips"),button("world"),link("rescue","#fsg-emergency-help"),button("safeTrip"),makeMore(true));
    shell.append(bar,dock);headerNav.insertAdjacentElement("afterend",shell);
    shell.addEventListener("click",event=>{
      const target=event.target.closest("[data-nav-action]");if(!target)return;
      const key=target.dataset.navAction,id=actionIds[key],legacy=id&&document.getElementById(id);
      if(key==="search"){document.dispatchEvent(new CustomEvent("fsg:open-global-search"));closeMenus(shell);return;}
      if(key==="partners"){
        const panel=document.getElementById("fsg-partner-panel");
        if(panel){panel.classList.add("open");panel.scrollIntoView?.({behavior:"smooth",block:"start"});window.location.hash=panel.id;}
        else {const locale=window.FSGI18N?.language?.()||window.FSG_ROUTE_LOCALE||document.getElementById("language")?.value||"en";window.location.assign("/"+locale+"/#fsg-partner-panel");}
        closeMenus(shell);return;
      }
      if(key==="trust"){
        const target=document.getElementById("fsg-trust-links")||document.getElementById("fsg-trust");
        if(target){target.scrollIntoView?.({behavior:"smooth",block:"start"});window.location.hash=target.id;}
        else {const locale=window.FSGI18N?.language?.()||window.FSG_ROUTE_LOCALE||document.getElementById("language")?.value||"en";window.location.assign("/"+locale+"/#fsg-trust-links");}
        closeMenus(shell);return;
      }
      if(legacy){legacy.click();closeMenus(shell);}
    });
    shell.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener("click",()=>closeMenus(shell)));
    document.addEventListener("click",event=>{if(!shell.contains(event.target))closeMenus(shell);});
    document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenus(shell);});
    translate();
  }
  function closeMenus(root){root.querySelectorAll(".fsg-traveler-nav__more.is-open").forEach(w=>{w.classList.remove("is-open");w.querySelector(".fsg-traveler-nav__more-trigger").setAttribute("aria-expanded","false");});}
  function translate(){const t=copy[lang()];document.querySelectorAll("[data-nav-label]").forEach(el=>{const key=el.dataset.navLabel;if(t[key])el.textContent=t[key];});document.querySelectorAll("[data-nav-action]").forEach(el=>{const key=el.dataset.navAction;el.setAttribute("aria-label",t[key]||key);});document.querySelectorAll(".fsg-traveler-nav__menu").forEach(menu=>menu.setAttribute("aria-label",t.menu));}
  function hideLegacy(){Object.values(actionIds).concat(["fsg-admin-button"]).forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add("fsg-legacy-nav-action");el.setAttribute("aria-hidden","true");}});}
  function start(){build();hideLegacy();const observer=new MutationObserver(()=>hideLegacy());observer.observe(document.querySelector("header nav")||document.body,{childList:true,subtree:true});const language=document.getElementById("language");if(language)language.addEventListener("change",translate);document.addEventListener("fsg:language-changed",translate);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();