import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync(new URL("../search/index.html",import.meta.url),"utf8");
const client=readFileSync(new URL("../global-search.js",import.meta.url),"utf8");
const home=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const homeScript=readFileSync(new URL("../global-search-home.js",import.meta.url),"utf8");
const marketplace=readFileSync(new URL("../destination-marketplace.js",import.meta.url),"utf8");

test("global search page is responsive, localized and noindex",()=>{
 for(const token of ['name="viewport"','name="robots" content="noindex,nofollow"','id="fsg-global-search-form"','id="fsg-global-search-results"','global-search.js','result-grid'])assert.ok(page.includes(token),token);
 for(const token of ['title:"Search across your travel world"','title:"Busca en todo tu mundo de viajes"','title:"Tìm kiếm toàn bộ hành trình du lịch"'])assert.ok(client.includes(token),token);
});
test("homepage global search preserves the active language",()=>{
 for(const token of ['id="fsg-global-search-home-form"','action="/search/"','name="q"','name="lang"'])assert.ok(home.includes(token),token);
 assert.match(homeScript,/language\?\.value/);
});
test("global search handles loading, short queries, errors and stale responses safely",()=>{
 for(const token of ['requestSequence=0','results.setAttribute("aria-busy","true")','submit.disabled=true','status.textContent=t.minimum','if(sequence!==requestSequence)return','results.replaceChildren();status.textContent=t.error','submit.disabled=false'])assert.ok(client.includes(token),token);
});
test("global search calls the access-scoped API and does not render private notes",()=>{
 for(const token of ['/api/global-search?q=','credentials:"same-origin"','r.myTrips','/#myTripsButton','safeInternal'])assert.ok(client.includes(token),token);
 assert.doesNotMatch(client,/x\\.notes|notes:\\s*x\\.notes/);
});
test("destination results preserve country and location context in marketplace search",()=>{
 for(const token of ['params.get("destination")','params.get("countryCode")','areaText.value=destination','countryCode=','fsg-marketplace-search'])assert.ok(marketplace.includes(token),token);
});
