/* Privacy-minimal first-party affiliate click measurement for FLYSMARTGLOBAL.
   Records provider/category/language/page only; never records IP, personal details or booking data.
   Redirects are never delayed or rewritten. */
(function(){
"use strict";
if(window.__FSG_AFFILIATE_CLICK_TRACKER__)return;window.__FSG_AFFILIATE_CLICK_TRACKER__=true;
const lang=()=>{const v=document.getElementById("language")?.value||"en";return ["en","es","vi"].includes(v)?v:"en";};
const shortLinks={"airalo.tpo.li":"Airalo","airalo.com":"Airalo","kkday.tpo.li":"KKday","kkday.com":"KKday","klook.tpo.li":"Klook","klook.com":"Klook","tiqets.tpo.li":"Tiqets","tiqets.com":"Tiqets","localrent.tpo.li":"Localrent","localrent.com":"Localrent","kiwitaxi.tpo.li":"Kiwitaxi","kiwitaxi.com":"Kiwitaxi","aviasales.com":"Aviasales","jetradar.com":"Aviasales","agoda.com":"Agoda","booking.com":"Booking.com","hotels.com":"Hotels.com","trip.com":"Trip.com","visitorscoverage.com":"VisitorsCoverage","safetywing.com":"SafetyWing","insuremytrip.com":"InsureMyTrip"};
const categoryByProvider={Aviasales:"flights",Airalo:"esim","Airalo eSIM":"esim",KKday:"tours",Klook:"tours",Tiqets:"tours",Localrent:"cars",Kiwitaxi:"transfers",Agoda:"hotels","Booking.com":"hotels","Hotels.com":"hotels","Trip.com":"hotels",VisitorsCoverage:"insurance",SafetyWing:"insurance",InsureMyTrip:"insurance"};
function track(a){if(!a||a.dataset.fsgClickSent==="1")return;let provider=a.dataset.fsgProvider||"",category=a.dataset.fsgCategory||"";try{const u=new URL(a.href,location.href);if(!provider)provider=shortLinks[u.hostname.toLowerCase().replace("www.","")]||"";if(!provider)return;if(!category)category=categoryByProvider[provider]||"other";if(!categoryByProvider[provider])return;}catch{return;}
a.dataset.fsgClickSent="1";const params=new URLSearchParams(location.search);const clean=value=>String(value||"").normalize("NFKC").replace(/[^A-Za-z0-9._-]/g,"").slice(0,80);const payload={clickId:crypto.randomUUID(),provider,category,language:lang(),sourcePath:location.pathname.slice(0,180)||"/",campaign:clean(params.get("utm_campaign")||params.get("campaign")),utmSource:clean(params.get("utm_source")),utmMedium:clean(params.get("utm_medium"))};const body=new Blob([JSON.stringify(payload)],{type:"application/json"});try{if(navigator.sendBeacon&&navigator.sendBeacon("/api/affiliate/click",body))return;}catch{}
try{fetch("/api/affiliate/click",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"same-origin",keepalive:true}).catch(()=>{});}catch{}
}
document.addEventListener("click",e=>{const a=e.target?.closest?.("a[href]");if(a)track(a);},true);
})();
