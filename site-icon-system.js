/* FLYSMARTGLOBAL site-wide icon system.
   Consistent, recognizable visual anchors; visible text labels remain in place. */
(function(){
  "use strict";
  if(window.__FSG_SITE_ICONS__) return;
  window.__FSG_SITE_ICONS__=true;

  const rules=[
    [/flight|vuelos|chuyến bay|aircraft|avión/i,"✈️"],
    [/destination|destino|điểm đến|discover the world|explore this destination/i,"📍"],
    [/weather|clima|thời tiết|forecast|pronóstico/i,"🌤️"],
    [/local time|hora local|giờ địa phương|time zone/i,"🕒"],
    [/currency|moneda|tiền tệ|exchange rate|tipo de cambio|tỷ giá|convert/i,"💱"],
    [/nearby|cercan|gần đây|nearby searches|useful nearby/i,"🧭"],
    [/location|ubicación|ubicacion|vị trí|ubic diem/i,"📍"],
    [/airport|aeropuerto|sân bay/i,"🛫"],
    [/hotel|accommodation|stay|alojamiento|khách sạn|lưu trú/i,"🏨"],
    [/restaurant|restaurante|nhà hàng|food|comida/i,"🍽️"],
    [/atm|bank|banco|ngân hàng/i,"🏧"],
    [/hospital|clinic|hospitales|bệnh viện|medical/i,"🏥"],
    [/transport|transfer|taxi|uber|ride|transporte|xe công nghệ|đưa đón/i,"🚕"],
    [/attraction|tour|activity|experience|actividad|experiencia|tham quan|trải nghiệm/i,"🎟️"],
    [/car rental|rental car|alquiler de coches|thuê xe/i,"🚗"],
    [/insurance|seguro|bảo hiểm/i,"🛡️"],
    [/esim|sim|mobile data|datos móviles|dữ liệu di động/i,"📶"],
    [/trust|security|privacy|confianza|seguridad|privacidad|tin cậy|bảo mật|quyền riêng tư/i,"🔐"],
    [/wallet|monedero|ví du lịch|budget|presupuesto|ngân sách/i,"👛"],
    [/community|comunidad|cộng đồng|buddy|compañero|bạn đồng hành/i,"👥"],
    [/emergency|rescue|alert|emergencia|rescate|cứu hộ|khẩn cấp|cảnh báo/i,"🚨"],
    [/partner|affiliate|socio|đối tác|hoa hồng/i,"🤝"],
    [/admin|dashboard|panel|bảng quản trị/i,"📊"],
    [/trip|viaje|chuyến đi|itinerary|itinerario|lịch trình/i,"🧳"],
    [/price|precio|giá|cost|costo|chi phí/i,"💰"],
    [/search|buscar|tìm kiếm/i,"🔎"],
    [/map|mapa|bản đồ/i,"🗺️"],
    [/account|register|login|profile|cuenta|registro|iniciar|tài khoản|đăng ký|đăng nhập|hồ sơ/i,"👤"],
    [/share|compartir|chia sẻ/i,"↗️"],
    [/save|guardar|lưu/i,"💾"],
    [/voice|voz|giọng nói|speak|hablar/i,"🎙️"],
    [/checklist|lista|danh sách kiểm tra/i,"☑️"],
    [/guide|guía|hướng dẫn|tools|herramientas|công cụ/i,"📘"],
    [/favorite|favorito|yêu thích|wishlist|lista de deseos|mong muốn/i,"❤️"],
    [/country|país|quốc gia/i,"🌎"],
    [/refresh|actualizar|làm mới/i,"🔄"],
    [/contact|contacto|liên hệ/i,"☎️"],
    [/payment|pago|thanh toán/i,"💳"],
    [/refund|cancel|reembolso|cancelación|hoàn tiền|hủy/i,"↩️"],
    [/smart|ai|assistant|asistente|trợ lý/i,"✨"]
  ];

  function iconFor(el){
    const id=(el.id||"").toLowerCase();
    const section=(el.closest("section")?.id||"").toLowerCase();
    const text=(el.textContent||"").replace(/\s+/g," ").trim();
    const haystack=id+" "+text;
    for(const [re,icon] of rules) if(re.test(haystack)) return icon;
    return "✦";
  }
  function alreadyHasEmoji(text){
    return /^[\s\p{Extended_Pictographic}\uFE0F\u200D]+/u.test(text||"");
  }
  function decorate(el,kind){
    if(!el || el.querySelector(":scope > .fsg-semantic-icon")) return;
    const text=(el.textContent||"").trim();
    if(!text || alreadyHasEmoji(text) || /^[×✕✖︎]+$/.test(text)) return;
    const icon=document.createElement("span");
    icon.className="fsg-semantic-icon fsg-semantic-icon--"+kind;
    icon.setAttribute("aria-hidden","true");
    icon.textContent=iconFor(el);
    el.insertBefore(icon,el.firstChild);
  }
  function apply(root){
    const scope=root&&root.querySelectorAll?root:document;
    scope.querySelectorAll("main h2,main h3,header h2,header h3,#fsg-my-trips h2,#fsg-my-world h2,#fsg-my-world h3,#fsg-destination-v2 h2,#fsg-destination-v2 h3,#fsg-rescue-panel h2,#fsg-rescue-panel h3,#fsg-wallet-panel h2,#fsg-wallet-panel h3,#fsg-account-panel h2,#fsg-account-panel h3,#fsg-affiliate-center h2,#fsg-affiliate-center h3,#fsg-admin-panel h2,#fsg-admin-panel h3").forEach(el=>{
      const section=el.closest("section")?.id;
      if(el.matches("h2") && ["flights","hotels","cars","transfers","insurance","tours","esim"].includes(section)) return;
      if(el.matches("#fsg-dd-title,#fsg-fx-title")) return;
      decorate(el,"heading");
    });
    scope.querySelectorAll("#fsg-destination-v2 .fsg-v2-card strong,#fsg-destination-v2 .fsg-v2-link,.fsg-world-card h3,.fsg-ac-card h4,.fsg-partner-card h3,.fsg-v2-card strong,form label").forEach(el=>decorate(el,"item"));
    scope.querySelectorAll("main button,header button,#fsg-destination-v2 button,#fsg-rescue-panel button,#fsg-wallet-panel button,#fsg-account-panel button,#fsg-affiliate-center button,#fsg-my-trips button,#fsg-my-world button").forEach(el=>{
      if(el.id.includes("close") || el.textContent.trim()==="✕" || el.textContent.trim()==="×") return;
      decorate(el,"action");
    });
  }
  function start(){
    apply(document);
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==="childList"){
          record.addedNodes.forEach(node=>{if(node.nodeType===1)apply(node);});
          if(record.target.nodeType===1)apply(record.target);
        }else if(record.target.nodeType===1)apply(record.target);
      }
    });
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    document.getElementById("language")?.addEventListener("change",()=>apply(document));
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();