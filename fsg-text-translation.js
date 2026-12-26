/* FLYSMARTGLOBAL — Google Cloud Translation client for dynamic search metadata.
 * Original source text is retained in data attributes; machine translations are advisory.
 */
(function(window,document){
 "use strict";
 if(window.FSGTextTranslation)return;
 const nodes=new Set();
 const copy={
  en:{label:"Google machine translation",unavailable:"Google translation is not configured; original text is shown.",unavailableLabel:"Original text · Google translation unavailable"},
  es:{label:"Traducción automática de Google",unavailable:"La traducción de Google no está configurada; se muestra el texto original.",unavailableLabel:"Texto original · traducción de Google no disponible"},
  vi:{label:"Bản dịch máy của Google",unavailable:"Chưa cấu hình Google Translation; đang hiển thị nội dung gốc.",unavailableLabel:"Nội dung gốc · Google Translation chưa khả dụng"}
 };
 function language(){const value=document.getElementById("language")?.value;return ["en","es","vi"].includes(value)?value:"en";}
 async function translateElements(elements,target){
  const lang=["en","es","vi"].includes(target)?target:language();
  const list=Array.from(elements||[]).filter(node=>node&&node.nodeType===1);
  list.forEach(node=>nodes.add(node));
  const active=list.filter(node=>node.isConnected!==false);
  if(lang==="en"){active.forEach(node=>{if(node.dataset.fsgOriginalText!==undefined)node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;node.dataset.fsgTranslationStatus="original";});return {status:"ORIGINAL",count:active.length};}
  active.forEach(node=>{if(node.dataset.fsgOriginalText===undefined)node.dataset.fsgOriginalText=node.textContent||"";});
  const pending=active.filter(node=>node.dataset.fsgTranslatedLanguage!==lang&&node.dataset.fsgOriginalText.trim());
  if(!pending.length)return {status:"CACHED",count:active.length};
  pending.forEach(node=>{node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;});
  const batches=[];let batch=[],chars=0;
  pending.forEach(node=>{const length=node.dataset.fsgOriginalText.length;if(length>3000){node.dataset.fsgTranslationStatus="too-long";node.title=copy[lang].unavailable;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].unavailableLabel;node.appendChild(marker);return;}if(batch.length>=20||chars+length>12000){batches.push(batch);batch=[];chars=0;}batch.push(node);chars+=length;});
  if(batch.length)batches.push(batch);
  let translatedCount=0,failedCount=0;
  for(const group of batches){
   try{
    const response=await fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({texts:group.map(node=>node.dataset.fsgOriginalText),targetLanguage:lang,sourceLanguage:"auto"})});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok||!Array.isArray(data.translations))throw new Error(data?.error||"Translation unavailable");
    group.forEach((node,index)=>{const result=data.translations[index];if(!result?.text)return;node.textContent=result.text;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].label;node.appendChild(marker);node.title=copy[lang].label+". Original: "+node.dataset.fsgOriginalText;node.dataset.fsgTranslatedLanguage=lang;node.dataset.fsgTranslationStatus="machine-translated";translatedCount++;});
   }catch(error){group.forEach(node=>{node.dataset.fsgTranslationStatus="not-configured";node.title=copy[lang].unavailable;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].unavailableLabel;node.appendChild(marker);});failedCount+=group.length;}
  }
  return {status:failedCount?(translatedCount?"PARTIAL":"UNAVAILABLE"):"TRANSLATED",count:translatedCount,failed:failedCount};
 }
 async function refresh(){const lang=language();for(const node of nodes){if(node.isConnected===false)nodes.delete(node);}await translateElements(Array.from(nodes),lang);}
 document.getElementById("language")?.addEventListener("change",refresh);
 window.addEventListener("fsg:language-changed",refresh);
 window.FSGTextTranslation=Object.freeze({language,translateElements,refresh});
})(window,document);
