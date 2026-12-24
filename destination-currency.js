/* FLYSMARTGLOBAL destination currency reference.
 * Frankfurter provides free commercial-use reference rates without an API key.
 * Rates are estimates only: not live payment, remittance, bank, card or provider quotes.
 */
(function(){
"use strict";
const amount=document.getElementById("fsg-fx-amount");
const fromSelect=document.getElementById("fsg-fx-source-currency");
const target=document.getElementById("fsg-fx-target");
const button=document.getElementById("fsg-fx-convert");
const result=document.getElementById("fsg-fx-result");
const source=document.getElementById("fsg-fx-source");
const lang=document.getElementById("language");
if(!amount||!target||!button||!result)return;
const text={
 en:{title:"Destination currency reference",intro:"Estimate local-currency amounts using published reference exchange rates. This is not a payment or money-transfer quote.",amount:"Amount",from:"Your currency",target:"Destination currency (auto-detected when recognized)",convert:"Convert reference amount",choose:"Choose a destination currency to view an estimate.",loading:"Loading reference rate…",invalid:"Enter a valid positive amount.",same:"The source and destination currencies are the same.",unavailable:"A reference rate is not available for this currency pair right now. Try another currency later.",source:"Reference rates by Frankfurter. Rates may be delayed and are not provider checkout prices.",disclaimer:"Reference estimate",date:"Rate date"},
 es:{title:"Referencia de moneda del destino",intro:"Calcula un importe aproximado en moneda local usando tipos de cambio de referencia publicados. No es una cotización de pago ni de envío de dinero.",amount:"Importe",from:"Tu moneda",target:"Moneda del destino (detección automática si se reconoce)",convert:"Convertir importe de referencia",choose:"Elige una moneda de destino para ver una estimación.",loading:"Cargando tipo de referencia…",invalid:"Introduce un importe positivo válido.",same:"La moneda de origen y destino es la misma.",unavailable:"No hay un tipo de referencia disponible para este par ahora. Prueba otra moneda más tarde.",source:"Tipos de referencia de Frankfurter. Pueden tener retraso y no son precios de pago del proveedor.",disclaimer:"Estimación de referencia",date:"Fecha del tipo"},
 vi:{title:"Tỷ giá tham khảo tại điểm đến",intro:"Ước tính số tiền theo đồng tiền địa phương bằng tỷ giá tham khảo được công bố. Đây không phải báo giá thanh toán hoặc chuyển tiền.",amount:"Số tiền",from:"Đồng tiền của bạn",target:"Đồng tiền điểm đến (tự nhận diện nếu xác định được)",convert:"Quy đổi số tiền tham khảo",choose:"Chọn đồng tiền điểm đến để xem số tiền ước tính.",loading:"Đang tải tỷ giá tham khảo…",invalid:"Vui lòng nhập số tiền dương hợp lệ.",same:"Đồng tiền nguồn và đồng tiền đích giống nhau.",unavailable:"Hiện chưa có tỷ giá tham khảo cho cặp tiền này. Hãy thử đồng tiền khác sau.",source:"Tỷ giá tham khảo từ Frankfurter. Tỷ giá có thể trễ và không phải giá thanh toán của nhà cung cấp.",disclaimer:"Ước tính tham khảo",date:"Ngày tỷ giá"}
};
const supportedCurrencies=["USD","MXN","VND","EUR","GBP","CAD","JPY","KRW","THB","SGD","AUD","NZD","CHF","INR","BRL","COP","ARS","IDR","AED","TRY","ZAR","DKK","NOK","SEK","PLN","CZK","HUF","ISK","RON","ILS","CNY","HKD","MYR","PHP"];
function localeCurrency(){const locale=(navigator.language||"en-US");const region=(locale.split("-")[1]||"US").toUpperCase();const map={US:"USD",MX:"MXN",VN:"VND",ES:"EUR",FR:"EUR",DE:"EUR",IT:"EUR",PT:"EUR",NL:"EUR",IE:"EUR",BE:"EUR",AT:"EUR",FI:"EUR",GR:"EUR",GB:"GBP",CA:"CAD",JP:"JPY",KR:"KRW",TH:"THB",SG:"SGD",AU:"AUD",NZ:"NZD",CH:"CHF",IN:"INR",BR:"BRL",CO:"COP",AR:"ARS",ID:"IDR",AE:"AED",TR:"TRY",ZA:"ZAR"};return map[region]||"USD";}
if(fromSelect&&supportedCurrencies.includes(localeCurrency()))fromSelect.value=localeCurrency();
const destinationCurrencies={
 MXN:["mexico","méxico","ciudad de mexico","ciudad de méxico","mexico city","cdmx","cancun","cancún","guadalajara","monterrey","playa del carmen","tulum"],
 USD:["united states","usa","u.s.","us","new york","los angeles","miami","san francisco","las vegas","orlando","chicago","hawaii"],
 VND:["vietnam","viet nam","việt nam","hanoi","ha noi","hà nội","ho chi minh city","ho chi minh","thanh pho ho chi minh","thành phố hồ chí minh","saigon","sài gòn","da nang","đà nẵng","hoi an","hội an"],
 EUR:["spain","españa","españa","madrid","barcelona","france","francia","paris","italy","italia","rome","roma","germany","alemania","berlin","portugal","lisbon","netherlands","amsterdam","greece","athens","ireland","dublin","austria","vienna","belgium","brussels"],
 GBP:["united kingdom","uk","great britain","england","london","manchester","edinburgh","scotland"],
 CAD:["canada","toronto","vancouver","montreal","montréal","calgary","ottawa"],
 JPY:["japan","japon","日本","tokyo","osaka","kyoto","okinawa"],
 KRW:["south korea","korea","corea del sur","seoul","busan"],
 THB:["thailand","tailandia","ประเทศไทย","bangkok","phuket","chiang mai","pattaya"],
 SGD:["singapore","singapur"],
 AUD:["australia","sydney","melbourne","brisbane","perth"],
 NZD:["new zealand","nueva zelanda","auckland","wellington"],
 CHF:["switzerland","suisse","suiza","schweiz","zurich","geneva","geneve"],
 INR:["india","indiа","mumbai","delhi","new delhi","goa","jaipur"],
 BRL:["brazil","brasil","sao paulo","são paulo","rio de janeiro"],
 COP:["colombia","colombia","bogota","bogotá","medellin","medellín","cartagena"],
 ARS:["argentina","buenos aires","mendoza","cordoba"],
 IDR:["indonesia","indonesia","bali","jakarta","ubud"],
 AED:["united arab emirates","uae","emiratos arabes unidos","dubai","abu dhabi"],
 TRY:["turkey","türkiye","turquia","istanbul","antalya","ankara"],
 ZAR:["south africa","sudafrica","south africa","cape town","johannesburg"]
};
function normalizeDestination(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();}
const countryCurrency={
 US:"USD",MX:"MXN",VN:"VND",JP:"JPY",KR:"KRW",TH:"THB",SG:"SGD",AU:"AUD",NZ:"NZD",CH:"CHF",IN:"INR",BR:"BRL",CO:"COP",AR:"ARS",ID:"IDR",AE:"AED",TR:"TRY",ZA:"ZAR",GB:"GBP",CA:"CAD",DK:"DKK",NO:"NOK",SE:"SEK",PL:"PLN",CZ:"CZK",HU:"HUF",IS:"ISK",RO:"RON",IL:"ILS",CN:"CNY",HK:"HKD",MY:"MYR",PH:"PHP",
 AT:"EUR",BE:"EUR",BG:"EUR",CY:"EUR",DE:"EUR",EE:"EUR",ES:"EUR",FI:"EUR",FR:"EUR",GR:"EUR",HR:"EUR",IE:"EUR",IT:"EUR",LT:"EUR",LU:"EUR",LV:"EUR",MC:"EUR",MT:"EUR",NL:"EUR",PT:"EUR",SI:"EUR",SK:"EUR"
};
function detectCurrency(destination,countryCode){
 const code=String(countryCode||"").trim().toUpperCase();
 if(countryCurrency[code]&&supportedCurrencies.includes(countryCurrency[code]))return countryCurrency[code];
 const normalized=normalizeDestination(destination);
 if(!normalized)return "";
 for(const [currency,aliases] of Object.entries(destinationCurrencies)){
  if(aliases.some(alias=>{const a=normalizeDestination(alias);return normalized===a||(" "+normalized+" ").includes(" "+a+" ");}))return currency;
 }
 return "";
}
const cache=new Map();
function language(){return lang&&text[lang.value]?lang.value:"en";}
function setCopy(){const t=text[language()];const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};put("fsg-fx-title",t.title);put("fsg-fx-intro",t.intro);put("fsg-fx-amount-label",t.amount);put("fsg-fx-source-label",t.from);put("fsg-fx-target-label",t.target);if(target.options&&target.options.length)target.options[0].textContent=t.choose;button.textContent=t.convert;source.textContent=t.source;if(!target.value)result.textContent=t.choose;}
function fmt(value,currency,locale){try{return new Intl.NumberFormat(locale,{style:"currency",currency,maximumFractionDigits:currency==="VND"||currency==="JPY"||currency==="KRW"?0:2}).format(value);}catch{return value.toLocaleString()+" "+currency;}}
async function convert(){
 const t=text[language()],n=Number(amount.value),to=target.value,from=fromSelect&&supportedCurrencies.includes(fromSelect.value)?fromSelect.value:localeCurrency();
 if(!Number.isFinite(n)||n<=0||n>1e12){result.textContent=t.invalid;return;}
 if(!to){result.textContent=t.choose;return;}
 if(to===from){result.textContent=t.same+" "+fmt(n,to,language()==="vi"?"vi-VN":language()==="es"?"es-MX":"en-US");return;}
 const key=from+"/"+to,now=Date.now(),saved=cache.get(key);
 result.textContent=t.loading;button.disabled=true;
 try{
  let rate=saved&&now-saved.savedAt<3600000?saved.data:null;
  if(!rate){
   const response=await fetch("https://api.frankfurter.dev/v2/rate/"+encodeURIComponent(from.toLowerCase())+"/"+encodeURIComponent(to.toLowerCase()),{headers:{Accept:"application/json"}});
   if(!response.ok)throw new Error("rate unavailable");
   rate=await response.json();
   if(!rate||!Number.isFinite(Number(rate.rate))||!rate.date)throw new Error("invalid rate");
   cache.set(key,{data:rate,savedAt:now});
  }
  const total=n*Number(rate.rate);
  const locale=language()==="vi"?"vi-VN":language()==="es"?"es-MX":"en-US";
  result.textContent=t.disclaimer+": "+fmt(n,from,locale)+" ≈ "+fmt(total,to,locale)+" · "+t.date+": "+rate.date;
 }catch{result.textContent=t.unavailable;}
 finally{button.disabled=false;}
}
button.addEventListener("click",convert);
if(fromSelect)fromSelect.addEventListener("change",()=>{result.textContent=text[language()].choose;});
if(lang)lang.addEventListener("change",setCopy);
target.addEventListener("change",()=>{target.dataset.manual="1";});
window.addEventListener("fsg:destination-selected",event=>{const detail=event.detail||{},detected=detectCurrency(detail.destination,detail.countryCode);if(detected){target.value=detected;delete target.dataset.manual;result.textContent=text[language()].choose;}else{target.value="";delete target.dataset.manual;result.textContent=text[language()].choose;}});
const sharedDestination=new URLSearchParams(location.search).get("destination");if(sharedDestination){const detected=detectCurrency(sharedDestination);if(detected)target.value=detected;}
setCopy();
})();
