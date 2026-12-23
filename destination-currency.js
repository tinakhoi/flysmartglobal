/* FLYSMARTGLOBAL destination currency reference.
 * Frankfurter provides free commercial-use reference rates without an API key.
 * Rates are estimates only: not live payment, remittance, bank, card or provider quotes.
 */
(function(){
"use strict";
const amount=document.getElementById("fsg-fx-amount");
const target=document.getElementById("fsg-fx-target");
const button=document.getElementById("fsg-fx-convert");
const result=document.getElementById("fsg-fx-result");
const source=document.getElementById("fsg-fx-source");
const lang=document.getElementById("language");
if(!amount||!target||!button||!result)return;
const text={
 en:{title:"Destination currency reference",intro:"Estimate local-currency amounts using published reference exchange rates. This is not a payment or money-transfer quote.",amount:"Amount",target:"Destination currency",convert:"Convert reference amount",choose:"Choose a destination currency to view an estimate.",loading:"Loading reference rate…",invalid:"Enter a valid positive amount.",same:"The source and destination currencies are the same.",unavailable:"A reference rate is not available for this currency pair right now. Try another currency later.",source:"Reference rates by Frankfurter. Rates may be delayed and are not provider checkout prices.",disclaimer:"Reference estimate",date:"Rate date"},
 es:{title:"Referencia de moneda del destino",intro:"Calcula un importe aproximado en moneda local usando tipos de cambio de referencia publicados. No es una cotización de pago ni de envío de dinero.",amount:"Importe",target:"Moneda del destino",convert:"Convertir importe de referencia",choose:"Elige una moneda de destino para ver una estimación.",loading:"Cargando tipo de referencia…",invalid:"Introduce un importe positivo válido.",same:"La moneda de origen y destino es la misma.",unavailable:"No hay un tipo de referencia disponible para este par ahora. Prueba otra moneda más tarde.",source:"Tipos de referencia de Frankfurter. Pueden tener retraso y no son precios de pago del proveedor.",disclaimer:"Estimación de referencia",date:"Fecha del tipo"},
 vi:{title:"Tỷ giá tham khảo tại điểm đến",intro:"Ước tính số tiền theo đồng tiền địa phương bằng tỷ giá tham khảo được công bố. Đây không phải báo giá thanh toán hoặc chuyển tiền.",amount:"Số tiền",target:"Đồng tiền tại điểm đến",convert:"Quy đổi số tiền tham khảo",choose:"Chọn đồng tiền điểm đến để xem số tiền ước tính.",loading:"Đang tải tỷ giá tham khảo…",invalid:"Vui lòng nhập số tiền dương hợp lệ.",same:"Đồng tiền nguồn và đồng tiền đích giống nhau.",unavailable:"Hiện chưa có tỷ giá tham khảo cho cặp tiền này. Hãy thử đồng tiền khác sau.",source:"Tỷ giá tham khảo từ Frankfurter. Tỷ giá có thể trễ và không phải giá thanh toán của nhà cung cấp.",disclaimer:"Ước tính tham khảo",date:"Ngày tỷ giá"}
};
const sourceCurrency={en:"USD",es:"MXN",vi:"VND"};
const cache=new Map();
function language(){return lang&&text[lang.value]?lang.value:"en";}
function setCopy(){const t=text[language()];const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};put("fsg-fx-title",t.title);put("fsg-fx-intro",t.intro);put("fsg-fx-amount-label",t.amount);put("fsg-fx-target-label",t.target);button.textContent=t.convert;source.textContent=t.source;if(!target.value)result.textContent=t.choose;}
function fmt(value,currency,locale){try{return new Intl.NumberFormat(locale,{style:"currency",currency,maximumFractionDigits:currency==="VND"||currency==="JPY"||currency==="KRW"?0:2}).format(value);}catch{return value.toLocaleString()+" "+currency;}}
async function convert(){
 const t=text[language()],n=Number(amount.value),to=target.value,from=sourceCurrency[language()];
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
if(lang)lang.addEventListener("change",setCopy);
setCopy();
})();
