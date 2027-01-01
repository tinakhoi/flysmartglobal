/* FLYSMARTGLOBAL — Cloudflare Workers AI translation client for dynamic search metadata.
 * Original source text is retained in data attributes; machine translations are advisory.
 */
(function(window,document){
 "use strict";
 if(window.FSGTextTranslation)return;
 const nodes=new Set();
 // One transport queue is shared by static DOM localization and dynamic widgets.
 // The Worker allows 12 requests/IP/minute; 5.1 seconds leaves a small safety
 // margin and prevents the two clients from independently exhausting the limit.
 let translationQueue=Promise.resolve(),lastRequestAt=0,cooldownUntil=0;
 const inFlight=new Map();
 function requestTranslation(payload){
  const key=JSON.stringify(payload);
  if(inFlight.has(key))return inFlight.get(key).then(response=>response.clone());
  const task=translationQueue.then(async()=>{
   const wait=Math.max(0,5100-(Date.now()-lastRequestAt),cooldownUntil-Date.now());
   if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
   lastRequestAt=Date.now();
   const response=await fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:key});
   if(response.status===429){
    const retry=Math.max(1,Math.min(300,Number(response.headers.get("Retry-After"))||60));
    cooldownUntil=Math.max(cooldownUntil,Date.now()+retry*1000);
   }
   return response;
  });
  translationQueue=task.catch(()=>{});
  inFlight.set(key,task);
  task.finally(()=>inFlight.delete(key)).catch(()=>{});
  return task.then(response=>response.clone());
 }
 window.FSGTranslationTransport=window.FSGTranslationTransport||Object.freeze({
  request:requestTranslation,
  get queued(){return inFlight.size;}
 });
 const SUPPORTED=["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
 function normalizeLanguage(value){
  const code=String(value||"").trim().toLowerCase().replace(/_/g,"-");
  if(["zh","zh-hans","zh-sg"].includes(code))return "zh-cn";
  if(["zh-hant","zh-hk","zh-mo"].includes(code))return "zh-tw";
  if(SUPPORTED.includes(code))return code;
  const base=code.split("-")[0];
  return SUPPORTED.includes(base)?base:"en";
 }
 const copy={
  en:{label:"AI machine translation",unavailable:"Translation service unavailable; original text is shown.",unavailableLabel:"Original text · translation unavailable"},
  es:{label:"Traducción automática",unavailable:"Servicio de traducción no disponible; se muestra el texto original.",unavailableLabel:"Texto original · traducción no disponible"},
  vi:{label:"Bản dịch máy",unavailable:"Dịch vụ dịch thuật hiện không khả dụng; đang hiển thị nội dung gốc.",unavailableLabel:"Nội dung gốc · dịch thuật không khả dụng"},
  de:{label:"Maschinelle Übersetzung",unavailable:"Übersetzungsdienst nicht verfügbar; der Originaltext wird angezeigt.",unavailableLabel:"Originaltext · Übersetzung nicht verfügbar"},
  fr:{label:"Traduction automatique",unavailable:"Service de traduction indisponible ; le texte original est affiché.",unavailableLabel:"Texte original · traduction indisponible"},
  "zh-cn":{label:"机器翻译",unavailable:"翻译服务暂不可用，当前显示原文。",unavailableLabel:"原文 · 翻译服务不可用"},
  "zh-tw":{label:"機器翻譯",unavailable:"翻譯服務暫時無法使用，目前顯示原文。",unavailableLabel:"原文 · 翻譯服務無法使用"},
  ja:{label:"機械翻訳",unavailable:"翻訳サービスを利用できません。原文を表示しています。",unavailableLabel:"原文 · 翻訳サービスは利用できません"},
  ko:{label:"기계 번역",unavailable:"번역 서비스를 사용할 수 없어 원문을 표시합니다.",unavailableLabel:"원문 · 번역 서비스를 사용할 수 없음"},
  it:{label:"Traduzione automatica",unavailable:"Servizio di traduzione non disponibile; viene mostrato il testo originale.",unavailableLabel:"Testo originale · traduzione non disponibile"},
  pt:{label:"Tradução automática",unavailable:"Serviço de tradução indisponível; o texto original é exibido.",unavailableLabel:"Texto original · tradução indisponível"},
  ru:{label:"Машинный перевод",unavailable:"Сервис перевода недоступен; отображается исходный текст.",unavailableLabel:"Исходный текст · перевод недоступен"},
  ar:{label:"ترجمة آلية",unavailable:"خدمة الترجمة غير متاحة؛ يتم عرض النص الأصلي.",unavailableLabel:"النص الأصلي · الترجمة غير متاحة"},
  th:{label:"การแปลด้วยเครื่อง",unavailable:"บริการแปลภาษาไม่พร้อมใช้งาน กำลังแสดงข้อความต้นฉบับ",unavailableLabel:"ข้อความต้นฉบับ · ไม่สามารถแปลได้"},
  id:{label:"Terjemahan mesin",unavailable:"Layanan terjemahan tidak tersedia; teks asli ditampilkan.",unavailableLabel:"Teks asli · terjemahan tidak tersedia"}
 };
 function language(){
  const selected=document.getElementById("language")?.value||window.FSG_ROUTE_LOCALE||"";
  if(selected)return normalizeLanguage(selected);
  try{return normalizeLanguage(window.localStorage?.getItem("fsg_language")||"en");}catch(_){return "en";}
 }
 const INITIAL_SOURCE_LANGUAGE=String(window.FSG_CONTENT_LANGUAGE||document.documentElement?.dataset?.fsgContentLanguage||document.documentElement?.lang||"en").toLowerCase();
 function sourceLanguage(){const value=String(window.FSG_CONTENT_LANGUAGE||document.documentElement?.dataset?.fsgContentLanguage||INITIAL_SOURCE_LANGUAGE||"en").toLowerCase();return ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"].includes(value)?value:"en";}
 async function translateElements(elements,target){
  const lang=target?normalizeLanguage(target):language();
  const list=Array.from(elements||[]).filter(node=>node&&node.nodeType===1);
  list.forEach(node=>nodes.add(node));
  const active=list.filter(node=>node.isConnected!==false);
  if(lang==="en"){active.forEach(node=>{if(node.dataset.fsgOriginalText!==undefined)node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;node.dataset.fsgTranslationStatus="original";});return {status:"ORIGINAL",count:active.length};}
  active.forEach(node=>{if(node.dataset.fsgOriginalText===undefined)node.dataset.fsgOriginalText=node.textContent||"";});
  const pending=active.filter(node=>node.dataset.fsgTranslatedLanguage!==lang&&node.dataset.fsgOriginalText.trim()&&Number(node.dataset.fsgRetryAfter||0)<=Date.now());
  if(!pending.length){const deferred=active.filter(node=>Number(node.dataset.fsgRetryAfter||0)>Date.now()).length;const translated=active.filter(node=>node.dataset.fsgTranslatedLanguage===lang).length;return {status:deferred?"UNAVAILABLE":"CACHED",count:translated,failed:deferred};}
  pending.forEach(node=>{node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;});
  const batches=[];let batch=[],chars=0;
  pending.forEach(node=>{const length=node.dataset.fsgOriginalText.length;if(length>3000){node.dataset.fsgTranslationStatus="too-long";node.title=copy[lang].unavailable;const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].unavailableLabel;node.appendChild(marker);return;}if(batch.length>=20||chars+length>12000){batches.push(batch);batch=[];chars=0;}batch.push(node);chars+=length;});
  if(batch.length)batches.push(batch);
  let translatedCount=0,failedCount=0;
  for(const group of batches){
   try{
    const response=await requestTranslation({texts:group.map(node=>node.dataset.fsgOriginalText),targetLanguage:lang,sourceLanguage:sourceLanguage()});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok||!Array.isArray(data.translations)||data.translations.length!==group.length||data.translations.some(result=>typeof result?.text!=="string"||!result.text.trim())){
     const retrySeconds=response.status===429?Math.max(1,Math.min(300,Number(response.headers.get("Retry-After"))||60)):0;
     if(retrySeconds)group.forEach(node=>node.dataset.fsgRetryAfter=String(Date.now()+retrySeconds*1000));
     throw new Error(data?.error||"Translation unavailable");
    }
    group.forEach((node,index)=>{const result=data.translations[index];delete node.dataset.fsgRetryAfter;node.textContent=result.text;if(node.dataset.fsgAutoLocalized!=="true"){const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].label;node.appendChild(marker);}node.title=copy[lang].label+". Original: "+node.dataset.fsgOriginalText;node.dataset.fsgTranslatedLanguage=lang;node.dataset.fsgTranslationStatus="machine-translated";translatedCount++;});
   }catch(error){group.forEach(node=>{node.dataset.fsgTranslationStatus="unavailable";node.title=copy[lang].unavailable;if(node.dataset.fsgAutoLocalized!=="true"){const marker=document.createElement("small");marker.className="fsg-machine-translation-label";marker.textContent=" · "+copy[lang].unavailableLabel;node.appendChild(marker);}});failedCount+=group.length;}
  }
  return {status:failedCount?(translatedCount?"PARTIAL":"UNAVAILABLE"):"TRANSLATED",count:translatedCount,failed:failedCount};
 }
 function collectTextNodes(root){
  const scope=root||document.body;if(!scope)return [];
  const walker=document.createTreeWalker(scope,4);const textNodes=[];
  let current;
  while((current=walker.nextNode())){
   const value=current.nodeValue||"",parent=current.parentElement;
   if(!parent||!value.trim()||value.trim().length<2||value.length>3000)continue;
   if(parent.closest("script,style,noscript,svg,code,pre,textarea,select,option,template,iframe,canvas,[contenteditable='true'],[data-no-translate],.fsg-language-control,.fsg-machine-translation-label,[data-fsg-auto-localized='true']"))continue;
   const locale=language();
   const manual=parent.closest("[data-fsg-manual-locales]");
   const manualLocales=manual?String(manual.getAttribute("data-fsg-manual-locales")||"").split(",").map(value=>value.trim().toLowerCase()):[];
   if(["en","es","vi"].includes(locale)&&(parent.closest("[data-fsg-i18n]")||manualLocales.includes(locale)))continue;
   textNodes.push(current);
  }
  const created=[];
  textNodes.forEach(textNode=>{
   const wrapper=document.createElement("span");
   wrapper.dataset.fsgAutoLocalized="true";
   wrapper.dataset.fsgOriginalText=textNode.nodeValue;
   wrapper.textContent=textNode.nodeValue;
   textNode.parentNode.replaceChild(wrapper,textNode);
   nodes.add(wrapper);created.push(wrapper);
  });
  return created;
 }
 let scanQueued=false;
 const pendingRoots=new Set();
 function scanAdded(root){
  if(!root)return;
  pendingRoots.add(root);
  if(scanQueued)return;
  scanQueued=true;
  Promise.resolve().then(()=>{
   scanQueued=false;
   const roots=Array.from(pendingRoots);pendingRoots.clear();
   const added=roots.flatMap(root=>collectTextNodes(root));
   if(added.length&&language()!=="en")translateElements(added,language());
  });
 }
 async function refresh(){
  collectTextNodes(document.body);
  const lang=language();
  for(const node of nodes){if(node.isConnected===false)nodes.delete(node);}
  const result=await translateElements(Array.from(nodes),lang);
  if(document.documentElement){
   document.documentElement.lang=lang;
   document.documentElement.dir=lang==="ar"?"rtl":"ltr";
   document.documentElement.setAttribute?.("data-fsg-translation-status",result.status.toLowerCase());
   if(document.documentElement.dataset)document.documentElement.dataset.fsgTranslationStatus=result.status.toLowerCase();
  }
  return result;
 }
 function observeDynamicContent(){
  if(!document.body||typeof MutationObserver==="undefined")return;
  const observer=new MutationObserver(records=>{
   records.forEach(record=>{
    record.addedNodes.forEach(node=>{
     if(node.nodeType===1&&node.matches?.(".fsg-machine-translation-label"))return;
     if(node.nodeType===1||node.nodeType===3)scanAdded(node);
    });
   });
  });
  observer.observe(document.body,{childList:true,subtree:true});
 }
 function boot(){
  collectTextNodes(document.body);
  observeDynamicContent();
  if(language()!=="en")refresh();
 }
 document.getElementById("language")?.addEventListener("change",refresh);
 window.addEventListener("fsg:language-changed",refresh);
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
 window.FSGTextTranslation=Object.freeze({language,normalizeLanguage,translateElements,refresh,collectTextNodes});
})(window,document);
