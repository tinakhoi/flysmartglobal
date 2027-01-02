import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source=await readFile(new URL("../fsg-form-translation.js",import.meta.url),"utf8");
function makeElement(tag,attrs={},text="",owner=null){
 const values=new Map(Object.entries(attrs));
 let textValue=text;
 const el={
  nodeType:1,tagName:tag.toUpperCase(),dataset:{},isConnected:true,
  value:attrs.value||"",
  hasAttribute(name){return values.has(name);},
  getAttribute(name){return values.has(name)?values.get(name):null;},
  setAttribute(name,value){values.set(name,String(value));},
  matches(selector){
   if(selector.startsWith('input[type="submit"]'))return this.tagName==="INPUT"&&["submit","button","reset"].includes(String(values.get("type")||"").toLowerCase());
   return this.tagName==="OPTION"||["placeholder","title","aria-label","aria-description","aria-placeholder","aria-valuetext","data-placeholder","alt"].some(name=>values.has(name))||
    (this.tagName==="INPUT"&&["submit","button","reset"].includes(String(values.get("type")||"").toLowerCase()));
  },
  closest(selector){
   if(selector.includes("script,style")&&this.tagName==="TEXTAREA"&&selector.includes(",textarea,"))return this;
   if(selector.includes("data-fsg-manual-locales"))return owner||(values.has("data-fsg-manual-locales")?this:null);
   if(selector.includes("data-no-translate"))return values.has("data-no-translate")?this:null;
   return null;
  }
 };
 Object.defineProperty(el,"textContent",{get(){return textValue;},set(value){textValue=String(value);}});
 return el;
}
function runtime(locale,elements){
 const calls=[];
 const select={value:locale,addEventListener(){}};
 const body={nodeType:1,isConnected:true,matches(){return false;},querySelectorAll(){return elements;}};
 const document={readyState:"loading",body,documentElement:{lang:"en",dataset:{}},getElementById(id){return id==="language"?select:null;},addEventListener(){}};
 const window={FSG_ROUTE_LOCALE:locale,FSG_CONTENT_LANGUAGE:"en",addEventListener(){},FSGTranslationTransport:{async request(payload){calls.push(payload);return {ok:true,async json(){return {ok:true,translations:payload.texts.map(text=>({text:"translated:"+text}))};}};}}};
 vm.runInNewContext(source,{window,document,console,Set,Map,WeakMap,Promise,Array,String,Object,Number,Math});
 return {api:window.FSGFormTranslation,calls,body};
}

test("12 non-native locales translate form placeholders, accessible labels, image alt text, options and submit values",async()=>{
 for(const locale of ["de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]){
  const input=makeElement("input",{type:"text",placeholder:"Search flights","aria-label":"Flight search","aria-description":"Enter a route","data-placeholder":"Choose a city",title:"Search"});
  const option=makeElement("option",{},"One way");
  const image=makeElement("img",{alt:"Airport terminal"});
  const submit=makeElement("input",{type:"submit",value:"Search"});
  const privateInput=makeElement("input",{type:"text",value:"traveler@example.com"});
  const app=runtime(locale,[input,option,image,submit,privateInput]);
  const result=await app.api.refresh(app.body,locale);
  assert.equal(result.status,"TRANSLATED",locale);
  assert.equal(input.getAttribute("placeholder"),"translated:Search flights",locale);
  assert.equal(input.getAttribute("aria-label"),"translated:Flight search",locale);
  assert.equal(input.getAttribute("aria-description"),"translated:Enter a route",locale);
  assert.equal(input.getAttribute("data-placeholder"),"translated:Choose a city",locale);
  assert.equal(input.getAttribute("title"),"translated:Search",locale);
  assert.equal(option.textContent,"translated:One way",locale);
  assert.equal(image.getAttribute("alt"),"translated:Airport terminal",locale);
  assert.equal(submit.value,"translated:Search",locale);
  assert.equal(privateInput.value,"traveler@example.com","User-entered input values must never be translated.");
  assert.equal(app.calls[0].targetLanguage,locale);
  assert.equal(app.calls[0].sourceLanguage,"en");
 }
});

test("textarea placeholders are localized while user-entered multiline text remains unchanged",async()=>{
 const textarea=makeElement("textarea",{placeholder:"Describe your travel requirements","aria-label":"Additional information"});
 textarea.value="Keep this private text unchanged";
 const app=runtime("de",[textarea]);
 const result=await app.api.refresh(app.body,"de");
 assert.equal(result.status,"TRANSLATED");
 assert.equal(textarea.getAttribute("placeholder"),"translated:Describe your travel requirements");
 assert.equal(textarea.getAttribute("aria-label"),"translated:Additional information");
 assert.equal(textarea.value,"Keep this private text unchanged","Textarea values must never be translated or overwritten.");
});

test("EN/ES/VI remain on native dictionaries and are not sent to the machine translator",async()=>{
 const input=makeElement("input",{type:"text",placeholder:"Buscar vuelos","data-fsg-i18n-placeholder":"searchFlights"});
 const option=makeElement("option",{},"Solo ida");
 for(const locale of ["en","es","vi"]){
  const app=runtime(locale,[input,option]);
  const result=await app.api.refresh(app.body,locale);
  assert.equal(result.status,"NATIVE",locale);
  assert.equal(app.calls.length,0,locale);
 }
 assert.equal(input.getAttribute("placeholder"),"Buscar vuelos");
 assert.equal(option.textContent,"Solo ida");
});

test("switching from a machine-translated locale restores native dictionary attributes",async()=>{
 const input=makeElement("input",{type:"text",placeholder:"Search flights","data-fsg-i18n-placeholder":"searchFlights"});
 const app=runtime("de",[input]);
 await app.api.refresh(app.body,"de");
 assert.equal(input.getAttribute("placeholder"),"translated:Search flights");
 input.setAttribute("placeholder","Buscar vuelos");
 const result=await app.api.refresh(app.body,"es");
 assert.equal(result.status,"NATIVE");
 assert.equal(input.getAttribute("placeholder"),"Buscar vuelos","FSGI18N dictionary output must not be overwritten by the original English value.");
});

test("manual EN/ES/VI profile controls are preserved while other locales can translate them",async()=>{
 const panel=makeElement("section",{"data-fsg-manual-locales":"en,es,vi"});
 const input=makeElement("input",{type:"text",placeholder:"Nacionalidad del pasaporte"},"",panel);
 const es=runtime("es",[input]);
 await es.api.refresh(es.body,"es");
 assert.equal(es.calls.length,0);
 assert.equal(input.getAttribute("placeholder"),"Nacionalidad del pasaporte");
 const de=runtime("de",[input]);
 await de.api.refresh(de.body,"de");
 assert.equal(input.getAttribute("placeholder"),"translated:Nacionalidad del pasaporte");
});

test("the shared runtime is wired into every localized Pages response",async()=>{
 const [worker,registry]=await Promise.all([
  readFile(new URL("../_worker.js",import.meta.url),"utf8"),
  readFile(new URL("../config/platform-module-registry.json",import.meta.url),"utf8")
 ]);
 assert.match(worker,/fsg-form-translation\.js/);
 assert.match(registry,/fsg-form-translation\.js/);
});
