(function(){"use strict";
const $=id=>document.getElementById(id),H="fsg.translator.history.v1",F="fsg.translator.favorites.v1";let stream=null,recognition=null,docText="";
const phrases=[["Where is the nearest airport?","¿Dónde está el aeropuerto más cercano?","Sân bay gần nhất ở đâu?"],["Please take me to this address.","Por favor, lléveme a esta dirección.","Vui lòng đưa tôi đến địa chỉ này."],["How much does it cost?","¿Cuánto cuesta?","Giá bao nhiêu?"],["I need help.","Necesito ayuda.","Tôi cần giúp đỡ."],["Where is the nearest hospital?","¿Dónde está el hospital más cercano?","Bệnh viện gần nhất ở đâu?"],["Could I have the menu, please?","¿Me puede traer el menú, por favor?","Vui lòng cho tôi xem thực đơn."],["I have a reservation.","Tengo una reserva.","Tôi đã đặt chỗ."]];
const fallbackLanguages=[{code:"en",name:"English"},{code:"es",name:"Spanish"},{code:"vi",name:"Vietnamese"}];
function read(k){try{return JSON.parse(localStorage.getItem(k)||"[]")}catch{return []}}
function fillLanguageSelect(select,languages,includeAuto,selected){if(!select)return;select.replaceChildren();if(includeAuto){const auto=document.createElement("option");auto.value="auto";auto.textContent="English assumed (choose source if different)";select.append(auto)}languages.forEach(item=>{const option=document.createElement("option");option.value=item.code;option.textContent=item.name;select.append(option)});if(selected&&Array.from(select.options).some(option=>option.value===selected))select.value=selected;else if(!includeAuto&&languages.some(item=>item.code==="es"))select.value="es";}
async function loadLanguages(){try{const response=await fetch("/api/translate/languages?target=en",{headers:{Accept:"application/json"},credentials:"same-origin",cache:"default",signal:AbortSignal.timeout(8000)}),data=await response.json().catch(()=>null);if(!response.ok||!data?.ok||!Array.isArray(data.languages)||data.languages.length<3)throw new Error(data?.error||"Language catalogue unavailable.");const languages=data.languages.filter(item=>item&&typeof item.code==="string"&&typeof item.name==="string");const source=$("source").value,target=$("target").value,voiceSource=$("voiceSource").value.split("-")[0],voiceTarget=$("voiceTarget").value.split("-")[0];fillLanguageSelect($("source"),languages,true,source);fillLanguageSelect($("target"),languages,false,target);fillLanguageSelect($("voiceSource"),languages,false,voiceSource);fillLanguageSelect($("voiceTarget"),languages,false,voiceTarget);status("textStatus","Cloudflare Workers AI language options loaded: "+languages.length+" languages. Online translation requires Internet.");}catch(error){fillLanguageSelect($("source"),fallbackLanguages,true,$("source").value);fillLanguageSelect($("target"),fallbackLanguages,false,$("target").value);fillLanguageSelect($("voiceSource"),fallbackLanguages,false,$("voiceSource").value.slice(0,2));fillLanguageSelect($("voiceTarget"),fallbackLanguages,false,$("voiceTarget").value);status("textStatus","Limited language fallback only. "+error.message,true);}}function write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}function status(id,msg,warn){$(id).textContent=msg;$(id).classList.toggle("warn",!!warn)}
function tab(name){document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===name)));document.querySelectorAll("[data-panel]").forEach(p=>p.classList.toggle("hidden",p.dataset.panel!==name));if(name==="history")renderLists()}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>tab(b.dataset.tab)));
async function translate(text,source,target){source=String(source||"auto").toLowerCase().split("-")[0];target=String(target||"").toLowerCase().split("-")[0];if(!navigator.onLine)throw Error("No Internet connection. Online translation is unavailable.");const r=await fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({texts:[text],sourceLanguage:source,targetLanguage:target})});const d=await r.json().catch(()=>null);if(!r.ok||!d?.ok||!d.translations?.[0]?.text)throw Error(d?.error||"Translation service unavailable.");return d.translations[0].text}
function addHistory(original,translated,source,target){const a=read(H);a.unshift({original,translated,source,target});write(H,a.slice(0,50))}
$("translate").onclick=async()=>{const text=$("sourceText").value.trim(),source=$("source").value,target=$("target").value;if(!text)return status("textStatus","Enter text to translate.",true);if(source===target)return status("textStatus","Choose different languages.",true);$("translate").disabled=true;status("textStatus","Translating online…");try{const out=await translate(text,source,target);$("translatedText").textContent=out;addHistory(text,out,source,target);status("textStatus","Online machine translation complete. Verify important travel/legal information.")}catch(e){status("textStatus",e.message,true)}finally{$("translate").disabled=false}};
$("swap").onclick=()=>{if($("source").value==="auto")return status("textStatus","Choose a source language before swapping.",true);const a=$("source").value;$("source").value=$("target").value;$("target").value=a;const old=$("sourceText").value;$("sourceText").value=$("translatedText").textContent;$("translatedText").textContent=old};
function refreshSpeakerVoices(){
 const select=$("voiceSpeaker");if(!select||!window.speechSynthesis)return;
 const code=String($("voiceTarget").value||"en").split("-")[0].toLowerCase(),voices=speechSynthesis.getVoices().filter(v=>String(v.lang||"").toLowerCase().split("-")[0]===code);
 const current=select.value;select.replaceChildren();const automatic=document.createElement("option");automatic.value="";automatic.textContent="Automatic matching voice";select.append(automatic);
 voices.forEach(v=>{const option=document.createElement("option");option.value=v.voiceURI;option.textContent=v.name+(v.localService?" · device voice":" · network voice");select.append(option)});
 if(voices.some(v=>v.voiceURI===current))select.value=current;
}
function speakText(text,language,statusId,onDone){
 if(!text)return;
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(statusId)status(statusId,"Speech playback is not supported in this browser.",true);return}
 const code=String(language||"en").split("-")[0].toLowerCase(),voices=speechSynthesis.getVoices().filter(v=>String(v.lang||"").toLowerCase().split("-")[0]===code),selected=$("voiceSpeaker")?.value,voice=voices.find(v=>v.voiceURI===selected)||voices.find(v=>v.localService)||voices[0]||null;
 const utterance=new SpeechSynthesisUtterance(text);utterance.lang=speechLocale(code);if(voice)utterance.voice=voice;
 utterance.onend=()=>{if(onDone)onDone()};
 utterance.onerror=()=>{if(statusId)status(statusId,"Speaker playback failed. Check the device's installed voice data.",true)};
 if(statusId)status(statusId,voice?(voice.localService?"Speaking with an installed device voice.":"Speaking with a network voice; offline playback is not guaranteed."):"Using the browser's default speaker voice.");
 speechSynthesis.cancel();speechSynthesis.speak(utterance);
}
$("speak").onclick=()=>{const t=$("translatedText").textContent;if(!t||t==="Your translation will appear here.")return;speakText(t,$("target").value,"textStatus")};
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("translatedText").textContent);status("textStatus","Copied.")}catch{status("textStatus","Clipboard unavailable.",true)}};
$("save").onclick=()=>{const original=$("sourceText").value.trim(),translated=$("translatedText").textContent;if(!original||!translated||translated==="Your translation will appear here.")return;const a=read(F);a.unshift({original,translated,source:$("source").value,target:$("target").value});write(F,a.slice(0,100));status("textStatus","Saved on this device.")};
function renderLists(){[[H,"historyList"],[F,"favoriteList"]].forEach(([key,id])=>{const root=$(id);root.replaceChildren();read(key).forEach(item=>{const row=document.createElement("div");row.className="history-item";const t=document.createElement("div"),b=document.createElement("strong"),s=document.createElement("small");b.textContent=item.original;s.textContent=item.translated;t.append(b,s);const use=document.createElement("button");use.className="btn";use.textContent="Use";use.onclick=()=>{$("sourceText").value=item.original;$("source").value=item.source;$("target").value=item.target;tab("text")};row.append(t,use);root.append(row)});if(!root.children.length)root.textContent="Nothing saved yet."})}
$("clearHistory").onclick=()=>{write(H,[]);renderLists()};$("clearFavorites").onclick=()=>{write(F,[]);renderLists()};
function renderPhrases(){phrases.forEach(p=>{const row=document.createElement("div");row.className="phrase";const t=document.createElement("div"),b=document.createElement("strong"),s=document.createElement("small"),v=document.createElement("small");b.textContent=p[0];s.textContent="ES · "+p[1];v.textContent="VI · "+p[2];t.append(b,s,v);const save=document.createElement("button");save.className="btn";save.textContent="Save ES";save.onclick=()=>{const a=read(F);a.unshift({original:p[0],translated:p[1],source:"en",target:"es"});write(F,a.slice(0,100))};const speak=document.createElement("button");speak.className="btn";speak.textContent="Listen ES";speak.onclick=()=>{if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;const u=new SpeechSynthesisUtterance(p[1]);u.lang="es-ES";speechSynthesis.speak(u)};const actions=document.createElement("div");actions.append(save,speak);row.append(t,actions);$("phrases").append(row)})}
function speechLocale(code){return ({en:"en-US",es:"es-ES",vi:"vi-VN",zh:"zh-CN",pt:"pt-BR",fr:"fr-FR",de:"de-DE",ja:"ja-JP",ko:"ko-KR",it:"it-IT",ru:"ru-RU",ar:"ar-SA",hi:"hi-IN",id:"id-ID",th:"th-TH",nl:"nl-NL",sv:"sv-SE",da:"da-DK",fi:"fi-FI",no:"nb-NO",pl:"pl-PL",tr:"tr-TR",uk:"uk-UA"})[code]||code;}
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
$("listen").onclick=()=>{if(!SR)return status("voiceStatus","Speech recognition unsupported in this browser.",true);if(!navigator.onLine)return status("voiceStatus","Speech recognition may require Internet; this is not offline.",true);try{recognition=new SR();recognition.lang=speechLocale($("voiceSource").value);recognition.continuous=false;recognition.interimResults=false;recognition.onresult=async e=>{const text=e.results[0][0].transcript;$("recognized").textContent=text;try{$("voiceResult").textContent=await translate(text,$("voiceSource").value,$("voiceTarget").value);status("voiceStatus","Speech translated online.")}catch(err){status("voiceStatus",err.message,true)}};recognition.onerror=e=>status("voiceStatus","Speech recognition error: "+e.error,true);recognition.start();status("voiceStatus","Listening…")}catch(e){status("voiceStatus",e.message,true)}};
$("stopListen").onclick=()=>{recognition?.stop();status("voiceStatus","Stopped listening.")};
$("voiceSpeak").onclick=()=>speakText($("voiceResult").textContent,$("voiceTarget").value,"voiceStatus");
$("stopSpeaker").onclick=()=>{if(window.speechSynthesis)speechSynthesis.cancel();status("voiceStatus","Speaker stopped.")};
if(window.speechSynthesis){speechSynthesis.onvoiceschanged=refreshSpeakerVoices;refreshSpeakerVoices()}
$("voiceTarget").addEventListener("change",refreshSpeakerVoices);
let liveConversation=false,conversationRecognition=null;
function stopLiveConversation(message="Conversation stopped."){
 liveConversation=false;try{conversationRecognition?.stop()}catch{}conversationRecognition=null;
 if(window.speechSynthesis)speechSynthesis.cancel();status("conversationStatus",message);
}
function listenConversationTurn(){
 if(!liveConversation)return;
 if(!SR){stopLiveConversation("This browser does not support speech recognition.");return}
 if(!navigator.onLine){stopLiveConversation("Internet is unavailable. Browser speech recognition is not guaranteed offline.");return}
 try{
  conversationRecognition=new SR();conversationRecognition.lang=speechLocale($("voiceSource").value);conversationRecognition.continuous=false;conversationRecognition.interimResults=true;
  conversationRecognition.onstart=()=>status("conversationStatus","Listening in "+$("voiceSource").selectedOptions[0].text+"…");
  conversationRecognition.onresult=async event=>{
   let transcript="";for(let i=event.resultIndex;i<event.results.length;i++){transcript+=event.results[i][0].transcript}
   $("conversationTranscript").textContent=transcript;
   if(!event.results[event.results.length-1].isFinal)return;
   const from=$("voiceSource").value,to=$("voiceTarget").value;status("conversationStatus","Translating "+from+" → "+to+"…");
   try{
    const translated=await translate(transcript,from,to);$("conversationTranslation").textContent=translated;addHistory(transcript,translated,from,to);
    speakText(translated,to,"conversationStatus",()=>{
     if(!liveConversation)return;
     const oldFrom=$("voiceSource").value;$("voiceSource").value=$("voiceTarget").value;$("voiceTarget").value=oldFrom;refreshSpeakerVoices();
     setTimeout(listenConversationTurn,350);
    });
   }catch(error){stopLiveConversation(error.message)}
  };
  conversationRecognition.onerror=event=>stopLiveConversation("Speech recognition error: "+event.error+". Browser recognition may require a network service.");
  conversationRecognition.onend=()=>{if(liveConversation&&$("conversationStatus").textContent.startsWith("Listening"))status("conversationStatus","No complete speech was captured. Tap Start again to retry.",true)};
  conversationRecognition.start();
 }catch(error){stopLiveConversation(error.message)}
}
$("conversationStart").onclick=()=>{if(liveConversation)return;liveConversation=true;$("conversationTranscript").textContent="";$("conversationTranslation").textContent="";listenConversationTurn()};
$("conversationStop").onclick=()=>stopLiveConversation();

async function ocr(src){if(!("TextDetector"in window))return status("cameraStatus","This browser lacks the experimental TextDetector API; OCR unavailable.",true);try{const rows=await new TextDetector().detect(src),text=rows.map(x=>x.rawValue).filter(Boolean).join("\n");$("ocrText").textContent=text||"No readable text found.";status("cameraStatus","Browser OCR finished. Check for recognition errors.")}catch(e){status("cameraStatus",e.message,true)}}
function stopCamera(){if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}const video=$("camera");if(video){video.pause();video.srcObject=null;video.classList.add("hidden")}status("cameraStatus","Camera stopped. Camera tracks have been released.")}
$("startCamera").onclick=async()=>{if(!navigator.mediaDevices?.getUserMedia)return status("cameraStatus","Camera API unsupported.",true);stopCamera();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});$("camera").srcObject=stream;$("camera").classList.remove("hidden");status("cameraStatus","Camera active. Press Stop camera when finished.")}catch(e){status("cameraStatus","Camera permission/device error: "+e.message,true)}};
$("stopCamera").onclick=stopCamera;
$("capture").onclick=()=>{const v=$("camera"),c=$("snapshot");if(!stream||!v.videoWidth)return status("cameraStatus","Open camera first.",true);c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);ocr(c)};
$("photo").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith("image/")||f.size>10*1024*1024){status("cameraStatus","Choose a supported image under 10 MB.",true);e.target.value="";return}try{const img=await createImageBitmap(f);await ocr(img);img.close()}catch(err){status("cameraStatus",err.message,true)}};
$("translateOcr").onclick=async()=>{const t=$("ocrText").textContent.trim();if(!t)return status("cameraStatus","Recognize text first.",true);$("sourceText").value=t;tab("text");$("translate").click()};
$("documentFile").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>1000000)return status("documentStatus","File exceeds 1 MB.",true);docText=await f.text();$("documentResult").textContent=docText;status("documentStatus","Text file loaded locally.")};
$("translateDocument").onclick=async()=>{if(!docText)return status("documentStatus","Choose a .txt file first.",true);if(docText.length>3000)return status("documentStatus","Limit is 3,000 characters per request; split the file.",true);try{$("documentResult").textContent=await translate(docText,"auto",$("target").value);status("documentStatus","Translated online.")}catch(e){status("documentStatus",e.message,true)}};
$("downloadDocument").onclick=()=>{const u=URL.createObjectURL(new Blob([$("documentResult").textContent],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="flysmartglobal-translated.txt";a.click();URL.revokeObjectURL(u)};
window.addEventListener("pagehide",()=>{stopCamera();recognition?.stop();stopLiveConversation("Page closed.")});renderPhrases();renderLists();loadLanguages();
})();