/* FLYSMARTGLOBAL — official-source website translation hand-off.
 * Machine translations are convenience copies; original government pages remain authoritative.
 */
(function(window,document){
 "use strict";
 if(window.FSGExternalSourceTranslation)return;
 const supported=["en","es","vi"];
 const labels={
  en:{translate:"Open translated page with Google Translate",original:"Open original website",notice:"Machine translation may be inaccurate. Check important information on the original website."},
  es:{translate:"Abrir página traducida con Google Translate",original:"Abrir el sitio web original",notice:"La traducción automática puede contener errores. Comprueba la información importante en el sitio web original."},
  vi:{translate:"Mở trang đã dịch bằng Google Translate",original:"Mở website gốc",notice:"Bản dịch máy có thể không chính xác. Hãy kiểm tra thông tin quan trọng trên website gốc."}
 };
 function language(){const select=document.getElementById("language"),value=select&&select.value;return supported.includes(value)?value:"en";}
 function translatedUrl(original,target){try{const url=new URL(original,window.location.href);if(!/^https?:$/.test(url.protocol)||url.origin===window.location.origin||url.hostname==="translate.google.com")return "";return "https://translate.google.com/?sl=auto&tl="+encodeURIComponent(target)+"&op=websites&url="+encodeURIComponent(url.href);}catch{return "";}}
 function addTranslateLabel(link){if(link.dataset.fsgTranslateLabelAdded==="1")return;const label=document.createElement("span");label.className="fsg-translate-hint";label.setAttribute("aria-hidden","true");label.textContent=" · Google Translate";link.appendChild(label);link.dataset.fsgTranslateLabelAdded="1";}
 function addOriginalLink(link){if(link.dataset.fsgOriginalAdded==="1"||!link.parentNode)return;const original=document.createElement("a");original.href=link.dataset.fsgOriginalUrl||link.href;original.target="_blank";original.rel="noopener noreferrer";original.className="fsg-original-source";original.textContent=labels[language()].original;original.dataset.fsgOriginalFallback="true";const separator=document.createTextNode(" · ");link.parentNode.insertBefore(separator,link.nextSibling);link.parentNode.insertBefore(original,separator.nextSibling);link.dataset.fsgOriginalAdded="1";link.dataset.fsgOriginalLink="true";}
 function prepare(link){if(!link||link.dataset.fsgTranslateReady==="1"||link.dataset.fsgOriginalFallback==="true"||link.classList.contains("fsg-original-source")||link.hasAttribute("download")||link.closest('[translate="no"],.notranslate')||link.dataset.fsgNoTranslate==="true")return;const rel=(link.getAttribute("rel")||"").toLowerCase();if(rel.includes("sponsored"))return;const original=link.href,translated=translatedUrl(original,language());if(!translated)return;link.dataset.fsgTranslateReady="1";link.dataset.fsgOriginalUrl=original;link.dataset.fsgTranslateUrl=translated;link.title=labels[language()].translate+". "+labels[language()].notice;/* Keep the original link text as its accessible name. */link.addEventListener("click",function(event){if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;const next=translatedUrl(link.dataset.fsgOriginalUrl||original,language());if(!next)return;event.preventDefault();window.open(next,"_blank","noopener,noreferrer");});addTranslateLabel(link);addOriginalLink(link);}
 function scan(root){(root||document).querySelectorAll?.("a[href]").forEach(prepare);}
 function refresh(){document.querySelectorAll('a[data-fsg-translate-ready="1"]').forEach(link=>{const next=translatedUrl(link.dataset.fsgOriginalUrl||link.href,language());if(next){link.dataset.fsgTranslateUrl=next;link.title=labels[language()].translate+". "+labels[language()].notice;/* Keep the original link text as its accessible name. */if(link.dataset.fsgOriginalLink==="true"){const original=link.nextElementSibling;if(original?.dataset.fsgOriginalFallback==="true")original.textContent=labels[language()].original;}}});}
 window.FSGExternalSourceTranslation=Object.freeze({language,translatedUrl,scan,refresh});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>scan(document),{once:true});else scan(document);
 const observer=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1){if(node.matches?.("a[href]"))prepare(node);scan(node);}})));
 observer.observe(document.documentElement,{childList:true,subtree:true});
 document.getElementById("language")?.addEventListener("change",refresh);window.addEventListener("fsg:language-changed",refresh);
})(window,document);
