import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source=readFileSync(new URL("../fsg-text-translation.js",import.meta.url),"utf8");
const locales=["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];

function boot(locale,responseFactory){
 const listeners={};
 const select={value:locale,addEventListener(type,fn){listeners[type]=fn;}};
 const document={documentElement:{lang:"en",dataset:{}},getElementById(id){return id==="language"?select:null;},createElement(){return {className:"",textContent:""};}};
 const calls=[];
 let now=100000;
 const window={FSG_ROUTE_LOCALE:locale,localStorage:{getItem(){return locale;}},addEventListener(type,fn){listeners[type]=fn;}};
 const fetch=async(url,options)=>{const payload=JSON.parse(options.body);calls.push({url,body:payload});if(responseFactory)return responseFactory(payload);return {ok:true,status:200,headers:{get(){return null;}},clone(){return this;},async json(){return {ok:true,translations:payload.texts.map(text=>({text:"translated:"+text}))};}};};
 runInNewContext(source,{window,document,fetch,console,Date:{now(){return now;}}});
 return {window,document,calls,advance(ms){now+=ms;}};
}
function node(text){
 return {nodeType:1,isConnected:true,textContent:text,title:"",dataset:{},appendChild(child){this.marker=child;}};
}

test("translation client recognizes every locale exposed by the 15-language selector",()=>{
 for(const locale of locales){
  const app=boot(locale);
  assert.equal(app.window.FSGTextTranslation.language(),locale,locale+" must not silently fall back to English");
 }
});

test("all non-English locales are sent to the Workers AI translation endpoint",async()=>{
 for(const locale of locales.filter(code=>code!=="en")){
  const app=boot(locale),item=node("Book a flight");
  const result=await app.window.FSGTextTranslation.translateElements([item]);
  assert.equal(app.calls.length,1,locale+" should invoke the translation API");
  assert.equal(app.calls[0].url,"/api/translate");
  assert.equal(app.calls[0].body.targetLanguage,locale);
  assert.equal(item.textContent,"translated:Book a flight");
  assert.equal(item.dataset.fsgTranslatedLanguage,locale);
  assert.equal(result.status,"TRANSLATED");
 }
});

test("incomplete or blank translation batches are rejected before any node is changed",async()=>{
 for(const translations of [[{text:"translated:first"}],[{text:"translated:first"},{text:"   "} ]]){
  const app=boot("vi",()=>({ok:true,status:200,headers:{get(){return null;}},clone(){return this;},async json(){return {ok:true,translations};}}));
  const first=node("First original"),second=node("Second original");
  const result=await app.window.FSGTextTranslation.translateElements([first,second]);
  assert.equal(first.textContent,"First original","A partial response must not mutate the first node.");
  assert.equal(second.textContent,"Second original","A partial response must not mutate the second node.");
  assert.equal(first.dataset.fsgTranslatedLanguage,undefined);
  assert.equal(second.dataset.fsgTranslatedLanguage,undefined);
  assert.equal(first.dataset.fsgTranslationStatus,"unavailable");
  assert.equal(second.dataset.fsgTranslationStatus,"unavailable");
  assert.equal(result.status,"UNAVAILABLE");
  assert.equal(result.count,0);
  assert.equal(result.failed,2);
 }
});

test("English restores the original text without making a translation request",async()=>{
 const app=boot("en"),item=node("Original text");
 item.dataset.fsgOriginalText="Original text";
 item.dataset.fsgTranslatedLanguage="vi";
 item.textContent="Văn bản đã dịch";
 const result=await app.window.FSGTextTranslation.translateElements([item]);
 assert.equal(item.textContent,"Original text");
 assert.equal(item.dataset.fsgTranslationStatus,"original");
 assert.equal(app.calls.length,0);
 assert.equal(result.status,"ORIGINAL");
});

test("source language remains the original page language after switching between translated locales",async()=>{
 const app=boot("es"),first=node("Original English text");
 await app.window.FSGTextTranslation.translateElements([first],"es");
 app.document.documentElement.lang="es";
 app.advance(5100);
 const second=node("Another original English sentence");
 await app.window.FSGTextTranslation.translateElements([second],"vi");
 assert.equal(app.calls[0].body.sourceLanguage,"en");
 assert.equal(app.calls[1].body.sourceLanguage,"en","A previous target locale must never become the source language for original page text.");
 assert.equal(app.calls[1].body.targetLanguage,"vi");
});

test("page-wide localization is bootstrapped and observes dynamic content",()=>{
 assert.match(source,/function collectTextNodes\(root\)/,"The client must discover real page text, not only caller-supplied widgets");
 assert.match(source,/function sourceLanguage\(\)/,"Translation requests must use the actual page content language.");
 assert.doesNotMatch(source,/sourceLanguage:"auto"/,"Do not silently force non-English source content through the English assumption.");
 assert.match(source,/new MutationObserver\(/,"Newly rendered content must enter the translation queue");
 assert.match(source,/document\.documentElement\.dir=lang==="ar"\?"rtl":"ltr"/,"Arabic translation must apply RTL direction");
 assert.match(source,/fsgTranslationStatus=result\.status\.toLowerCase\(\)/,"The page must expose whether real translation completed");
 assert.match(source,/parent\.closest\("\[data-fsg-i18n\]"\)/,"Native dictionary-managed text must remain untouched in EN/ES/VI.");
 assert.match(source,/data-fsg-manual-locales/,"Modules with native EN/ES/VI dictionaries must not be machine-overwritten.");
});
