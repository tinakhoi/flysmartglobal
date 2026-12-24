import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../destination-dashboard.js",import.meta.url),"utf8");

test("destination dashboard includes localized local-time and timezone labels",()=>{
 for(const token of ['localTime:"Destination local time"','localTime:"Hora local del destino"','localTime:"Giờ địa phương tại điểm đến"','timezone:"Time zone"','timezone:"Zona horaria"','timezone:"Múi giờ"'])assert.ok(source.includes(token),token);
});
test("destination local clock uses the API IANA timezone and refreshes without a new location request",()=>{
 for(const token of ['timezone:"auto"','data.timezone','timeZone:timezone','id="fsg-ddash-local-time"','setInterval(','60000','clearInterval(localClockTimer)'])assert.ok(source.includes(token),token);
});
test("destination weather remains opt-in and does not persist precise location",()=>{
 assert.match(source,/navigator\.geolocation\.getCurrentPosition/);
 assert.doesNotMatch(source,/navigator\.geolocation\.watchPosition/);
 assert.doesNotMatch(source,/localStorage|sessionStorage/);
 assert.match(source,/not saved by FLYSMARTGLOBAL|không lưu lại/);
});
test("Intl formats a city time using the selected IANA timezone",()=>{
 const instant=new Date("2026-12-24T12:00:00Z");
 const tokyo=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(instant);
 const mexico=new Intl.DateTimeFormat("en-US",{timeZone:"America/Mexico_City",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(instant);
 assert.notEqual(tokyo,mexico);
});
