/* FLYSMARTGLOBAL — language-aware partner handoff.
   FSG interface stays in the user's selected language. External providers control
   their own language support; never rewrite affiliate URLs or tracking identifiers. */
(function(){
"use strict";
const languageEl=document.getElementById("language");
const copy={
 en:{title:"Continue to our travel partner?",body:"FLYSMARTGLOBAL will keep using English. The partner website is operated independently and may use its own language settings. If needed, open your browser menu and choose Translate to English.",continue:"Continue to partner",translated:"Open partner page with Google Translate",back:"Stay on FLYSMARTGLOBAL",note:"The original partner link keeps its affiliate tracking. Translation is for reading; use the original link to complete a booking if the translated page does not work."},
 es:{title:"¿Continuar al socio de viajes?",body:"FLYSMARTGLOBAL seguirá en español. El sitio del socio es independiente. Puedes abrirlo con Google Translate para leerlo o usar el sitio original.",continue:"Continuar al socio",translated:"Abrir la página del socio con Google Translate",back:"Seguir en FLYSMARTGLOBAL",note:"El enlace original conserva el seguimiento de afiliación. La traducción es para lectura; usa el enlace original para reservar si la página traducida no funciona."},
 vi:{title:"Tiếp tục đến website đối tác?",body:"FLYSMARTGLOBAL sẽ tiếp tục sử dụng tiếng Việt. Website đối tác hoạt động độc lập. Bạn có thể mở qua Google Translate để đọc hoặc dùng website gốc.",continue:"Tiếp tục đến đối tác",translated:"Mở website đối tác bằng Google Translate",back:"Ở lại FLYSMARTGLOBAL",note:"Liên kết gốc giữ thông tin tracking affiliate. Bản dịch chỉ hỗ trợ đọc; hãy dùng liên kết gốc để đặt dịch vụ nếu trang đã dịch không hoạt động."}
};
let pending=null;
const modal=document.createElement("div");
modal.id="fsg-partner-language-dialog";
modal.hidden=true;
modal.setAttribute("role","dialog");
modal.setAttribute("aria-modal","true");
modal.setAttribute("aria-labelledby","fsg-partner-language-title");
modal.innerHTML='<div class="fsg-pl-card"><button type="button" class="fsg-pl-x" aria-label="Close">×</button><h2 id="fsg-partner-language-title"></h2><p class="fsg-pl-body"></p><p class="fsg-pl-note"></p><div class="fsg-pl-actions"><button type="button" class="fsg-pl-back"></button><button type="button" class="fsg-pl-translate"></button><button type="button" class="fsg-pl-continue"></button></div></div>';
const style=document.createElement("style");
style.textContent="#fsg-partner-language-dialog[hidden]{display:none}#fsg-partner-language-dialog{position:fixed;inset:0;z-index:20000;display:grid;place-items:center;padding:18px;background:rgba(5,18,38,.72)}.fsg-pl-card{position:relative;width:min(520px,100%);padding:25px;border-radius:18px;background:#fff;color:#17243a;box-shadow:0 18px 60px #0003}.fsg-pl-card h2{margin:0 35px 12px 0;font-size:22px}.fsg-pl-card p{line-height:1.65;color:#52647b}.fsg-pl-note{font-size:12px}.fsg-pl-x{position:absolute;right:14px;top:12px;border:0;background:#edf2f8;border-radius:8px;padding:7px 11px;font-size:20px;cursor:pointer}.fsg-pl-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:18px}.fsg-pl-actions button{border:0;border-radius:9px;padding:11px 14px;font-weight:700;cursor:pointer}.fsg-pl-back{background:#edf2f8;color:#17243a}.fsg-pl-translate{background:#eaf2ff;color:#1557a8}.fsg-pl-continue{background:#1769e0;color:#fff}";
document.head.appendChild(style);
document.body.appendChild(modal);
const $=selector=>modal.querySelector(selector);
function currentLanguage(){return languageEl&&copy[languageEl.value]?languageEl.value:"en";}
function render(){
 const t=copy[currentLanguage()];
 $("#fsg-partner-language-title").textContent=t.title;
 $(".fsg-pl-body").textContent=t.body;
 $(".fsg-pl-note").textContent=t.note;
 $(".fsg-pl-back").textContent=t.back;
 $(".fsg-pl-translate").textContent=t.translated;
 $(".fsg-pl-continue").textContent=t.continue;
}
function isPartnerLink(a){
 if(!a||!a.href)return false;
 let u;try{u=new URL(a.href,location.href);}catch(_){return false;}
 if(u.origin===location.origin)return false;
 const rel=(a.getAttribute("rel")||"").toLowerCase();
 return rel.includes("sponsored")||!!a.closest("#fsg-affiliate-center,#fsg-destination-discovery,.fsg-affiliate-journey");
}
function close(){modal.hidden=true;pending=null;}
function translatedUrl(url){const lang=currentLanguage();return "https://translate.google.com/?sl=auto&tl="+encodeURIComponent(lang)+"&op=websites&url="+encodeURIComponent(url);}
$(".fsg-pl-translate").addEventListener("click",()=>{if(!pending)return;const href=pending.href;close();window.open(translatedUrl(href),"_blank","noopener,noreferrer");});
modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest(".fsg-pl-x")||e.target.closest(".fsg-pl-back"))close();});
$(".fsg-pl-continue").addEventListener("click",()=>{
 if(!pending)return;
 const href=pending.href,target=pending.target;
 close();
 if(target==="_self")location.assign(href);
 else window.open(href,"_blank","noopener,noreferrer");
});
document.addEventListener("click",e=>{
 const a=e.target.closest&&e.target.closest("a[href]");
 if(!isPartnerLink(a))return;
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 pending={href:a.href,target:a.target||"_blank"};
 render();
 modal.hidden=false;
 $(".fsg-pl-back").focus();
});
if(languageEl)languageEl.addEventListener("change",render);
window.addEventListener("fsg:language-changed",render);
render();
})();