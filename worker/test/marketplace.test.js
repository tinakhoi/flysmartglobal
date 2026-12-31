import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function createDb(){
  const queries=[];
  return {
    queries,
    prepare(sql){
      queries.push(sql);
      return {
        bind(){return this;},
        async all(){return {results:[]};},
        async first(){return null;}
      };
    }
  };
}
const envFor=db=>({
  DB:db,
  SITE_ORIGIN:"https://flysmartglobal.pages.dev",
  SESSION_SECRET:"test-only-session-secret-with-at-least-32-bytes"
});

test("public destination discovery returns published destinations only",async()=>{
  const db=createDb(),env=envFor(db);
  const request=new Request("https://flysmartglobal.pages.dev/api/marketplace/destinations?kind=city&lang=en",{
    headers:{Origin:env.SITE_ORIGIN}
  });
  const response=await worker.fetch(request,env);
  assert.equal(response.status,200);
  assert.match(db.queries[0],/WHERE d\.status='published'/);
  assert.doesNotMatch(db.queries[0],/d\.status!='archived'/);
});

test("public business detail query excludes pending and unverified records",async()=>{
  const db=createDb(),env=envFor(db);
  const request=new Request("https://flysmartglobal.pages.dev/api/marketplace/business/example-business",{
    headers:{Origin:env.SITE_ORIGIN}
  });
  const response=await worker.fetch(request,env);
  assert.equal(response.status,404);
  assert.match(db.queries[0],/b\.listing_status='published'/);
  assert.match(db.queries[0],/b\.verification_status IN \('verified','data_provider_listed'\)/);
});


test("public business profile returns only published source-backed public details",async()=>{
  const queries=[];
  const business={id:"business-1",public_slug:"verified-hotel",country_code:"MX",source_type:"data_provider",source_name:"Official directory",source_url:"https://example.org/listing",source_checked_at:"2026-12-20",verification_status:"verified",display_name:"Verified Hotel",description:"A source-backed hotel."};
  const db={
    queries,
    prepare(sql){
      queries.push(sql);
      return {
        bind(){return this;},
        async first(){return business;},
        async all(){
          if(sql.includes("FROM business_locations"))return {results:[{address_line:"Centro",locality:"Mexico City",region:"CDMX",country_code:"MX",latitude:19.4,longitude:-99.1}]};
          if(sql.includes("FROM business_contacts"))return {results:[{contact_type:"website",contact_value:"https://example.org"}]};
          if(sql.includes("FROM business_services"))return {results:[{id:"service-1",category:"hotels",name:"Room booking",description:"Book directly.",booking_url:"https://example.org/book"}]};
          if(sql.includes("FROM business_media"))return {results:[{media_type:"photo",asset_url:"https://example.org/photo.jpg",alt_en:"Hotel exterior",alt_es:"Exterior del hotel",alt_vi:"Bên ngoài khách sạn"}]};
          if(sql.includes("FROM business_hours"))return {results:[{timezone:"America/Mexico_City",hours_json:"{}",source_url:"https://example.org/hours",source_checked_at:"2026-12-20"}]};
          return {results:[]};
        }
      };
    }
  };
  const env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/marketplace/business/verified-hotel?lang=vi",{headers:{Origin:env.SITE_ORIGIN}}),env);
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.ok,true);
  assert.equal(data.language,"vi");
  assert.equal(data.business.display_name,"Verified Hotel");
  assert.equal(data.locations[0].locality,"Mexico City");
  assert.equal(data.contacts[0].contact_type,"website");
  assert.equal(data.services[0].name,"Room booking");
  assert.equal(data.media[0].alt_vi,"Bên ngoài khách sạn");
  assert.equal(data.hours[0].timezone,"America/Mexico_City");
  assert.match(queries[0],/b\.listing_status='published'/);
  assert.match(queries[0],/b\.verification_status IN \('verified','data_provider_listed'\)/);
  assert.match(queries.find(q=>q.includes("FROM business_contacts")),/is_public=1/);
  assert.match(queries.find(q=>q.includes("FROM business_services")),/bs\.status='published'/);
  assert.match(queries.find(q=>q.includes("FROM business_media")),/status='approved'/);
});
