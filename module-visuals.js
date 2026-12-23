/* FLYSMARTGLOBAL module imagery — meaningful, responsive visual headers for core traveler tools. */
(function(){
  "use strict";
  const items=[
    {target:".fsg-trips-box",after:null,cls:"trips",src:"https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1400&q=82",alt:{en:"Travel map and journey planning",es:"Mapa de viaje y planificación de rutas",vi:"Bản đồ du lịch và lập kế hoạch hành trình"}},
    {target:"#fsg-ai-panel",after:"#fsg-ai-head",cls:"ai",src:"https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=82",alt:{en:"Artificial intelligence technology",es:"Tecnología de inteligencia artificial",vi:"Công nghệ trí tuệ nhân tạo"}},
    {target:".fg-search-box",after:".fg-search-header",cls:"search",src:"https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1400&q=82",alt:{en:"Explore destinations around the world",es:"Explora destinos de todo el mundo",vi:"Khám phá các điểm đến trên khắp thế giới"}},
    {target:"#fsg-buddy-content",after:"#fsg-buddy-close",cls:"buddy",src:"https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=82",alt:{en:"Friends sharing a travel experience",es:"Amigos compartiendo una experiencia de viaje",vi:"Bạn bè cùng chia sẻ trải nghiệm du lịch"}},
    {target:"#fsg-rescue-content",after:"#fsg-rescue-close",cls:"rescue",src:"https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=82",alt:{en:"City travel safety and support",es:"Seguridad y asistencia durante el viaje",vi:"An toàn và hỗ trợ khi du lịch thành phố"}},
    {target:"#fsg-country-content",after:"#fsg-country-close",cls:"country",src:"https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=82",alt:{en:"World map for global travel planning",es:"Mapa mundial para planificar viajes",vi:"Bản đồ thế giới để lập kế hoạch du lịch"}},
    {target:"#fsg-partner-content",after:"#fsg-partner-close",cls:"partner",src:"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=82",alt:{en:"Travel business partners working together",es:"Socios de viajes colaborando",vi:"Các đối tác du lịch cùng hợp tác"}},
    {target:"#fsg-admin-content",after:"#fsg-admin-close",cls:"admin",src:"https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=82",alt:{en:"Analytics dashboard on a screen",es:"Panel de análisis en una pantalla",vi:"Bảng điều khiển phân tích trên màn hình"}},
    {target:"#fsg-trust-content",after:"#fsg-trust-close",cls:"trust",src:"https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=1200&q=82",alt:{en:"Digital privacy and security",es:"Privacidad y seguridad digital",vi:"Quyền riêng tư và bảo mật kỹ thuật số"}},
    {target:".fsg-account-box",after:".fsg-account-box > div",cls:"wallet",src:"https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=82",alt:{en:"Travel budgeting and personal finance planning",es:"Planificación del presupuesto y finanzas de viaje",vi:"Lập ngân sách và kế hoạch tài chính du lịch"}},
    {target:"#fsg-foreigner-law-center",after:"#fsg-law-title",cls:"law",src:"https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=82",alt:{en:"Official documents and legal information",es:"Documentos oficiales e información legal",vi:"Tài liệu chính thức và thông tin pháp lý"}},
    {target:"#fsg-emergency-help",after:".fsg-emergency-heading",cls:"emergency",src:"https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=82",alt:{en:"Emergency support in a city destination",es:"Asistencia de emergencia en una ciudad",vi:"Hỗ trợ khẩn cấp tại điểm đến thành phố"}},
    {target:"#fsg-destination-v2",after:"#fsg-d-title",cls:"destination",src:"https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=82",alt:{en:"Mountain lake destination travel",es:"Destino de viaje junto a un lago de montaña",vi:"Điểm đến du lịch bên hồ trên núi"}}
    ,{target:"#fsg-my-world",after:".fsg-world-box",cls:"world",src:"https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1200&q=82",alt:{en:"Travel collection and world destinations",es:"Colección de viajes y destinos del mundo",vi:"Bộ sưu tập du lịch và các điểm đến thế giới"}}
    ,{target:"#fsg-readiness-panel",after:null,cls:"readiness",src:"https://images.unsplash.com/photo-1494783367193-149034c05e8f?auto=format&fit=crop&w=1200&q=82",alt:{en:"Preparing for a journey with travel essentials",es:"Preparativos y artículos esenciales para viajar",vi:"Chuẩn bị hành lý và vật dụng cần thiết cho chuyến đi"}}
    ,{target:"#fsg-destination-dashboard",after:null,cls:"weather",src:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=82",alt:{en:"Weather and landscapes at a travel destination",es:"Clima y paisajes de un destino de viaje",vi:"Thời tiết và phong cảnh tại điểm đến du lịch"}}
  ];
  function language(){const el=document.getElementById("language");return el&&["en","es","vi"].includes(el.value)?el.value:"en";}
  function add(item){
    const target=document.querySelector(item.target);
    if(!target||target.querySelector(":scope > .fsg-module-visual"))return;
    const figure=document.createElement("figure");
    figure.className="fsg-module-visual fsg-module-visual--"+item.cls;
    const img=document.createElement("img");
    img.src=item.src;img.alt=item.alt[language()];img.loading="lazy";img.decoding="async";
    img.onerror=function(){figure.classList.add("is-unavailable");img.remove();};
    figure.appendChild(img);
    const anchor=item.after?target.querySelector(item.after):null;
    if(anchor&&anchor.parentNode===target)anchor.insertAdjacentElement("afterend",figure);
    else target.insertBefore(figure,target.firstChild);
    item.node=img;
  }
  function translate(){items.forEach(item=>{if(item.node)item.node.alt=item.alt[language()];});}
  function start(){
    // Some traveler panels are created only after a user opens a tool.
    // Re-scan when the interface adds those panels so their imagery is not missed.
    const scan=()=>items.forEach(add);
    scan();
    const observer=new MutationObserver(()=>scan());
    observer.observe(document.body,{childList:true,subtree:true});
    const lang=document.getElementById("language");
    if(lang)lang.addEventListener("change",translate);
    document.addEventListener("fsg:language-changed",translate);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();