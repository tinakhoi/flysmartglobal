/* FLYSMARTGLOBAL dynamic metadata translation client.
 * Uses the existing Cloudflare Workers AI M2M100 endpoint; no Google API or paid provider.
 * Original source text is retained so users can switch languages without losing it.
 */
(function(window,document){
 "use strict";
 if(window.FSGTextTranslation)return;
 const nodes=new Set();
 const SUPPORTED=["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
 const copy={
  en:{label:"AI translation",unavailable:"AI translation is unavailable; original text is shown.",unavailableLabel:"Original text · AI translation unavailable"},
  vi:{label:"Bản dịch AI",unavailable:"Dịch AI hiện không khả dụng; đang hiển thị nội dung gốc.",unavailableLabel:"Nội dung gốc · dịch AI chưa khả dụng"},
  de:{label:"KI-Übersetzung",unavailable:"KI-Übersetzung ist nicht verfügbar; der Originaltext wird angezeigt.",unavailableLabel:"Originaltext · KI-Übersetzung nicht verfügbar"},
  fr:{label:"Traduction par IA",unavailable:"La traduction par IA est indisponible ; le texte original est affiché.",unavailableLabel:"Texte original · traduction IA indisponible"},
  es:{label:"Traducción con IA",unavailable:"La traducción con IA no está disponible; se muestra el texto original.",unavailableLabel:"Texto original · traducción con IA no disponible"},
  "zh-cn":{label:"AI 翻译",unavailable:"AI 翻译暂不可用；当前显示原文。",unavailableLabel:"原文 · AI 翻译暂不可用"},
  "zh-tw":{label:"AI 翻譯",unavailable:"AI 翻譯暫時無法使用；目前顯示原文。",unavailableLabel:"原文 · AI 翻譯暫時無法使用"},
  ja:{label:"AI翻訳",unavailable:"AI翻訳を利用できません。原文を表示しています。",unavailableLabel:"原文 · AI翻訳は利用できません"},
  ko:{label:"AI 번역",unavailable:"AI 번역을 사용할 수 없어 원문을 표시합니다.",unavailableLabel:"원문 · AI 번역을 사용할 수 없음"},
  it:{label:"Traduzione IA",unavailable:"La traduzione IA non è disponibile; viene mostrato il testo originale.",unavailableLabel:"Testo originale · traduzione IA non disponibile"},
  pt:{label:"Tradução por IA",unavailable:"A tradução por IA não está disponível; o texto original é exibido.",unavailableLabel:"Texto original · tradução por IA indisponível"},
  ru:{label:"Перевод ИИ",unavailable:"Перевод ИИ недоступен; отображается исходный текст.",unavailableLabel:"Исходный текст · перевод ИИ недоступен"},
  ar:{label:"ترجمة بالذكاء الاصطناعي",unavailable:"الترجمة بالذكاء الاصطناعي غير متاحة؛ يتم عرض النص الأصلي.",unavailableLabel:"النص الأصلي · الترجمة غير متاحة"},
  th:{label:"แปลด้วย AI",unavailable:"ไม่สามารถใช้การแปลด้วย AI ได้ จึงแสดงข้อความต้นฉบับ",unavailableLabel:"ข้อความต้นฉบับ · ไม่สามารถแปลด้วย AI ได้"},
  id:{label:"Terjemahan AI",unavailable:"Terjemahan AI tidak tersedia; teks asli ditampilkan.",unavailableLabel:"Teks asli · terjemahan AI tidak tersedia"}
 };
 function normalizeLanguage(value){
  const code=String(value||"").trim().toLowerCase().replace(/_/g,"-");
  if(["zh","zh-hans","zh-sg"].includes(code))return "zh-cn";
  if(["zh-hant","zh-hk","zh-mo"].includes(code))return "zh-tw";
  if(SUPPORTED.includes(code))return code;
  const base=code.split("-")[0];
  return SUPPORTED.includes(base)?base:"en";
 }
 function language(){
  try{
   if(window.FSGI18N&&typeof window.FSGI18N.language==="function")return normalizeLanguage(window.FSGI18N.language());
  }catch(_){}
  if(window.FSG_ROUTE_LOCALE)return normalizeLanguage(window.FSG_ROUTE_LOCALE);
  const select=document.getElementById("language");
  if(select&&select.value)return normalizeLanguage(select.value);
  try{return normalizeLanguage(window.localStorage.getItem("fsg_language")||"en");}
  catch(_){return "en";}
 }
 async function translateElements(elements,target){
  const lang=normalizeLanguage(target||language());
  const list=Array.from(elements||[]).filter(node=>node&&node.nodeType===1);
  list.forEach(node=>nodes.add(node));
  const active=list.filter(node=>node.isConnected!==false);
  if(lang==="en"){
   active.forEach(node=>{
    if(node.dataset.fsgOriginalText!==undefined)node.textContent=node.dataset.fsgOriginalText;
    delete node.dataset.fsgTranslatedLanguage;
    node.dataset.fsgTranslationStatus="original";
   });
   return {status:"ORIGINAL",count:active.length};
  }
  active.forEach(node=>{if(node.dataset.fsgOriginalText===undefined)node.dataset.fsgOriginalText=node.textContent||"";});
  const pending=active.filter(node=>node.dataset.fsgTranslatedLanguage!==lang&&node.dataset.fsgOriginalText.trim());
  if(!pending.length)return {status:"CACHED",count:active.length};
  pending.forEach(node=>{node.textContent=node.dataset.fsgOriginalText;delete node.dataset.fsgTranslatedLanguage;});
  const batches=[];let batch=[],chars=0;
  pending.forEach(node=>{
   const length=node.dataset.fsgOriginalText.length;
   if(length>3000){
    node.dataset.fsgTranslationStatus="too-long";
    node.title=copy[lang].unavailable;
    const marker=document.createElement("small");
    marker.className="fsg-machine-translation-label";
    marker.textContent=" · "+copy[lang].unavailableLabel;
    node.appendChild(marker);
    return;
   }
   if(batch.length>=20||chars+length>12000){batches.push(batch);batch=[];chars=0;}
   batch.push(node);chars+=length;
  });
  if(batch.length)batches.push(batch);
  let translatedCount=0,failedCount=0;
  for(const group of batches){
   try{
    const response=await fetch("/api/translate",{
     method:"POST",
     headers:{"Content-Type":"application/json","Accept":"application/json"},
     credentials:"same-origin",
     cache:"no-store",
     body:JSON.stringify({texts:group.map(node=>node.dataset.fsgOriginalText),targetLanguage:lang,sourceLanguage:"auto"})
    });
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data?.ok||!Array.isArray(data.translations))throw new Error(data?.error||"Translation unavailable");
    group.forEach((node,index)=>{
     const result=data.translations[index];
     if(!result?.text)return;
     node.textContent=result.text;
     const marker=document.createElement("small");
     marker.className="fsg-machine-translation-label";
     marker.textContent=" · "+copy[lang].label;
     node.appendChild(marker);
     node.title=copy[lang].label+". Original: "+node.dataset.fsgOriginalText;
     node.dataset.fsgTranslatedLanguage=lang;
     node.dataset.fsgTranslationStatus="machine-translated";
     translatedCount++;
    });
   }catch(error){
    group.forEach(node=>{
     node.dataset.fsgTranslationStatus="unavailable";
     node.title=copy[lang].unavailable;
     const marker=document.createElement("small");
     marker.className="fsg-machine-translation-label";
     marker.textContent=" · "+copy[lang].unavailableLabel;
     node.appendChild(marker);
    });
    failedCount+=group.length;
   }
  }
  return {status:failedCount?(translatedCount?"PARTIAL":"UNAVAILABLE"):"TRANSLATED",count:translatedCount,failed:failedCount};
 }
 async function refresh(){
  const lang=language();
  for(const node of nodes){if(node.isConnected===false)nodes.delete(node);}
  await translateElements(Array.from(nodes),lang);
 }
 document.getElementById("language")?.addEventListener("change",refresh);
 window.addEventListener("fsg:language-changed",refresh);
 window.FSGTextTranslation=Object.freeze({language,normalizeLanguage,translateElements,refresh});
})(window,document);
