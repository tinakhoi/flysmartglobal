/* FLYSMARTGLOBAL shared destination picker
 * Open-Meteo Geocoding API: city/country disambiguation for homepage discovery,
 * destination dashboard and Global Search. Location is never requested automatically.
 */
(function(){
"use strict";
const langEl=document.getElementById("language");
const mainInput=document.getElementById("fsg-dd-input");
const mainForm=document.getElementById("fsg-dd-form");
const dashboardInput=document.getElementById("fsg-ddash-query");
const dashboardForm=document.getElementById("fsg-ddash-form");
const globalInput=document.getElementById("fgGlobalSearchInput");
const globalResults=document.getElementById("fgSearchResults");
const globalPanel=document.getElementById("fgGlobalSearchPanel");
const globalClose=document.getElementById("fgSearchClose");
const globalButton=document.getElementById("fgGlobalSearchButton");
const states=new WeakMap();
const labels={
 en:{choose:"Choose a destination",searching:"Searching cities…",none:"No matching cities found. Try adding the country.",error:"Destination search is temporarily unavailable. Try again shortly.",city:"City",country:"Country",source:"Destination matches powered by Open-Meteo Geocoding.",global:"Destinations",select:"Select destination",noResults:"No matching destinations. Try another city or add its country.",globalError:"Destination search is temporarily unavailable. Please try again."},
 es:{choose:"Elige un destino",searching:"Buscando ciudades…",none:"No encontramos ciudades. Prueba a añadir el país.",error:"La búsqueda de destinos no está disponible temporalmente. Inténtalo de nuevo.",city:"Ciudad",country:"País",source:"Resultados de destinos de Open-Meteo Geocoding.",global:"Destinos",select:"Seleccionar destino",noResults:"No encontramos destinos. Prueba otra ciudad o añade el país.",globalError:"La búsqueda de destinos no está disponible. Inténtalo de nuevo."},
 vi:{choose:"Chọn điểm đến",searching:"Đang tìm thành phố…",none:"Không tìm thấy thành phố phù hợp. Hãy thêm tên quốc gia.",error:"Tìm kiếm điểm đến tạm thời chưa khả dụng. Vui lòng thử lại.",city:"Thành phố",country:"Quốc gia",source:"Kết quả điểm đến từ Open-Meteo Geocoding.",global:"Điểm đến",select:"Chọn điểm đến",noResults:"Không tìm thấy điểm đến. Hãy thử thành phố khác hoặc thêm tên quốc gia.",globalError:"Tìm kiếm điểm đến tạm thời không khả dụng. Vui lòng thử lại."}
};
const t=()=>labels[langEl&&labels[langEl.value]?langEl.value:"en"];
function normalize(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function placeLabel(place){if(place&&place.destination)return String(place.destination);return [place.name,place.admin1,place.country].filter((v,i,a)=>v&&a.indexOf(v)===i).join(", ");}
function placeDetails(place){return {destination:placeLabel(place),latitude:Number(place.latitude),longitude:Number(place.longitude),country:place.country||"",countryCode:place.country_code||"",admin1:place.admin1||"",timezone:place.timezone||"",source:"open-meteo-geocoding"};}
async function findPlaces(query,signal){
 const parts=String(query||"").split(",").map(v=>v.trim()).filter(Boolean);
 const name=parts[0]||String(query||"").trim();
 const language=langEl&&["en","es","vi"].includes(langEl.value)?langEl.value:"en";
 const url=new URL("https://geocoding-api.open-meteo.com/v1/search");
 url.search=new URLSearchParams({name,count:"8",language,format:"json"}).toString();
 const response=await fetch(url.toString(),{headers:{Accept:"application/json"},signal});
 if(!response.ok)throw new Error("Geocoding request failed");
 const data=await response.json();
 let places=Array.isArray(data.results)?data.results:[];
 if(parts.length>1){
  const qualifier=normalize(parts.slice(1).join(" "));
  const exact=places.filter(p=>normalize([p.admin1,p.country].filter(Boolean).join(" ")).includes(qualifier));
  places=exact;
 }
 return places.filter(p=>Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude)));
}
function addStyles(){
 if(document.getElementById("fsg-destination-picker-style"))return;
 const style=document.createElement("style");style.id="fsg-destination-picker-style";
 style.textContent=`
 .fsg-destination-suggestions{position:relative;z-index:20;margin:8px 0 0;padding:6px;border:1px solid #d7e2ef;border-radius:12px;background:#fff;box-shadow:0 12px 30px rgba(16,35,63,.12)}
 .fsg-destination-suggestions[hidden]{display:none}
 .fsg-destination-option{display:flex;width:100%;gap:10px;align-items:flex-start;padding:11px 12px;border:0;border-radius:8px;background:#fff;color:#17243a;text-align:left;cursor:pointer}
 .fsg-destination-option:hover,.fsg-destination-option[aria-selected="true"]{background:#edf5ff}
 .fsg-destination-option strong{display:block;font-size:14px;line-height:1.35}
 .fsg-destination-option small{display:block;margin-top:3px;color:#637187;font-size:12px}
 .fsg-destination-suggestion-note{padding:8px 10px;color:#64748b;font-size:11px;line-height:1.5}
 .fg-destination-results{margin-top:14px;padding-top:12px;border-top:1px solid #e5ebf3}
 .fg-destination-results h3{margin:0 0 8px;font-size:13px;color:#526477}
 .fg-destination-results .fsg-destination-option{border:1px solid #e2e8f0;margin:0 0 7px}
 `;
 document.head.appendChild(style);
}
function setupCombo(input,form,kind){
 if(!input||!form||states.has(input))return;
 const list=document.createElement("div");list.className="fsg-destination-suggestions";list.hidden=true;list.id="fsg-destination-list-"+kind;list.setAttribute("role","listbox");list.setAttribute("aria-live","polite");list.setAttribute("aria-atomic","true");
 form.insertAdjacentElement("afterend",list);
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-controls",list.id);input.setAttribute("aria-expanded","false");
 const state={list,items:[],active:-1,selected:null,timer:null,controller:null,query:"",busy:false};
 states.set(input,state);
 function hide(){list.hidden=true;input.setAttribute("aria-expanded","false");state.items=[];state.active=-1;}
 function message(message){list.replaceChildren();const note=document.createElement("div");note.className="fsg-destination-suggestion-note";note.textContent=message;list.appendChild(note);list.hidden=false;input.setAttribute("aria-expanded","true");}
 function choose(index){
  const place=state.items[index];if(!place)return;
  state.selected=place;input.value=placeLabel(place);hide();
  const detail=placeDetails(place);
  window.dispatchEvent(new CustomEvent("fsg:destination-picked",{detail}));
  if(kind==="global"){commitFromGlobal(detail);}
  else if(kind==="dashboard"){commitFromDashboard(detail);}
  else if(mainForm){mainForm.requestSubmit();}
 }
 function render(places){
  state.items=places;state.active=-1;list.replaceChildren();
  if(!places.length){message(t().none);return;}
  places.forEach((place,index)=>{
   const button=document.createElement("button");button.type="button";button.className="fsg-destination-option";button.setAttribute("role","option");button.setAttribute("aria-selected","false");
   const icon=document.createElement("span");icon.setAttribute("aria-hidden","true");icon.textContent="⌖";
   const copy=document.createElement("span");const name=document.createElement("strong");name.textContent=place.name||t().choose;
   const detail=document.createElement("small");detail.textContent=[place.admin1,place.country].filter(Boolean).join(" · ");
   copy.append(name,detail);button.append(icon,copy);
   button.addEventListener("mousedown",event=>event.preventDefault());
   button.addEventListener("click",()=>choose(index));list.appendChild(button);
  });
  const note=document.createElement("div");note.className="fsg-destination-suggestion-note";note.textContent=t().source;list.appendChild(note);
  list.hidden=false;input.setAttribute("aria-expanded","true");
 }
 async function search(query,immediate){
  const value=String(query||"").trim();state.query=value;
  if(state.timer)clearTimeout(state.timer);
  if(state.controller)state.controller.abort();
  if(value.length<2){hide();return;}
  const run=async()=>{
   state.controller=new AbortController();state.busy=true;message(t().searching);
   try{
    const places=await findPlaces(value,state.controller.signal);
    if(state.query!==value)return;
    render(places);
   }catch(error){if(error.name!=="AbortError"&&state.query===value)message(t().error);}
   finally{state.busy=false;}
  };
  if(immediate)await run();else state.timer=setTimeout(run,320);
 }
 input.addEventListener("input",()=>{
  state.selected=null;
  if(kind!=="global")window.dispatchEvent(new CustomEvent("fsg:destination-cleared",{detail:{source:kind}}));
  search(input.value,false);
 });
 input.addEventListener("keydown",event=>{
  if(list.hidden)return;
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();const max=state.items.length-1;if(max<0)return;
   state.active=event.key==="ArrowDown"?Math.min(max,state.active+1):Math.max(0,state.active<0?max:state.active-1);
   [...list.querySelectorAll('[role="option"]')].forEach((node,index)=>{node.setAttribute("aria-selected",String(index===state.active));});
  }else if(event.key==="Enter"&&state.active>=0){event.preventDefault();choose(state.active);}
  else if(event.key==="Escape"){hide();}
 });
 input.addEventListener("blur",()=>{setTimeout(()=>{if(!list.contains(document.activeElement))hide();},100);});
 form.addEventListener("submit",async event=>{
  if(state.selected&&normalize(input.value)===normalize(placeLabel(state.selected))){
   if(kind==="dashboard"){
    event.preventDefault();event.stopImmediatePropagation();
    commitFromDashboard(placeDetails(state.selected));
   }
   return;
  }
  event.preventDefault();event.stopImmediatePropagation();
  await search(input.value,true);
 },true);
 return {state,search,hide,choose};
}
function commitFromGlobal(detail){
 if(mainInput&&mainForm){mainInput.value=detail.destination;const main=states.get(mainInput);if(main)main.selected=detail;mainForm.requestSubmit();}
 if(globalClose&&globalPanel&&globalPanel.classList.contains("fg-open"))globalClose.click();
 else if(globalPanel){globalPanel.classList.remove("fg-open");globalPanel.setAttribute("aria-hidden","true");}
 if(globalInput)globalInput.value="";
 if(globalButton){globalButton.setAttribute("aria-expanded","false");globalButton.focus();}
 const section=document.getElementById("fsg-destination-discovery");
 if(section)section.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
function commitFromDashboard(detail){
 if(mainInput&&mainForm){mainInput.value=detail.destination;const main=states.get(mainInput);if(main)main.selected=detail;mainForm.requestSubmit();}
 else window.dispatchEvent(new CustomEvent("fsg:destination-selected",{detail}));
}
addStyles();
const mainCombo=setupCombo(mainInput,mainForm,"main");
const dashCombo=setupCombo(dashboardInput,dashboardForm,"dashboard");
const globalState={timer:null,controller:null,query:"",requestId:0};
function globalStatus(message){
 let status=globalResults.querySelector(".fg-destination-status");
 if(!status){status=document.createElement("div");status.className="fg-destination-status fsg-destination-suggestion-note";status.setAttribute("role","status");status.setAttribute("aria-live","polite");globalResults.appendChild(status);}
 status.textContent=message;
}
function renderGlobalPlaces(places){
 let section=globalResults.querySelector(".fg-destination-results");
 if(!section){section=document.createElement("section");section.className="fg-destination-results";section.setAttribute("role","group");globalResults.appendChild(section);}
 section.replaceChildren();
 const heading=document.createElement("h3");heading.textContent=t().global;section.appendChild(heading);
 places.slice(0,5).forEach(place=>{
  const button=document.createElement("button");button.type="button";button.className="fsg-destination-option";
  button.setAttribute("aria-label",t().select+": "+placeLabel(place));
  const copy=document.createElement("span"),strong=document.createElement("strong"),small=document.createElement("small");
  strong.textContent=placeLabel(place);small.textContent=t().select+" · "+(place.timezone||"");
  copy.append(strong,small);button.appendChild(copy);
  button.addEventListener("click",()=>{const detail=placeDetails(place);window.dispatchEvent(new CustomEvent("fsg:destination-picked",{detail}));commitFromGlobal(detail);});
  section.appendChild(button);
 });
 const note=document.createElement("div");note.className="fsg-destination-suggestion-note";note.textContent=t().source;section.appendChild(note);
}
if(globalInput&&globalResults){
 document.addEventListener("fsg:global-search-closed",()=>{
  const state=globalState;
  if(state.timer){clearTimeout(state.timer);state.timer=null;}
  if(state.controller){state.controller.abort();state.controller=null;}
  state.requestId++;state.query="";globalInput.value="";
  globalResults.querySelector(".fg-destination-results")?.remove();
  globalResults.querySelector(".fg-destination-status")?.remove();
 });
 globalInput.addEventListener("input",()=>{
  const state=globalState,value=globalInput.value.trim();
  if(state.timer)clearTimeout(state.timer);
  if(state.controller)state.controller.abort();
  state.requestId++;state.query=value;
  globalResults.querySelector(".fg-destination-results")?.remove();
  globalResults.querySelector(".fg-destination-status")?.remove();
  if(value.length<2)return;
  const requestId=state.requestId;
  globalStatus(t().searching);
  state.timer=setTimeout(async()=>{
   const controller=new AbortController();state.controller=controller;
   try{
    const places=await findPlaces(value,controller.signal);
    if(state.requestId!==requestId||state.query!==value)return;
    globalResults.querySelector(".fg-destination-status")?.remove();
    if(!places.length){globalStatus(t().noResults);return;}
    renderGlobalPlaces(places);
   }catch(error){
    if(error.name!=="AbortError"&&state.requestId===requestId&&state.query===value){
     globalResults.querySelector(".fg-destination-status")?.remove();globalStatus(t().globalError);
    }
   }
  },320);
 });
 globalInput.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"){
   const first=globalResults.querySelector(".fg-destination-results button");
   if(first){event.preventDefault();first.focus();}
  }
 });
}
if(langEl)langEl.addEventListener("change",()=>{
 [mainInput,dashboardInput,globalInput].filter(Boolean).forEach(input=>{const state=states.get(input);if(state&&state.list&&!state.list.hidden)state.list.querySelector(".fsg-destination-suggestion-note")?.replaceChildren(document.createTextNode(t().source));});
});
})();
