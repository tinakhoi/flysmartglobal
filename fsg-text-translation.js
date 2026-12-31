/* FLYSMARTGLOBAL — Cloudflare Workers AI client for dynamic page metadata.
 * Original source text is retained in data attributes; machine translations are advisory.
 */
(function(window,document){
 "use strict";
 if(window.FSGTextTranslation)return;
 const nodes=new Set();
 const SUPPORTED=["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
 const copy={
  en:{label:"Original text",unavailable:"Translation is unavailable; original text is shown.",unavailableLabel:"Original text · translation unavailable"},
  es:{label:"Traducción automática",unavailable:"La traducción no está disponible; se muestra el texto original.",unavailableLabel:"Texto original · traducción no disponible"},
  vi:{label:"Bản dịch máy",unavailable:"Bản dịch hiện không khả dụng; đang hiển thị nội dung gốc.",unavailableLabel:"Nội dung gốc · bản dịch chưa khả dụng"}
 };
 function normalize(value){
  const code=String(value||"").trim().toLowerCase().replace(/_/g,"-");
  if(code==="zh"||code==="zh-hans"||code==="zh-sg")return "zh-cn";
  if(code==="zh-hant"||code==="zh-hk"||code==="zh-mo")return "zh-tw";
  if(SUPPORTED.includes(code))return code;
  const base=code.split("-")[0];
  return SUPPORTED.includes(base)?base:"en";
 }
 function language(){
  const route=window.FSG_ROUTE_LOCALE;
  if(route)return normalize(route);
  const selected=document.getElementById("language")?.value;
  if(selected)return normalize(selected);
  try{return normalize(window.localStorage.getItem("fsg_language")||"en");}
  catch(_){return "en";}
 }
 function labels(lang){return copy[lang]||copy.en;}
 async function translateElements(elements,target){
  const lang=normalize(target||language());
  const list=Array.from(elements||[]).filter(node=>node&&node.nodeType===1);
  list.forEach(node=>nodes.add(node));
  const active=list.filter(node=>node.isConnected!==false);
  if(lang==="en"){active.forEach(node=>{if(node.dataset.fsgOriginalText!==undefined)node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;node.dataset.fsgTranslationStatus="original";});return {status:"ORIGINAL",count:active.length};}
  active.forEach(node=>{if(node.dataset.fsgOriginalText===undefined)node.dataset.fsgOriginalText=node.textContent||"";});
  const pending=active.filter(node=>node.dataset.fsgTranslatedLanguage!==lang&&node.dataset.fsgOriginalText.trim());
  if(!pending.length)return {status:"CACHED",count:active.length};
  pending.forEach(node=>{node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;});
  const batches=[];let batch=[],chars=0;
  pending.forEach(node=>{const length=node.dataset.fsgOriginalText.length;if(length>3000){node.dataset.fsgTranslationStatus="too-long";node.title=labels(lang).unavailable;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+labels(lang).unavailableLabel;node.appendChild(marker);return;}if(batch.length>=20||chars+length>12000){batches.push(batch);batch=[];chars=0;}batch.push(node);chars+=length;});
  if(batch.length)batches.push(batch);
  let translatedCount=0,failedCount=0;
  for(const group of batches){
   try{
    const response=await fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({texts:group.map(node=>node.dataset.fsgOriginalText),targetLanguage:lang,sourceLanguage:"auto"})});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok||!Array.isArray(data.translations)||data.translations.length!==group.length)throw new Error(data?.error||"Translation unavailable");
    group.forEach((node,index)=>{const result=data.translations[index];if(!result?.text)return;node.textContent=result.text;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+labels(lang).label;node.appendChild(marker);node.title=labels(lang).label+". Original: "+node.dataset.fsgOriginalText;node.dataset.fsgTranslatedLanguage=lang;node.dataset.fsgTranslationStatus="machine-translated";translatedCount++;});
   }catch(error){group.forEach(node=>{node.dataset.fsgTranslationStatus="unavailable";node.title=labels(lang).unavailable;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+labels(lang).unavailableLabel;node.appendChild(marker);});failedCount+=group.length;}
  }
  return {status:failedCount?(translatedCount?"PARTIAL":"UNAVAILABLE"):"TRANSLATED",count:translatedCount,failed:failedCount};
 }
 async function refresh(){const lang=language();for(const node of nodes){if(node.isConnected===false)nodes.delete(node);}await translateElements(Array.from(nodes),lang);}
 document.getElementById("language")?.addEventListener("change",refresh);
 window.addEventListener("fsg:language-changed",refresh);
 window.FSGTextTranslation=Object.freeze({language,normalize,translateElements,refresh,supportedLanguages:SUPPORTED.slice()});
})(window,document);
