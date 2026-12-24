import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function dbFor({found=true}={}){
 const calls=[];
 return {calls,prepare(sql){let params=[];return {bind(...values){params=values;return this;},async first(){calls.push({kind:"first",sql,params});return sql.includes("WHERE b.public_slug=")&&found?{id:"biz-1",public_slug:"sample-hotel",country_code:"MX",source_type:"editorial",source_name:"Official source",source_url:"https://source.example.test",source_checked_at:"2026-12-20",verification_status:"verified",display_name:"Hotel de muestra",description:"Descripción pública."}:null;},async all(){calls.push({kind:"all",sql,params});if(sql.includes("marketplace_offers"))return {results:[{provider_name:"Trusted Provider",title:"Oferta vigente",description:"Oferta publicada",offer_url:"https://provider.example.test/offer",terms_text:"Se aplican condiciones",discount_percent:12,evidence_checked_at:"2026-12-20",valid_until:"2027-01-31"}]};if(sql.includes("business_listing_history"))return {results:[{event_type:"source_refreshed",created_at:"2026-12-22T10:00:00Z"}]};return {results:[]};},async run(){return {success:true};}};}};
}
const env=database=>({DB:database,SESSION_SECRET:"business-profile-worker-test-secret-32-bytes",SITE_ORIGIN:"https://flysmartglobal.pages.dev"});

test("public business profile returns only currently published offers with localized fields",async()=>{
 const database=dbFor();
 const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/marketplace/business/sample-hotel?lang=es"),env(database));
 const data=await response.json();
 assert.equal(response.status,200);
 assert.equal(data.ok,true);
 assert.equal(data.business.display_name,"Hotel de muestra");
 assert.equal(data.offers.length,1);
 assert.equal(data.offers[0].title,"Oferta vigente");
 assert.equal(data.history[0].event_type,"source_refreshed");
 const offersQuery=database.calls.find(x=>x.sql.includes("marketplace_offers"));
 assert.ok(offersQuery);
 assert.match(offersQuery.sql,/status='published'/);
 assert.match(offersQuery.sql,/valid_until>=date\('now'\)/);
 assert.deepEqual(offersQuery.params.slice(0,4),["es","es","es","es"]);
});
test("private, draft or missing business slugs are not exposed through the public profile API",async()=>{
 const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/marketplace/business/not-published?lang=en"),env(dbFor({found:false})));
 assert.equal(response.status,404);
 const data=await response.json();
 assert.equal(data.ok,false);
});
