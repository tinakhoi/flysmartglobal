/* FLYSMARTGLOBAL legal-source freshness and reviewed update UI (EN/ES/VI). */
(function(){
"use strict";
const root=document.getElementById("fsg-foreigner-law-center");
if(!root || root.dataset.monitorReady==="1") return;
root.dataset.monitorReady="1";
const language=document.getElementById("language");
const lang=()=>["en","es","vi"].includes(language?.value)?language.value:"en";
const words={
en:{title:"Official law updates & source monitoring",intro:"Official pages are checked on a schedule. AI compares detected changes and prepares a private review candidate; no AI result is treated as law until a human verifies the official notice.",sources:"Monitored government sources",updates:"Reviewed legal updates",checked:"Last checked",pending:"Not checked yet",attention:"Needs attention",ok:"Checked",unavailable:"Automatic source monitoring is not available right now. Use the official links above and verify directly with the authority.",none:"No newly reviewed updates are available.",jurisdiction:"Jurisdiction",effective:"Effective",published:"Published",source:"Official source",error:"Could not load source status",state:"Monitoring status",frequency:"Check interval",http:"HTTP status",errorDetails:"Last error"},
es:{title:"Actualizaciones legales y monitoreo de fuentes oficiales",intro:"Las páginas oficiales se revisan según un calendario. La IA compara los cambios detectados y prepara una propuesta privada para revisión; ningún resultado de IA se considera ley hasta que una persona verifique el aviso oficial.",sources:"Fuentes gubernamentales monitoreadas",updates:"Actualizaciones legales revisadas",checked:"Última revisión",pending:"Aún no revisada",attention:"Requiere atención",ok:"Revisada",unavailable:"El monitoreo automático no está disponible ahora. Usa los enlaces oficiales anteriores y confirma directamente con la autoridad.",none:"No hay nuevas actualizaciones revisadas.",jurisdiction:"Jurisdicción",effective:"Vigente desde",published:"Publicado",source:"Fuente oficial",error:"No se pudo cargar el estado de las fuentes",state:"Estado del monitoreo",frequency:"Frecuencia de revisión",http:"Estado HTTP",errorDetails:"Último error"},
vi:{title:"Cập nhật luật & theo dõi nguồn chính thức",intro:"Các trang chính phủ được kiểm tra theo lịch. AI so sánh nội dung thay đổi và tạo đề xuất riêng để rà soát; không kết quả AI nào được coi là luật có hiệu lực trước khi con người xác minh thông báo chính thức.",sources:"Nguồn cơ quan nhà nước đang theo dõi",updates:"Cập nhật pháp luật đã xác minh",checked:"Kiểm tra gần nhất",pending:"Chưa kiểm tra",attention:"Cần kiểm tra",ok:"Đã kiểm tra",unavailable:"Hiện chưa kết nối được hệ thống theo dõi tự động. Hãy dùng các liên kết chính thức ở trên và xác minh trực tiếp với cơ quan có thẩm quyền.",none:"Chưa có cập nhật mới đã được xác minh.",jurisdiction:"Phạm vi pháp lý",effective:"Có hiệu lực",published:"Công bố",source:"Nguồn chính thức",error:"Không tải được trạng thái nguồn",state:"Trạng thái theo dõi",frequency:"Chu kỳ kiểm tra",http:"Mã HTTP",errorDetails:"Lỗi gần nhất"}
};
const coveragePanel=document.createElement("section");
coveragePanel.className="fsg-law-card";
coveragePanel.style.cssText="margin:18px 0;padding:14px;border:1px solid #dce5ef;border-radius:14px";
coveragePanel.innerHTML='<h3 id="fsg-visa-coverage-title"></h3><p id="fsg-visa-coverage-note"></p><div id="fsg-visa-coverage-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px"></div>';
root.querySelector(".fsg-law-panel")?.prepend(coveragePanel);
const coverageLabels={
en:{title:"Global visa intelligence coverage",note:"Source links, published updates and verified legal records are counted separately. A zero means no record has passed the required human verification workflow; it does not mean no official information exists.",sources:"Monitored official-source links",countries:"Countries with source links",updates:"Published reviewed updates",rules:"Verified visa rules",routes:"Verified application routes",offices:"Verified consular offices",queue:"Changes awaiting review",unverified:"Sources awaiting verification"},
es:{title:"Cobertura de inteligencia global de visas",note:"Los enlaces, las actualizaciones publicadas y los registros jurídicos verificados se cuentan por separado. Cero significa que ningún registro ha superado la revisión humana requerida; no significa que no exista información oficial.",sources:"Enlaces oficiales monitoreados",countries:"Países con fuentes",updates:"Actualizaciones revisadas",rules:"Reglas de visa verificadas",routes:"Rutas de solicitud verificadas",offices:"Oficinas consulares verificadas",queue:"Cambios pendientes de revisión",unverified:"Fuentes pendientes de verificar"},
vi:{title:"Phạm vi Global Visa Intelligence",note:"Nguồn website, tin đã công bố và hồ sơ pháp lý đã xác minh được thống kê riêng. Số 0 nghĩa là chưa có hồ sơ vượt qua quy trình kiểm duyệt con người; không có nghĩa là không tồn tại thông tin chính thức.",sources:"Liên kết nguồn chính thức đang theo dõi",countries:"Quốc gia có nguồn",updates:"Tin cập nhật đã duyệt",rules:"Quy tắc visa đã xác minh",routes:"Tuyến nộp hồ sơ đã xác minh",offices:"Văn phòng lãnh sự đã xác minh",queue:"Thay đổi chờ duyệt",unverified:"Nguồn chờ xác minh"}
};
function paintCoverageLabels(){
const t=coverageLabels[lang()];
document.getElementById("fsg-visa-coverage-title").textContent=t.title;
document.getElementById("fsg-visa-coverage-note").textContent=t.note;
}
async function loadCoverage(){
paintCoverageLabels();
try{
const r=await fetch("/api/legal/coverage",{headers:{Accept:"application/json"}});
if(!r.ok)throw new Error("coverage unavailable");
const d=await r.json(),c=d.coverage||{},t=coverageLabels[lang()];
const items=[["monitoredSources",t.sources],["countriesWithSources",t.countries],["publishedUpdates",t.updates],["verifiedVisaRules",t.rules],["verifiedApplicationRoutes",t.routes],["verifiedConsularOffices",t.offices],["changesAwaitingReview",t.queue],["sourcesAwaitingVerification",t.unverified]];
document.getElementById("fsg-visa-coverage-grid").innerHTML=items.map(([k,label])=>'<div style="padding:12px;background:#f5f8fc;border-radius:10px"><strong style="display:block;font-size:23px">'+Number(c[k]||0)+'</strong><span style="font-size:12px;line-height:1.4">'+esc(label)+'</span></div>').join("");
}catch{
document.getElementById("fsg-visa-coverage-grid").textContent=words[lang()].unavailable;
}
}
const panel=document.createElement("section");
panel.className="fsg-law-card";
panel.style.margin="18px 0";
panel.innerHTML='<h3 id="fsg-law-monitor-title"></h3><p id="fsg-law-monitor-intro"></p><h4 id="fsg-law-updates-title"></h4><div id="fsg-law-updates"></div><h4 id="fsg-law-sources-title"></h4><div id="fsg-law-sources"></div>';
const anchor=root.querySelector(".fsg-law-sources");
if(anchor) anchor.insertAdjacentElement("afterend",panel); else root.querySelector(".fsg-law-panel")?.appendChild(panel);
const foot=root.querySelector("#fsg-law-footnote");
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function date(s){if(!s)return "—";const d=new Date(s);return Number.isNaN(d.getTime())?esc(s):d.toLocaleString(lang()==="vi"?"vi-VN":lang()==="es"?"es-MX":"en-US",{dateStyle:"medium",timeStyle:"short"});}
function paint(){
const t=words[lang()];
document.getElementById("fsg-law-monitor-title").textContent=t.title;
document.getElementById("fsg-law-monitor-intro").textContent=t.intro;
document.getElementById("fsg-law-updates-title").textContent=t.updates;
document.getElementById("fsg-law-sources-title").textContent=t.sources;
if(foot)foot.textContent=t.intro;
}
async function load(){
paint();
loadCoverage();
try{
const [sr,ur]=await Promise.all([fetch("/api/legal/sources",{headers:{Accept:"application/json"}}),fetch("/api/legal/updates",{headers:{Accept:"application/json"}})]);
if(!sr.ok||!ur.ok)throw new Error("monitor unavailable");
const [sd,ud]=await Promise.all([sr.json(),ur.json()]);
const updates=(ud.updates||[]);
document.getElementById("fsg-law-updates").innerHTML=updates.length?updates.map(x=>{
const titleLocalized=x["title_"+lang()],summaryLocalized=x["summary_"+lang()],title=titleLocalized||x.title_en,summary=summaryLocalized||x.summary_en,titleNeedsTranslation=lang()!=="en"&&!titleLocalized,summaryNeedsTranslation=lang()!=="en"&&!summaryLocalized;
return '<article style="padding:12px 0;border-bottom:1px solid #e5ebf3"><strong'+(titleNeedsTranslation?' data-fsg-machine-translate="true"':'')+'>'+esc(title)+'</strong><p'+(summaryNeedsTranslation?' data-fsg-machine-translate="true"':'')+' style="font-size:13px;line-height:1.6;color:#5e6d82">'+esc(summary)+'</p><small>'+esc(x.country_code)+' · '+esc(x.jurisdiction)+' · '+esc(words[lang()].published)+': '+date(x.published_at)+' · '+esc(words[lang()].effective)+': '+date(x.effective_at)+'</small><br><a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">'+esc(words[lang()].source)+' ↗</a></article>';
}).join(""):'<p>'+esc(words[lang()].none)+'</p>';
window.FSGTextTranslation?.translateElements(document.querySelectorAll("#fsg-law-updates [data-fsg-machine-translate]"),lang());
document.getElementById("fsg-law-sources").innerHTML=(sd.sources||[]).filter(x=>!String(x.topic||"").startsWith("travel_safety_")).map(x=>{
const state=x.monitor_status==="checked"?words[lang()].ok:x.monitor_status==="attention"?words[lang()].attention:words[lang()].pending;
return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #e5ebf3;font-size:12px"><span><strong>'+esc(x.agency)+'</strong><br>'+esc(x.title)+' · '+esc(x.jurisdiction)+'<br><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(words[lang()].source)+' ↗</a></span><span>'+esc(state)+'<br>'+esc(words[lang()].checked)+': '+date(x.last_checked_at)+'<br>'+esc(words[lang()].frequency)+': '+esc(x.check_interval_hours)+' h'+(x.last_http_status?' · '+esc(words[lang()].http)+': '+esc(x.last_http_status):'')+(x.last_error?'<br><span style="color:#a33">'+esc(words[lang()].errorDetails)+': '+esc(x.last_error)+'</span>':'')+'</span></div>';
}).join("");
}catch(e){
document.getElementById("fsg-law-updates").textContent=words[lang()].unavailable;
document.getElementById("fsg-law-sources").textContent=words[lang()].error;
}
}
language?.addEventListener("change",()=>{paint();loadCoverage();load();});
window.addEventListener("fsg:language-changed",()=>{paint();loadCoverage();load();});
load();
})();