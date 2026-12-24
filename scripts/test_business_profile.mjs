import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../business-profile.js",import.meta.url),"utf8");
const page=readFileSync(new URL("../business/index.html",import.meta.url),"utf8");
const edge=readFileSync(new URL("../functions/business/[slug].js",import.meta.url),"utf8");
const {onRequest}=await import("../functions/business/[slug].js");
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

function profileDb({verification="verified",found=true}={}){
 const statements=[];
 const business={id:"biz-1",public_slug:"sample-hotel",country_code:"MX",source_type:"editorial",source_name:"Official business registry",source_url:"https://registry.example.test/business/1",source_checked_at:"2026-12-20",verification_status:verification,display_name:"Sample Hotel",description:"A public hotel profile with source-checked business details."};
 return {statements,prepare(sql){let params=[];return {bind(...values){params=values;return this;},async first(){statements.push({sql,params});return sql.includes("WHERE b.public_slug=")&&found?business:null;},async all(){statements.push({sql,params});if(sql.includes("business_locations"))return {results:[{address_line:"10 Main Street",locality:"Mexico City",region:"CDMX",country_code:"MX",latitude:19.4,longitude:-99.1}]};if(sql.includes("business_contacts"))return {results:[{contact_type:"phone",contact_value:"+525500000000"},{contact_type:"email",contact_value:"hello@example.test"},{contact_type:"website",contact_value:"https://hotel.example.test"}]};if(sql.includes("business_services"))return {results:[{id:"svc-1",category:"hotels",name:"Hotel stay",description:"Room accommodation",booking_url:"https://hotel.example.test/book"}]};if(sql.includes("business_media"))return {results:[{media_type:"image",asset_url:"https://images.example.test/hotel.jpg",alt_en:"Hotel exterior",alt_es:"Exterior del hotel",alt_vi:"Mặt ngoài khách sạn"}]};if(sql.includes("business_hours"))return {results:[{timezone:"America/Mexico_City",hours_json:'{"Monday":"09:00-17:00"}'}]};if(sql.includes("marketplace_offers"))return {results:[{provider_name:"Sample Provider",title:"Sample current offer",description:"Published offer details",offer_url:"https://provider.example.test/offer",terms_text:"Provider terms apply",discount_percent:10,evidence_checked_at:"2026-12-20",valid_until:"2027-01-31"}]};if(sql.includes("business_listing_history"))return {results:[{event_type:"source_refreshed",created_at:"2026-12-22T10:00:00Z"}]};return {results:[]};},async run(){return {success:true};}};}};
}
test("Pages edge route renders unique localized SEO and verified LocalBusiness facts",async()=>{
 const request=new Request("https://flysmartglobal.pages.dev/business/sample-hotel/?lang=es");
 const response=await onRequest({request,params:{slug:"sample-hotel"},env:{DB:profileDb(),SESSION_SECRET:"profile-edge-test-session-secret-32-bytes",SITE_ORIGIN:"https://flysmartglobal.pages.dev"}});
 const html=await response.text();
 assert.equal(response.status,200);
 assert.match(html,/<html lang="es">/);
 assert.match(html,/<title>Sample Hotel \| MX \| FLYSMARTGLOBAL<\/title>/);
 assert.match(html,/hreflang="vi"/);
 assert.match(html,/canonical/);
 assert.match(html,/"@type":"LocalBusiness"/);
 assert.match(html,/Exterior del hotel/);
 assert.match(html,/Informar de una corrección/);
 assert.match(html,/Sample current offer/);
 assert.match(html,/Ver oferta del proveedor/);
 assert.match(html,/2027-01-31/);
 assert.match(html,/Historial del anuncio/);
 assert.match(html,/Fuente actualizada/);
 assert.match(html,/2026-12-22/);
 assert.match(html,/name="robots" content="index,follow"/);
});
test("data-provider listings do not receive verified LocalBusiness structured data",async()=>{
 const response=await onRequest({request:new Request("https://flysmartglobal.pages.dev/business/sample-hotel/"),params:{slug:"sample-hotel"},env:{DB:profileDb({verification:"data_provider_listed"}),SESSION_SECRET:"profile-edge-test-session-secret-32-bytes",SITE_ORIGIN:"https://flysmartglobal.pages.dev"}});
 const html=await response.text();
 assert.equal(response.status,200);
 assert.doesNotMatch(html,/"@type":"LocalBusiness"/);
});
test("unknown and malformed business slugs return noindex error pages",async()=>{
 const env={DB:profileDb({found:false}),SESSION_SECRET:"profile-edge-test-session-secret-32-bytes",SITE_ORIGIN:"https://flysmartglobal.pages.dev"};
 const missing=await onRequest({request:new Request("https://flysmartglobal.pages.dev/business/missing/"),params:{slug:"missing"},env});
 assert.equal(missing.status,404);
 assert.match(await missing.text(),/noindex,nofollow/);
 const invalid=await onRequest({request:new Request("https://flysmartglobal.pages.dev/business/../"),params:{slug:"../"},env});
 assert.equal(invalid.status,404);
 assert.match(await invalid.text(),/noindex,nofollow/);
});
