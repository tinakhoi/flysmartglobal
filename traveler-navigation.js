/* FLYSMARTGLOBAL refined traveler navigation — EN / ES / VI */
(function(){
  "use strict";
  if(window.__FSG_TRAVELER_NAV__) return;
  window.__FSG_TRAVELER_NAV__=true;
  const copy={
    en:{explore:"Explore",flights:"Flights",trips:"My Trip",world:"My World",safety:"Safety",account:"Account",buddy:"Travel Buddy",rescue:"Emergency Resources",more:"More",wallet:"Travel Wallet",global:"Global Travel",emergency:"Emergency Help Center",partners:"Partner Hub",affiliate:"Affiliate Center",trust:"Trust & Privacy",search:"Global Search",safeTrip:"Safe Trip",destinations:"Destinations",admin:"Admin Dashboard",guide:"Traveler Guide",money:"Money & Payments",crypto:"Crypto Travel",contact:"Contact Us",menu:"More travel tools"},
    es:{explore:"Explorar",flights:"Vuelos",trips:"Mi viaje",world:"Mi mundo",safety:"Seguridad",account:"Cuenta",buddy:"Compañero de viaje",rescue:"Recursos de emergencia",more:"Más",wallet:"Cartera de viaje",global:"Viajes globales",emergency:"Centro de ayuda de emergencia",partners:"Centro de socios",affiliate:"Centro de afiliados",trust:"Confianza y privacidad",search:"Búsqueda global",safeTrip:"Viaje seguro",destinations:"Destinos",admin:"Panel de administración",guide:"Guía del viajero",money:"Dinero y pagos",crypto:"Viajes cripto",contact:"Contáctanos",menu:"Más herramientas de viaje"},
    vi:{explore:"Khám phá",flights:"Chuyến bay",trips:"Chuyến đi",world:"Thế giới của tôi",safety:"An toàn",account:"Tài khoản",buddy:"Bạn đồng hành",rescue:"Nguồn lực khẩn cấp",more:"Thêm",wallet:"Ví du lịch",global:"Du lịch toàn cầu",emergency:"Trung tâm trợ giúp khẩn cấp",partners:"Trung tâm đối tác",affiliate:"Trung tâm liên kết",trust:"Tin cậy & quyền riêng tư",search:"Tìm kiếm toàn cầu",safeTrip:"An toàn chuyến đi",destinations:"Điểm đến",admin:"Bảng điều khiển quản trị",guide:"Hướng dẫn Traveler",money:"Tiền tệ & Thanh toán",crypto:"Du lịch Crypto",contact:"Liên hệ",menu:"Thêm công cụ du lịch"}
  };
  const icon={explore:"🧭",flights:"✈️",trips:"🧳",safety:"🛡️",account:"👤",world:"🌐",buddy:"🤝",rescue:"🆘",more:"☰",wallet:"👛",global:"🌍",emergency:"🚨",partners:"🤝",affiliate:"📈",trust:"🔒",search:"🔎",safeTrip:"🛡️",destinations:"📍",admin:"⚙️",guide:"📘",money:"💱",crypto:"₿",contact:"✉️"};
  const actionIds={trips:"myTripsButton",account:"fsg-account-button",world:"myWorldButton",buddy:"fsg-buddy-button",wallet:"fsg-account-button",partners:"fsg-partner-button",affiliate:"fsg-affiliate-center-button",search:"fgGlobalSearchButton",safeTrip:"fsg-safe-trip-button",admin:"fsg-admin-button"};
  const menuOrder=["buddy","wallet","global","destinations","search","guide","money","crypto","contact","emergency","partners","affiliate","trust"];
  function lang(){const el=document.getElementById("language");return el&&copy[el.value]?el.value:"en";}
  function safetyHref(){let selected=lang();try{const saved=localStorage.getItem("fsg_language");if(!document.getElementById("language")&&copy[saved])selected=saved;}catch{}return "/travel-safety/?lang="+encodeURIComponent(selected);}
  function button(key){const b=document.createElement("button");b.type="button";b.className="fsg-traveler-nav__item";b.dataset.navAction=key;b.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">'+icon[key]+'</span><span data-nav-label="'+key+'"></span>';return b;}
  function link(key,href,extra){const a=document.createElement("a");a.className="fsg-traveler-nav__item"+(extra||"");a.href=href;a.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">'+icon[key]+'</span><span data-nav-label="'+key+'"></span>';return a;}
  function makeMore(mobile){
    const wrap=document.createElement("div");wrap.className="fsg-traveler-nav__more"+(mobile?" fsg-traveler-nav__mobile-more":"");
    const trigger=document.createElement("button");trigger.type="button";trigger.id=mobile?"fsg-traveler-nav-more-trigger-mobile":"fsg-traveler-nav-more-trigger-desktop";trigger.className="fsg-traveler-nav__more-trigger";trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls",mobile?"fsg-traveler-nav-more-menu-mobile":"fsg-traveler-nav-more-menu-desktop");trigger.setAttribute("aria-label",copy[lang()].menu);trigger.innerHTML='<span class="fsg-traveler-nav__icon" aria-hidden="true">☰</span><span data-nav-label="more"></span>';
    const menu=document.createElement("div");menu.className="fsg-traveler-nav__menu";menu.id=mobile?"fsg-traveler-nav-more-menu-mobile":"fsg-traveler-nav-more-menu-desktop";menu.setAttribute("role","group");menu.setAttribute("aria-labelledby",trigger.id);menu.setAttribute("aria-label",copy[lang()].menu);
    menuOrder.forEach((key,i)=>{if(i===6){const divider=document.createElement("div");divider.className="fsg-nav-menu-divider";menu.appendChild(divider);}const item=key==="guide"?link(key,"/travel-guide/"):key==="money"?link(key,"/money-payments/"):key==="crypto"?link(key,"/crypto-travel/"):key==="contact"?link(key,"/contact/"):key==="emergency"?link(key,"#fsg-emergency-help"):key==="global"?link(key,"#fsg-destination-dashboard"):key==="destinations"?link(key,"#fsg-destination-discovery"):key==="trust"?link(key,lang()==="es"?"/es/trust-safety/":lang()==="vi"?"/vi/trust-safety/":"/trust-safety/"):button(key);menu.appendChild(item);});
    trigger.addEventListener("click",()=>{const open=wrap.classList.toggle("is-open");trigger.setAttribute("aria-expanded",String(open));document.body.classList.toggle("fsg-more-menu-open",!!document.querySelector(".fsg-traveler-nav__more.is-open"));});
    wrap.append(trigger,menu);return wrap;
  }
  function build(){
    const headerNav=document.querySelector("header nav");if(!headerNav||document.getElementById("fsg-traveler-nav"))return;
    const shell=document.createElement("div");shell.id="fsg-traveler-nav";shell.className="fsg-traveler-nav";
    const bar=document.createElement("div");bar.className="fsg-traveler-nav__bar";bar.setAttribute("aria-label","Traveler navigation");
    bar.append(link("explore","#fsg-destination-discovery"," fsg-traveler-nav__item--active"),button("trips"),button("world"),link("destinations","#fsg-destination-discovery"),button("buddy"),link("rescue","#fsg-emergency-help"),button("safeTrip"),button("wallet"),makeMore(false));
    const dock=document.createElement("div");dock.className="fsg-traveler-nav__mobile-dock";dock.setAttribute("role","navigation");dock.setAttribute("aria-label","Primary mobile navigation");
    dock.append(link("explore","#fsg-destination-discovery"," fsg-traveler-nav__item--active"),link("flights","#flights"),button("trips"),link("safety",safetyHref()),button("account"));
    const safetyLink=dock.querySelector('a[href^="/travel-safety/"]');
    const syncSafetyHref=()=>{if(safetyLink)safetyLink.href=safetyHref();};
    window.addEventListener("fsg:language-changed",syncSafetyHref);
    document.getElementById("language")?.addEventListener("change",syncSafetyHref);
    shell.append(bar,dock);headerNav.insertAdjacentElement("afterend",shell);
    shell.addEventListener("click",event=>{
      const target=event.target.closest("[data-nav-action]");if(!target)return;
      const key=target.dataset.navAction,id=actionIds[key],legacy=id&&document.getElementById(id);
      if(key==="search"){document.dispatchEvent(new CustomEvent("fsg:open-global-search"));closeMenus(shell);return;}
      if(legacy){legacy.click();closeMenus(shell);}
    });
    shell.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener("click",()=>closeMenus(shell)));
    document.addEventListener("click",event=>{if(!shell.contains(event.target))closeMenus(shell);});
    document.addEventListener("keydown",event=>{if(event.key==="Escape"){const open=shell.querySelector(".fsg-traveler-nav__more.is-open");if(open){closeMenus(shell);open.querySelector(".fsg-traveler-nav__more-trigger")?.focus();}}});
    translate();
  }
  function closeMenus(root){root.querySelectorAll(".fsg-traveler-nav__more.is-open").forEach(w=>{w.classList.remove("is-open");w.querySelector(".fsg-traveler-nav__more-trigger").setAttribute("aria-expanded","false");});document.body.classList.remove("fsg-more-menu-open");}
  function translate(){const t=copy[lang()];document.querySelectorAll(".fsg-traveler-nav__more-trigger").forEach(el=>el.setAttribute("aria-label",t.menu));document.querySelectorAll("[data-nav-label]").forEach(el=>{const key=el.dataset.navLabel;if(t[key])el.textContent=t[key];});document.querySelectorAll("[data-nav-action]").forEach(el=>{const key=el.dataset.navAction;el.setAttribute("aria-label",t[key]||key);});}
  function hideLegacy(){Object.values(actionIds).concat(["fsg-admin-button"]).forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add("fsg-legacy-nav-action");el.setAttribute("aria-hidden","true");}});}
  function start(){build();hideLegacy();const observer=new MutationObserver(()=>hideLegacy());observer.observe(document.querySelector("header nav")||document.body,{childList:true,subtree:true});const language=document.getElementById("language");if(language)language.addEventListener("change",translate);document.addEventListener("fsg:language-changed",translate);}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();