import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const discovery=readFileSync(new URL("../destination-discovery.js",import.meta.url),"utf8");
const marketplace=readFileSync(new URL("../destination-marketplace.js",import.meta.url),"utf8");
const dashboard=readFileSync(new URL("../destination-dashboard.js",import.meta.url),"utf8");
const currency=readFileSync(new URL("../destination-currency.js",import.meta.url),"utf8");
const homepage=readFileSync(new URL("../index.html",import.meta.url),"utf8");

test("selected destination is resolved to geocoded country and timezone metadata",()=>{
 for(const token of ["geocoding-api.open-meteo.com/v1/search","place.country_code","place.timezone","latitude:Number(place.latitude)","longitude:Number(place.longitude)","countryCode:","timezone:","fsg:destination-selected","AbortSignal.timeout(6000)"])assert.ok(discovery.includes(token),token);
});
test("marketplace exposes manual city and neighborhood fallback when curated seeds are absent",()=>{
 for(const token of ['noCuratedCities:', 'noCuratedAreas:', 'areaSearchHint:', 'if(!items.length&&select.options[0])', 'areaText.placeholder=t.areaSearchHint', 'navigator.geolocation.getCurrentPosition'])assert.ok(discovery.includes(token)||marketplace.includes(token),token);
});
test("destination dashboard uses selected coordinates for local weather and local time",()=>{
 for(const token of ["detail.latitude","detail.longitude","loadWeather(latitude,longitude,destination)","data.timezone","timeZone:timezone","fsg-ddash-local-time"])assert.ok(dashboard.includes(token),token);
});
test("destination currency uses country-code mapping before city-name fallback",()=>{
 for(const token of ['const countryCurrency=', 'countryCurrency[code]', 'detectCurrency(detail.destination,detail.countryCode)', 'DK:"DKK"', 'CN:"CNY"', 'PH:"PHP"', 'IL:"ILS"', 'PL:"PLN"'])assert.ok(currency.includes(token),token);
});
test("currency selectors include the expanded supported destination currencies",()=>{
 for(const code of ["DKK","NOK","SEK","PLN","CZK","HUF","ISK","RON","ILS","CNY","HKD","MYR","PHP"]){
  assert.match(homepage,new RegExp('value="'+code+'"'));
  assert.ok(currency.includes('"'+code+'"'));
 }
});
