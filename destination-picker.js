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
 en:{choose:"Choose a destination",searching:"Searching cities…",none:"No matching cities found. Try adding the country.",error:"Destination search is temporarily unavailable. Try again shortly.",city:"City",country:"Country",source:"Destination matches powered by Open-Meteo Geocoding.",global:"Destinations",select:"Select destination",globalSearching:"Searching destinations…",globalNone:"No destinations found. Try another name.",globalError:"Destination search is temporarily unavailable. Try again shortly."},
 es:{choose:"Elige un destino",searching:"Buscando ciudades…",none:"No encontramos ciudades. Prueba a añadir el país.",error:"La búsqueda de destinos no está disponible temporalmente. Inténtalo de nuevo.",city:"Ciudad",country:"País",source:"Resultados de destinos de Open-Meteo Geocoding.",global:"Destinos",select:"Seleccionar destino",globalSearching:"Buscando destinos…",globalNone:"No se encontraron destinos. Prueba con otro nombre.",globalError:"La búsqueda de destinos no está disponible temporalmente. Inténtalo de nuevo."},
 vi:{choose:"Chọn điểm đến",searching:"Đang tìm thành phố…",none:"Không tìm thấy thành phố phù hợp. Hãy thêm tên quốc gia.",error:"Tìm kiếm điểm đến tạm thời chưa khả dụng. Vui lòng thử lại.",city:"Thành phố",country:"Quốc gia",source:"Kết quả điểm đến từ Open-Meteo Geocoding.",global:"Điểm đến",select:"Chọn điểm đến",globalSearching:"Đang tìm điểm đến…",globalNone:"Không tìm thấy điểm đến. Hãy thử tên khác.",globalError:"Tìm kiếm điểm đến tạm thời chưa khả dụng. Vui lòng thử lại."}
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
  if(exact.length)places=exact;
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
 const list=document.createElement("div");list.className="fsg-destination-suggestions";list.hidden=true;list.id="fsg-destination-list-"+kind;list.setAttribute("role","listbox");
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
  if(state.selected&&normalize(input.value)===normalize(placeLabel(state.selected)))return;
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
const globalState={timer:null,controller:null,query:"",items:[],active:-1};
if(globalInput&&globalResults){
 const listId="fg-destination-global-options";
 globalInput.setAttribute("role","combobox");
 globalInput.setAttribute("aria-autocomplete","list");
 globalInput.setAttribute("aria-controls",listId);
 globalInput.setAttribute("aria-expanded","false");
 function removeGlobalResults(){
  globalResults.querySelector(".fg-destination-results")?.remove();
  globalState.items=[];globalState.active=-1;
  globalInput.setAttribute("aria-expanded","false");
  globalInput.removeAttribute("aria-activedescendant");
 }
 function globalStatus(message){
  let section=globalResults.querySelector(".fg-destination-results");
  if(!section){section=document.createElement("section");section.className="fg-destination-results";globalResults.appendChild(section);}
  section.setAttribute("aria-label",t().global);
  section.replaceChildren();
  const status=document.createElement("div");status.className="fsg-destination-suggestion-note";
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.textContent=message;
  section.appendChild(status);globalInput.setAttribute("aria-expanded","false");
  globalInput.removeAttribute("aria-activedescendant");
 }
 function chooseGlobal(index){
  const place=globalState.items[index];if(!place)return;
  const detail=placeDetails(place);
  window.dispatchEvent(new CustomEvent("fsg:destination-picked",{detail}));
  commitFromGlobal(detail);
  removeGlobalResults();
 }
 function renderGlobalPlaces(places){
  globalState.items=places.slice(0,5);globalState.active=-1;
  let section=globalResults.querySelector(".fg-destination-results");
  if(!section){section=document.createElement("section");section.className="fg-destination-results";globalResults.appendChild(section);}
  section.setAttribute("aria-label",t().global);section.replaceChildren();
  const heading=document.createElement("h3");heading.textContent=t().global;section.appendChild(heading);
  const list=document.createElement("div");list.id=listId;list.setAttribute("role","listbox");list.setAttribute("aria-label",t().global);section.appendChild(list);
  globalState.items.forEach((place,index)=>{
   const button=document.createElement("button");button.type="button";button.className="fsg-destination-option";
   button.id="fg-destination-global-option-"+index;button.setAttribute("role","option");button.setAttribute("aria-selected","false");
   const copy=document.createElement("span");const strong=document.createElement("strong");strong.textContent=placeLabel(place);
   const small=document.createElement("small");small.textContent=t().select+" · "+(place.timezone||"");
   copy.append(strong,small);button.appendChild(copy);
   button.addEventListener("mousedown",event=>event.preventDefault());
   button.addEventListener("click",()=>chooseGlobal(index));
   list.appendChild(button);
  });
  const note=document.createElement("div");note.className="fsg-destination-suggestion-note";note.textContent=t().source;section.appendChild(note);
  globalInput.setAttribute("aria-expanded","true");
 }
 document.addEventListener("fsg:global-search-closed",()=>{
  globalState.query="";
  if(globalState.timer){clearTimeout(globalState.timer);globalState.timer=null;}
  if(globalState.controller){globalState.controller.abort();globalState.controller=null;}
  globalInput.value="";
  removeGlobalResults();
 });
 globalInput.addEventListener("input",()=>{
  const value=globalInput.value.trim(),state=globalState;
  state.query=value;
  if(state.timer){clearTimeout(state.timer);state.timer=null;}
  if(state.controller){state.controller.abort();state.controller=null;}
  removeGlobalResults();
  if(value.length<2)return;
  globalStatus(t().globalSearching);
  state.timer=setTimeout(async()=>{
   state.timer=null;const controller=new AbortController();state.controller=controller;
   try{
    const places=await findPlaces(value,controller.signal);
    if(state.query!==value||controller.signal.aborted)return;
    if(!places.length)globalStatus(t().globalNone);
    else renderGlobalPlaces(places);
   }catch(error){
    if(error.name!=="AbortError"&&state.query===value&&!controller.signal.aborted)globalStatus(t().globalError);
   }finally{
    if(state.controller===controller)state.controller=null;
   }
  },320);
 });
 globalInput.addEventListener("keydown",event=>{
  if(!globalState.items.length)return;
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();
   const last=globalState.items.length-1;
   globalState.active=event.key==="ArrowDown"?Math.min(last,globalState.active+1):Math.max(0,globalState.active<0?last:globalState.active-1);
   globalState.items.forEach((place,index)=>{
    const option=document.getElementById("fg-destination-global-option-"+index);if(!option)return;
    const active=index===globalState.active;option.setAttribute("aria-selected",String(active));
   });
   globalInput.setAttribute("aria-activedescendant","fg-destination-global-option-"+globalState.active);
  }else if(event.key==="Enter"&&globalState.active>=0){
   event.preventDefault();chooseGlobal(globalState.active);
  }
 });
}
if(langEl)langEl.addEventListener("change",()=>{
 [mainInput,dashboardInput,globalInput].filter(Boolean).forEach(input=>{const state=states.get(input);if(state&&state.list&&!state.list.hidden)state.list.querySelector(".fsg-destination-suggestion-note")?.replaceChildren(document.createTextNode(t().source));});
});
})();
