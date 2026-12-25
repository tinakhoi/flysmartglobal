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
try{
const [sr,ur]=await Promise.all([fetch("/api/legal/sources",{headers:{Accept:"application/json"}}),fetch("/api/legal/updates",{headers:{Accept:"application/json"}})]);
if(!sr.ok||!ur.ok)throw new Error("monitor unavailable");
const [sd,ud]=await Promise.all([sr.json(),ur.json()]);
const updates=(ud.updates||[]);
document.getElementById("fsg-law-updates").innerHTML=updates.length?updates.map(x=>{
const title=x["title_"+lang()]||x.title_en,summary=x["summary_"+lang()]||x.summary_en;
return '<article style="padding:12px 0;border-bottom:1px solid #e5ebf3"><strong>'+esc(title)+'</strong><p style="font-size:13px;line-height:1.6;color:#5e6d82">'+esc(summary)+'</p><small>'+esc(x.country_code)+' · '+esc(x.jurisdiction)+' · '+esc(words[lang()].published)+': '+date(x.published_at)+' · '+esc(words[lang()].effective)+': '+date(x.effective_at)+'</small><br><a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">'+esc(words[lang()].source)+' ↗</a></article>';
}).join(""):'<p>'+esc(words[lang()].none)+'</p>';
document.getElementById("fsg-law-sources").innerHTML=(sd.sources||[]).filter(x=>!String(x.topic||"").startsWith("travel_safety_")).map(x=>{
const state=x.monitor_status==="checked"?words[lang()].ok:x.monitor_status==="attention"?words[lang()].attention:words[lang()].pending;
return '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #e5ebf3;font-size:12px"><span><strong>'+esc(x.agency)+'</strong><br>'+esc(x.title)+' · '+esc(x.jurisdiction)+'<br><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(words[lang()].source)+' ↗</a></span><span>'+esc(state)+'<br>'+esc(words[lang()].checked)+': '+date(x.last_checked_at)+'<br>'+esc(words[lang()].frequency)+': '+esc(x.check_interval_hours)+' h'+(x.last_http_status?' · '+esc(words[lang()].http)+': '+esc(x.last_http_status):'')+(x.last_error?'<br><span style="color:#a33">'+esc(words[lang()].errorDetails)+': '+esc(x.last_error)+'</span>':'')+'</span></div>';
}).join("");
}catch(e){
document.getElementById("fsg-law-updates").textContent=words[lang()].unavailable;
document.getElementById("fsg-law-sources").textContent=words[lang()].error;
}
}
language?.addEventListener("change",()=>{paint();load();});
window.addEventListener("fsg:language-changed",()=>{paint();load();});
load();
})();