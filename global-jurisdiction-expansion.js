/* FLYSMARTGLOBAL additional country guides: Canada, United Kingdom, Spain and Vietnam.
   Official-source navigation only; jurisdiction-specific requirements must be verified. */
(function(){
"use strict";
const root=document.getElementById("fsg-foreigner-law-center");
const select=document.getElementById("fsg-law-country");
const langEl=document.getElementById("language");
if(!root||!select||root.dataset.globalCountries==="1")return;
root.dataset.globalCountries="1";
const labels={
en:{ca:"Canada",uk:"United Kingdom",es:"Spain",vn:"Vietnam",title:"Country-specific official guidance",intro:"These are official starting points, not a complete national legal database. Always check the authority for your province, state, territory or region.",imm:"Immigration and residence",drive:"Driving, licences and vehicles",law:"Official laws and government notices",check:"Jurisdiction note",note:{ca:"Canada: driver licensing, vehicle registration, insurance and road rules are provincial or territorial. Confirm the time limit for a foreign licence or IDP with the province or territory where you will drive.",uk:"United Kingdom: DVLA guidance applies to Great Britain (England, Wales and Scotland). Northern Ireland has a separate Driver and Vehicle Agency (DVA). Immigration Rules apply across the UK, subject to the relevant route and provisions.",es:"Spain: DGT administers driving licences nationally. Immigration procedures depend on the authorization type and the responsible immigration or consular office. Check the consolidated legal text and effective date.",vn:"Vietnam: use the official Immigration Department e-visa portal and Ministry of Public Security services. Foreign driving permissions depend on treaty status, document type, vehicle class and current Vietnamese law."},source:"Open official government source"},
es:{ca:"Canadá",uk:"Reino Unido",es:"España",vn:"Vietnam",title:"Orientación oficial por país",intro:"Estos son puntos de partida oficiales, no una base jurídica nacional completa. Confirma siempre los requisitos con la autoridad de tu provincia, estado, territorio o región.",imm:"Migración y residencia",drive:"Conducción, licencias y vehículos",law:"Leyes y avisos oficiales",check:"Nota jurisdiccional",note:{ca:"Canadá: las licencias, el registro, los seguros y las normas viales dependen de cada provincia o territorio. Confirma el plazo de uso de una licencia extranjera o IDP con la autoridad local.",uk:"Reino Unido: las instrucciones de DVLA se aplican a Gran Bretaña (Inglaterra, Gales y Escocia). Irlanda del Norte tiene una autoridad separada, DVA. Las Immigration Rules se aplican en el Reino Unido según la categoría y sus disposiciones.",es:"España: la DGT administra las licencias de conducir a nivel nacional. Los trámites migratorios dependen del tipo de autorización y de la oficina de extranjería o consulado competente. Comprueba el texto legal consolidado y su fecha de vigencia.",vn:"Vietnam: utiliza el portal oficial de e-visa del Departamento de Inmigración y los servicios del Ministerio de Seguridad Pública. Los permisos para conducir dependen del tratado, documento, categoría del vehículo y legislación vigente."},source:"Abrir fuente oficial"},
vi:{ca:"Canada",uk:"Vương quốc Anh",es:"Tây Ban Nha",vn:"Việt Nam",title:"Hướng dẫn chính thức theo quốc gia",intro:"Đây là điểm bắt đầu từ nguồn chính phủ, chưa phải cơ sở dữ liệu pháp luật đầy đủ của toàn quốc. Luôn xác nhận với cơ quan của tỉnh bang, tiểu bang, vùng lãnh thổ hoặc khu vực áp dụng.",imm:"Di trú và cư trú",drive:"Lái xe, bằng lái và phương tiện",law:"Luật và thông báo chính thức",check:"Lưu ý phạm vi pháp lý",note:{ca:"Canada: bằng lái, đăng ký xe, bảo hiểm và luật đường bộ thuộc tỉnh bang hoặc vùng lãnh thổ. Hãy xác nhận thời hạn sử dụng bằng lái nước ngoài hoặc IDP với cơ quan địa phương.",uk:"Vương quốc Anh: hướng dẫn DVLA áp dụng tại Great Britain (England, Wales và Scotland). Northern Ireland có cơ quan riêng là DVA. Immigration Rules áp dụng theo diện và điều khoản liên quan.",es:"Tây Ban Nha: DGT quản lý bằng lái trên toàn quốc. Thủ tục di trú phụ thuộc loại giấy phép và cơ quan di trú hoặc lãnh sự có thẩm quyền. Kiểm tra văn bản hợp nhất và ngày hiệu lực.",vn:"Việt Nam: sử dụng cổng e-visa chính thức của Cục Quản lý xuất nhập cảnh và dịch vụ công Bộ Công an. Quyền lái xe của người nước ngoài phụ thuộc điều ước, loại giấy tờ, hạng xe và luật hiện hành."},source:"Mở nguồn chính phủ chính thức"}
};
const data={
ca:{imm:[["IRCC – immigration notices","https://www.canada.ca/en/immigration-refugees-citizenship/news/notices.html"],["IRCC – immigration and citizenship","https://www.canada.ca/en/immigration-refugees-citizenship.html"]],drive:[["Government of Canada – driving in Canada","https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/driving.html"],["Transport Canada – road transportation","https://tc.canada.ca/en/corporate-services/road-transportation"]],law:[["IRCC – official notices","https://www.canada.ca/en/immigration-refugees-citizenship/news/notices.html"],["Transport Canada – road safety and regulations","https://tc.canada.ca/en/road-transportation"]]},
uk:{imm:[["Home Office – Immigration Rules","https://www.gov.uk/guidance/immigration-rules"],["UK Visas and Immigration","https://www.gov.uk/government/organisations/uk-visas-and-immigration"]],drive:[["GOV.UK – driving in Great Britain on a non-GB licence","https://www.gov.uk/driving-nongb-licence"],["DVLA – driver and vehicle licensing","https://www.gov.uk/government/organisations/driver-and-vehicle-licensing-agency"]],law:[["Home Office – Immigration Rules and changes","https://www.gov.uk/guidance/immigration-rules"],["GOV.UK – DVLA services update","https://www.gov.uk/guidance/dvla-services-update"]]},
es:{imm:[["Ministry – foreigners and immigration regime","https://www.inclusion.gob.es/es/web/migraciones/regimen-general-de-extranjeria"],["BOE – Royal Decree 1155/2024","https://www.boe.es/buscar/act.php?id=BOE-A-2024-24099"]],drive:[["DGT – driving with a foreign licence","https://www.dgt.es/nuestros-servicios/permisos-de-conducir/permisos-extranjeros-y-de-fuerzas-y-cuerpos-de-seguridad/conducir-con-un-permiso-extranjero/"],["DGT – official services","https://www.dgt.es/"]],law:[["BOE – official state gazette","https://www.boe.es/"],["Ministry – consolidated foreigners regime","https://www.inclusion.gob.es/es/web/migraciones/regimen-general-de-extranjeria"]]},
vn:{imm:[["Vietnam Immigration Department – e-Visa portal","https://evisa.gov.vn/"],["Ministry of Public Security – public services","https://dichvucong.bocongan.gov.vn/"]],drive:[["Ministry of Public Security – driving licence procedures","https://dichvucong.bocongan.gov.vn/bocongan/bothutuc/tthc?matt=61616"],["Vietnam official legal documents database","https://vbpl.vn/"]],law:[["Vietnam official legal documents database","https://vbpl.vn/"],["Ministry of Public Security – public services","https://dichvucong.bocongan.gov.vn/"]]}
};
const panel=document.createElement("section");
panel.id="fsg-global-country-guides";
panel.className="fsg-law-panel";
panel.style.marginTop="18px";
panel.innerHTML='<h3 id="fsg-global-title"></h3><p id="fsg-global-intro" class="fsg-law-lead"></p><div class="fsg-law-grid" id="fsg-global-cards"></div><div class="fsg-law-note" id="fsg-global-note"></div>';
root.querySelector(".fsg-law-panel").appendChild(panel);

// Offer a country selector for the full ISO country list. Only the six curated
// countries show FLYSMARTGLOBAL's reviewed guide cards; other countries use a
// clearly labelled official-source discovery search rather than invented links.
const countryNameFormatter=typeof Intl!=="undefined"&&Intl.DisplayNames?new Intl.DisplayNames(["en"],{type:"region"}):null;
const countryCodes=("ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws xk ye yt za zm zw").split(" ");
for(const code of countryCodes){
 if(![...select.options].some(o=>o.value===code)){
  const o=document.createElement("option");o.value=code;
  o.textContent=countryNameFormatter?.of(code.toUpperCase())||code.toUpperCase();
  select.appendChild(o);
 }
}
const oldCards=root.querySelector("#fsg-law-cards");
const oldSources=root.querySelector(".fsg-law-sources");
const oldChecklist=root.querySelector("#fsg-law-checks")?.closest(".fsg-law-card");
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function discoveryContent(code,l,q){
 const name=select.selectedOptions[0]?.textContent||code.toUpperCase();
 const status=document.getElementById("fsg-law-status")?.selectedOptions[0]?.textContent||"tourist / visitor";
 const topic=document.getElementById("fsg-law-topic")?.selectedOptions[0]?.textContent||"all topics";
 const copy={
  en:{title:"Official government sources for "+name,intro:"A country guide is not yet curated in FLYSMARTGLOBAL for this destination. Use these targeted searches to locate the responsible government authority. Search results are not verified by FLYSMARTGLOBAL; open the original government website and confirm the current rule, jurisdiction and effective date before acting.",note:"Coverage status: official-source discovery only — not a verified country guide. Avoid relying on blogs, forums, agents or search snippets as legal authority.",labels:["Entry, visas and permitted stay","Foreign visitors and driving rules","Driver licence and IDP recognition","Vehicle, insurance and registration","Rights, obligations and official help"]},
  es:{title:"Fuentes oficiales del gobierno para "+name,intro:"FLYSMARTGLOBAL todavía no tiene una guía nacional revisada para este destino. Utiliza estas búsquedas para localizar a la autoridad gubernamental competente. Los resultados no están verificados por FLYSMARTGLOBAL; abre el sitio oficial y confirma la norma, jurisdicción y fecha de vigencia antes de actuar.",note:"Estado de cobertura: búsqueda de fuentes oficiales únicamente; no es una guía nacional verificada. No uses blogs, foros, agentes ni fragmentos de búsqueda como autoridad legal.",labels:["Entrada, visas y estancia autorizada","Conducción para visitantes extranjeros","Reconocimiento de licencia e IDP","Vehículo, seguro y registro","Derechos, obligaciones y ayuda oficial"]},
  vi:{title:"Nguồn chính phủ chính thức tại "+name,intro:"FLYSMARTGLOBAL chưa có cẩm nang quốc gia đã được rà soát cho điểm đến này. Dùng các tìm kiếm có mục tiêu dưới đây để tìm đúng cơ quan nhà nước phụ trách. Kết quả tìm kiếm chưa được FLYSMARTGLOBAL xác minh; hãy mở trang chính phủ gốc và kiểm tra quy định, phạm vi áp dụng và ngày hiệu lực trước khi làm theo.",note:"Trạng thái bao phủ: mới hỗ trợ tìm nguồn chính phủ, chưa phải cẩm nang quốc gia đã xác minh. Không xem blog, diễn đàn, môi giới hoặc đoạn trích tìm kiếm là căn cứ pháp lý.",labels:["Nhập cảnh, visa và thời hạn lưu trú","Quy định lái xe của khách nước ngoài","Công nhận bằng lái và IDP","Phương tiện, bảo hiểm và đăng ký","Quyền, nghĩa vụ và hỗ trợ chính thức"]}
 };
 const t=copy[l]||copy.en;
 const intents=[
  "official government immigration authority entry requirements visa permitted stay",
  "official government foreign visitor driving rules foreign driving licence",
  "official government driver licence international driving permit recognition",
  "official government vehicle registration motor insurance road traffic rules",
  "official government rights obligations complaints public services foreigners"
 ];
 const extra=q?(" "+q):"";
 const passportCode=document.getElementById("fsg-law-search")?.dataset.passportNationality||"";
 const passportName=passportCode&&typeof Intl!=="undefined"&&Intl.DisplayNames?new Intl.DisplayNames([l],{type:"region"}).of(passportCode.toUpperCase()):"";
 const queryBase='"'+name+'" '+status+" "+topic+(passportName?" passport nationality "+passportName:"");
 const links=intents.map((intent,i)=>{
  const query=queryBase+" "+intent+extra;
  const href="https://www.google.com/search?q="+encodeURIComponent(query);
  return '<article class="fsg-law-card"><h3>'+escapeHtml(t.labels[i])+'</h3><p>'+escapeHtml(query)+'</p><a href="'+href+'" target="_blank" rel="noopener noreferrer">'+(l==="vi"?"Tìm nguồn chính phủ ↗":l==="es"?"Buscar fuentes oficiales ↗":"Find government sources ↗")+'</a></article>';
 }).join("");
 return {title:t.title,intro:t.intro,note:t.note,links};
}
function render(){
 const code=select.value;
 const l=["en","es","vi"].includes(langEl?.value)?langEl.value:"en";
 const displayNames=typeof Intl!=="undefined"&&Intl.DisplayNames?new Intl.DisplayNames([l],{type:"region"}):null;
 const t=labels[l];
 for(const o of select.options){
  if(t[o.value])o.textContent=t[o.value];
  else if(displayNames)o.textContent=displayNames.of(o.value.toUpperCase())||o.value.toUpperCase();
 }
 const curated=!!data[code];
 const baseCountry=code==="us"||code==="mx";
 const legacyPanel=root.querySelector(".fsg-law-panel");
 if(legacyPanel)legacyPanel.hidden=baseCountry;
 panel.hidden=baseCountry;
 if(oldCards)oldCards.hidden=curated||!baseCountry;
 if(oldSources)oldSources.hidden=curated||!baseCountry;
 if(oldChecklist)oldChecklist.hidden=curated||!baseCountry;
 if(baseCountry)return;
 if(curated){
  document.getElementById("fsg-global-title").textContent=t.title;
  document.getElementById("fsg-global-intro").textContent=t.intro;
  const q=(document.getElementById("fsg-law-search")?.value||"").trim().toLowerCase();
  const groups=[["imm",t.imm],["drive",t.drive],["law",t.law]];
  document.getElementById("fsg-global-cards").innerHTML=groups.map(([key,title])=>{
   const rows=data[code][key].filter(x=>(x[0]+" "+x[1]).toLowerCase().includes(q));
   return '<article class="fsg-law-card"><h3>'+escapeHtml(title)+'</h3>'+rows.map(x=>'<p><a href="'+escapeHtml(x[1])+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(t.source)+': '+escapeHtml(x[0])+' ↗</a></p>').join("")+'</article>';
  }).join("");
  document.getElementById("fsg-global-note").textContent=t.check+": "+t.note[code];
  const foot=document.getElementById("fsg-law-footnote");if(foot)foot.textContent=t.intro;
  return;
 }
 const result=discoveryContent(code,l,(document.getElementById("fsg-law-search")?.value||"").trim());
 document.getElementById("fsg-global-title").textContent=result.title;
 document.getElementById("fsg-global-intro").textContent=result.intro;
 document.getElementById("fsg-global-cards").innerHTML=result.links;
 document.getElementById("fsg-global-note").textContent=result.note;
}
select.addEventListener("change",render);
document.getElementById("fsg-law-search")?.addEventListener("input",render);
document.getElementById("fsg-law-search-form")?.addEventListener("submit",render);
langEl?.addEventListener("change",render);
window.addEventListener("fsg:language-changed",render);
render();
})();