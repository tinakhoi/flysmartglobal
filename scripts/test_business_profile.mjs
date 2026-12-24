import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../business-profile.js",import.meta.url),"utf8");
const page=readFileSync(new URL("../business/index.html",import.meta.url),"utf8");
const edge=readFileSync(new URL("../functions/business/[slug].js",import.meta.url),"utf8");
const sandbox={window:{},document:{getElementById(){return null;}},URL,URLSearchParams,console};
vm.runInNewContext(source,sandbox);
const u=sandbox.window.FSGProfileUtils;

test("public profile accepts only canonical lowercase slugs",()=>{
 assert.equal(u.safeSlug("tokyo-central-hotel"),"tokyo-central-hotel");
 for(const value of ["","../admin","Uppercase","a/b","-bad","bad-","a".repeat(101),null])assert.equal(u.safeSlug(value),"");
});
test("public profile URL handling rejects executable and non-web schemes",()=>{
 assert.equal(u.safeUrl("https://example.com/site"),"https://example.com/site");
 assert.equal(u.safeUrl("/contact/","https://flysmartglobal.pages.dev"),"https://flysmartglobal.pages.dev/contact/");
 for(const value of ["javascript:alert(1)","data:text/html,hello","mailto:x@example.com","//evil.example"])assert.equal(u.safeUrl(value),"");
});
test("coordinates are range checked before map links are built",()=>{
 assert.equal(u.safeCoordinates(90,180),true);
 assert.equal(u.safeCoordinates(-90,-180),true);
 assert.equal(u.safeCoordinates(91,0),false);
 assert.equal(u.safeCoordinates(0,181),false);
 assert.equal(u.safeCoordinates("nope",0),false);
 assert.match(u.directionsUrl(19.4,-99.1,""),/destination=19.4%2C-99.1/);
 assert.match(u.directionsUrl(null,null,"Mexico City"),/query=Mexico%20City/);
});
test("business profile safely formats hours and escapes untrusted text",()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(u.formatHours('{"Monday":"09:00-17:00"}'))),[["Monday","09:00-17:00"]]);
 assert.deepEqual(JSON.parse(JSON.stringify(u.formatHours("not-json"))),[]);
 assert.equal(u.escapeHTML('<img src=x onerror="x">'),"&lt;img src=x onerror=&quot;x&quot;&gt;");
});
test("profile page is responsive, noindex until unique server-rendered SEO exists",()=>{
 assert.match(page,/<meta name="robots" content="noindex,nofollow">/);
 assert.match(page,/name="viewport"/);
 assert.match(page,/business-profile.js/);
 assert.match(source,/\/api\/marketplace\/business\//);
 assert.match(source,/credentials:"omit"/);
 assert.match(source,/cache:"no-store"/);
});

test("edge profile route emits unique localized SEO and indexes only public verified records",()=>{
 assert.match(edge,/export async function onRequest\(context\)/);
 assert.match(edge,/api\.fetch\(new Request\(apiUrl\.href/);
 assert.match(edge,/hreflang/);
 assert.match(edge,/property="og:title"/);
 assert.match(edge,/name="robots"/);
 assert.match(edge,/verification_status==="verified"/);
 assert.match(edge,/"@type":"LocalBusiness"/);
 assert.match(edge,/noindex,nofollow/);
 assert.match(edge,/cache-control/);
});
