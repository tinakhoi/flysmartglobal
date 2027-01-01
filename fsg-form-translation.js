/* FLYSMARTGLOBAL form and accessible-attribute localization.
 * Uses the shared Workers AI translation transport. EN/ES/VI stay on the
 * existing native dictionaries; the other 12 locales translate form metadata.
 */
(function(window,document){
 "use strict";
 if(window.FSGFormTranslation)return;
 const NATIVE=["en","es","vi"];
 const SELECTOR='[placeholder],[title],[aria-label],[aria-description],[aria-placeholder],[aria-valuetext],[data-placeholder],[alt],input[type="submit"],input[type="button"],input[type="reset"],option';
 const records=new Set(),recordMap=new WeakMap(),cache=new Map();
 function normalize(value){
  const code=String(value||"").trim().toLowerCase().replace(/_/g,"-");
  if(["zh","zh-hans","zh-sg"].includes(code))return "zh-cn";
  if(["zh-hant","zh-hk","zh-mo"].includes(code))return "zh-tw";
  const supported=["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
  if(supported.includes(code))return code;
  const base=code.split("-")[0];return supported.includes(base)?base:"en";
 }
 function language(){
  if(window.FSGI18N&&typeof window.FSGI18N.language==="function")return normalize(window.FSGI18N.language());
  if(window.FSGTextTranslation&&typeof window.FSGTextTranslation.language==="function")return normalize(window.FSGTextTranslation.language());
  const selected=document.getElementById("language")?.value||window.FSG_ROUTE_LOCALE||"en";
  return normalize(selected);
 }
 function sourceLanguage(){
  return normalize(window.FSG_CONTENT_LANGUAGE||document.documentElement?.dataset?.fsgContentLanguage||"en");
 }
 function manualFor(element,lang){
  const owner=element.closest?.("[data-fsg-manual-locales]");
  if(!owner)return false;
  return String(owner.getAttribute("data-fsg-manual-locales")||"").split(",").map(x=>x.trim().toLowerCase()).includes(lang);
 }
 function dictionaryManaged(element,kind){
  const key={"placeholder":"data-fsg-i18n-placeholder","title":"data-fsg-i18n-title","aria-label":"data-fsg-i18n-aria-label"}[kind];
  return Boolean(element.hasAttribute?.("data-fsg-i18n")||(key&&element.hasAttribute?.(key)));
 }
 function excluded(element){
  return Boolean(element.closest?.('script,style,noscript,svg,code,pre,textarea,template,iframe,canvas,[contenteditable="true"],[data-no-translate],[data-fsg-auto-localized="true"],.fsg-language-control,.fsg-machine-translation-label'));
 }
 function suffix(kind){
  if(kind==="optionText")return "OptionText";
  if(kind==="value")return "Value";
  return kind.split("-").map((part,index)=>index?part.charAt(0).toUpperCase()+part.slice(1):part.charAt(0).toUpperCase()+part.slice(1)).join("");
 }
 function readValue(element,kind){
  if(kind==="optionText")return element.textContent||"";
  if(kind==="value")return element.value||"";
  return element.getAttribute(kind)||"";
 }
 function writeValue(element,kind,value){
  if(kind==="optionText")element.textContent=value;
  else if(kind==="value")element.value=value;
  else element.setAttribute(kind,value);
 }
 function getRecord(element,kind){
  let byKind=recordMap.get(element);
  if(!byKind){byKind=new Map();recordMap.set(element,byKind);}
  if(byKind.has(kind))return byKind.get(kind);
  const key=suffix(kind),originalKey="fsgFormOriginal"+key,translatedKey="fsgFormTranslated"+key+"Language",statusKey="fsgForm"+key+"TranslationStatus";
  if(element.dataset[originalKey]===undefined)element.dataset[originalKey]=readValue(element,kind);
  const record={
   element,kind,original:element.dataset[originalKey],originalKey,translatedKey,statusKey,lastApplied:readValue(element,kind),
   get translatedLanguage(){return element.dataset[translatedKey]||"";},
   set translatedLanguage(value){if(value)element.dataset[translatedKey]=value;else delete element.dataset[translatedKey];},
   set status(value){element.dataset[statusKey]=value;},
   apply(value){writeValue(element,kind,value);this.lastApplied=value;}
  };
  byKind.set(kind,record);records.add(record);return record;
 }
 function collect(root){
  const scope=root||document.body;if(!scope)return [];
  const elements=[];
  if(scope.nodeType===1&&scope.matches?.(SELECTOR))elements.push(scope);
  scope.querySelectorAll?.(SELECTOR).forEach(element=>elements.push(element));
  const found=[];
  elements.forEach(element=>{
   if(excluded(element))return;
   const kinds=[];
   if(element.tagName==="OPTION")kinds.push("optionText");
   else{
    ["placeholder","title","aria-label","aria-description","aria-placeholder","aria-valuetext","data-placeholder","alt"].forEach(kind=>{if(element.hasAttribute(kind)&&readValue(element,kind).trim())kinds.push(kind);});
    if(element.matches?.('input[type="submit"],input[type="button"],input[type="reset"]')&&readValue(element,"value").trim())kinds.push("value");
   }
   kinds.forEach(kind=>found.push(getRecord(element,kind)));
  });
  return found;
 }
 function restoreNative(lang){
  let restored=0;
  for(const record of records){
   if(record.element.isConnected===false){records.delete(record);continue;}
   if(!record.translatedLanguage)continue;
   if(manualFor(record.element,lang)||dictionaryManaged(record.element,record.kind))continue;
   record.apply(record.original);record.translatedLanguage="";record.status="original";restored++;
  }
  return {status:"NATIVE",count:restored,failed:0};
 }
 async function send(payload){
  if(window.FSGTranslationTransport&&typeof window.FSGTranslationTransport.request==="function")return window.FSGTranslationTransport.request(payload);
  return fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({source:payload.sourceLanguage,target:payload.targetLanguage,texts:payload.texts})});
 }
 async function refresh(root,target){
  const lang=target?normalize(target):language();
  collect(root||document.body);
  if(NATIVE.includes(lang))return restoreNative(lang);
  const pending=[];
  for(const record of records){
   if(record.element.isConnected===false){records.delete(record);continue;}
   if(record.translatedLanguage===lang)continue;
   if(!record.original||!record.original.trim()||record.original.length>3000)continue;
   if(record.translatedLanguage&&record.translatedLanguage!==lang)record.apply(record.original);
   pending.push(record);
  }
  if(!pending.length)return {status:"UNCHANGED",count:0,failed:0};
  const groups=[];let group=[],chars=0;
  for(const record of pending){
   const key=sourceLanguage()+"|"+lang+"|"+record.original;
   if(cache.has(key)){record.apply(cache.get(key));record.translatedLanguage=lang;record.status="machine-translated";continue;}
   if(group.length>=20||chars+record.original.length>12000){if(group.length)groups.push(group);group=[];chars=0;}
   group.push(record);chars+=record.original.length;
  }
  if(group.length)groups.push(group);
  let translated=0,failed=0;
  for(const batch of groups){
   const texts=[...new Set(batch.map(record=>record.original))];
   try{
    const response=await send({texts,targetLanguage:lang,sourceLanguage:sourceLanguage()});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok||!Array.isArray(data.translations)||data.translations.length!==texts.length||data.translations.some(item=>typeof item?.text!=="string"||!item.text.trim()))throw new Error(data?.error||"Form translation unavailable");
    const map=new Map(texts.map((text,index)=>[text,data.translations[index].text]));
    batch.forEach(record=>{
     const value=map.get(record.original);cache.set(sourceLanguage()+"|"+lang+"|"+record.original,value);
     record.apply(value);record.translatedLanguage=lang;record.status="machine-translated";translated++;
    });
   }catch(_){
    batch.forEach(record=>{record.apply(record.original);record.status="unavailable";failed++;});
   }
  }
  return {status:failed?(translated?"PARTIAL":"UNAVAILABLE"):"TRANSLATED",count:translated,failed};
 }
 let observer=null,queuedRoots=new Set(),queued=false;
 function updateOriginalAfterExternalMutation(element,kind){
  const record=recordMap.get(element)?.get(kind);if(!record)return;
  const current=readValue(element,kind);
  if(current!==record.lastApplied){
   record.original=current;element.dataset[record.originalKey]=current;
   record.translatedLanguage="";record.status="source-updated";record.lastApplied=current;
  }
 }
 function updateOriginalAfterExternalMutation(element,kind){
  const record=recordMap.get(element)?.get(kind);if(!record)return;
  const current=readValue(element,kind);
  if(current!==record.lastApplied){
   record.original=current;element.dataset[record.originalKey]=current;
   record.translatedLanguage="";record.status="source-updated";record.lastApplied=current;
  }
 }
 function scanAdded(root){
  if(!root)return;queuedRoots.add(root);if(queued)return;queued=true;
  Promise.resolve().then(()=>{
   queued=false;const roots=[...queuedRoots];queuedRoots.clear();
   roots.forEach(root=>refresh(root,language()));
  });
 }
 function boot(){
  refresh(document.body,language());
  if(typeof MutationObserver!=="undefined"&&document.body&&!observer){
   observer=new MutationObserver(changes=>changes.forEach(change=>{
    if(change.type==="attributes"){
     updateOriginalAfterExternalMutation(change.target,change.attributeName==="value"?"value":change.attributeName);
     scanAdded(change.target);
    }else if(change.type==="characterData"&&change.target.parentElement?.tagName==="OPTION"){
     updateOriginalAfterExternalMutation(change.target.parentElement,"optionText");
     scanAdded(change.target.parentElement);
    }else if(change.type==="childList"){
     change.addedNodes.forEach(node=>{if(node.nodeType===1||node.nodeType===3)scanAdded(node);});
    }
   }));
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["placeholder","title","aria-label","aria-description","aria-placeholder","aria-valuetext","data-placeholder","alt","value"],characterData:true});
  }
 }
 document.getElementById("language")?.addEventListener("change",()=>refresh(document.body,language()));
 window.addEventListener("fsg:language-changed",()=>refresh(document.body,language()));
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
 window.FSGFormTranslation=Object.freeze({language,refresh,collect});
})(window,document);
