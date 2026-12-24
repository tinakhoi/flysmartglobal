import test from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";
import worker from "../src/index.js";

const env = () => {
  const statements=[];
  return {
    env:{
      SITE_ORIGIN:"https://flysmartglobal.pages.dev",
      SESSION_SECRET:"emergency-test-secret-for-hmac-signing",
      DB:{
        statements,
        prepare(sql){
          const statement={sql,params:[],bind(...params){this.params=params;return this;},
            async first(){statements.push({sql,params:this.params});return {n:0};},
            async run(){statements.push({sql,params:this.params});return {success:true,meta:{changes:1}};}
          };
          return statement;
        }
      }
    }
  };
};
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json"}});
const feature=(name,lon,lat,props={})=>({type:"Feature",geometry:{type:"Point",coordinates:[lon,lat]},properties:{name,country:"Mexico",countrycode:"mx",city:"Mexico City",...props}});
const request=(path,body)=>new Request("https://flysmartglobal.pages.dev"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});

test("Vietnamese locale is passed to Photon geocoding",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async url=>{calls.push(String(url));return response({features:[feature("Quận 1",-99.1332,19.4326,{osm_value:"city"})]});});
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Quận 1, Thành phố Hồ Chí Minh",lang:"vi"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.match(calls[0],/[?&]lang=vi(?:&|$)/);
  assert.equal(data.results[0].name,"Quận 1");
});
test("unsupported emergency lookup locale safely falls back to English",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async url=>{calls.push(String(url));return response({features:[feature("Mexico City",-99.1332,19.4326,{osm_value:"city"})]});});
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Mexico City",lang:"xx"}),e);
  assert.equal(res.status,200);
  assert.match(calls[0],/[?&]lang=en(?:&|$)/);
});
test("manual city/address search geocodes and returns selectable place data",async t=>{
  const {env:e}=env();
  t.mock.method(globalThis,"fetch",async url=>{
    assert.match(String(url),/photon\.komoot\.io\/api\//);
    assert.equal(new URL(String(url)).searchParams.get("lang"),"vi");
    return response({features:[feature("Centro", -99.1332,19.4326,{osm_value:"city"}),feature("Roma Norte",-99.16,19.42,{osm_value:"suburb"})]});
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Mexico City",lang:"vi"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.results.length,2);
  assert.equal(data.results[0].country_code,"mx");
  assert.equal(data.results[0].lat,19.4326);
});

test("ambiguous country-name search ranks the matching country above same-named cities abroad",async t=>{
  const {env:e}=env();
  t.mock.method(globalThis,"fetch",async()=>{
    return response({features:[
      feature("Mexico",-91.947,38.9467,{country:"United States",countrycode:"us",city:"Mexico"}),
      feature("Ciudad de México",-99.1332,19.4326,{country:"Mexico",countrycode:"mx",city:"Ciudad de México"})
    ]});
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"México, México"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.results[0].country,"Mexico");
  assert.equal(data.results[0].country_code,"mx");
  assert.equal(data.results[1].country,"United States");
});

test("address ranking preserves house and street numbers",async t=>{
  const {env:e}=env();
  t.mock.method(globalThis,"fetch",async()=>{
    return response({features:[
      feature("Avenida 45",-99.14,19.42,{country:"Mexico",countrycode:"mx",city:"Mexico City"}),
      feature("Avenida 123",-99.13,19.43,{country:"Mexico",countrycode:"mx",city:"Mexico City"})
    ]});
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Avenida 123, Mexico City"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.results[0].name,"Avenida 123");
});

test("manual geocoding falls back to Nominatim when Photon is unavailable",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    calls.push({url:String(url),headers:options?.headers||{}});
    if(calls.length===1)return response({error:"Photon unavailable"},502);
    return response([{lat:"19.4326",lon:"-99.1332",name:"Mexico City",display_name:"Mexico City, Mexico",address:{country:"Mexico",country_code:"mx"}}]);
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Mexico City",lang:"vi"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.source,"OpenStreetMap Nominatim");
  assert.equal(data.results[0].country_code,"mx");
  assert.match(calls[1].url,/nominatim\.openstreetmap\.org\/search/);
  assert.match(calls[1].headers["User-Agent"],/FLYSMARTGLOBAL/);
  assert.equal(calls[1].headers["Accept-Language"],"vi");
  assert.ok(e.DB.statements.some(x=>x.sql.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE NOT EXISTS")));
  assert.equal(e.DB.statements.some(x=>JSON.stringify(x.params).includes("Mexico City")),false);
});

test("GPS reverse geocoding falls back to Nominatim without persisting coordinates",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async url=>{
    calls.push(String(url));
    if(calls.length===1)return response({error:"Photon unavailable"},502);
    return response({lat:"19.4326",lon:"-99.1332",name:"Mexico City",display_name:"Mexico City, Mexico",address:{country:"Mexico",country_code:"mx"}});
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{lat:19.4326,lon:-99.1332}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.results[0].country_code,"mx");
  assert.match(calls[1],/nominatim\.openstreetmap\.org\/reverse/);
  assert.equal(e.DB.statements.some(x=>/INSERT INTO emergency|UPDATE emergency/i.test(x.sql)),false);
});

test("Nominatim fallback obeys the global one-request-per-1.2-second gate",async t=>{
  const statements=[],calls=[];
  const e={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"emergency-test-secret-for-hmac-signing",
    DB:{statements,prepare(sql){const st={sql,params:[],bind(...p){this.params=p;return this;},async first(){return {n:0};},async run(){statements.push({sql,params:this.params});return {success:true,meta:{changes:sql.includes("SELECT ?,?")?0:1}};}};return st;}}
  };
  t.mock.method(globalThis,"fetch",async url=>{calls.push(String(url));return response({error:"Photon unavailable"},502);});
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Mexico City"}),e);
  const data=await res.json();
  assert.equal(res.status,429);
  assert.equal(data.ok,false);
  assert.equal(calls.length,1);
  assert.ok(statements.some(x=>x.sql.includes("SELECT ?,? WHERE NOT EXISTS")));
});

test("opt-in GPS reverse lookup resolves a location without storing coordinates",async t=>{
  const {env:e}=env();
  t.mock.method(globalThis,"fetch",async url=>{
    assert.match(String(url),/photon\.komoot\.io\/reverse/);
    return response({features:[feature("Mexico City",-99.1332,19.4326)]});
  });
  const res=await worker.fetch(request("/api/emergency/geocode",{lat:19.4326,lon:-99.1332}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.results[0].country_code,"mx");
  assert.equal(e.DB.statements.some(x=>/INSERT INTO emergency|UPDATE emergency/i.test(x.sql)),false);
});

test("nearby services retry a second Overpass provider and return mapped service details",async t=>{
  const {env:e}=env();
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    calls.push(String(url));
    if(calls.length===1)return response({error:"provider busy"},503);
    return response({elements:[
      {type:"node",lat:19.431,lon:-99.132,tags:{name:"Hospital Center","name:vi":"Bệnh viện Trung tâm",phone:"+52 55 0000 0000",amenity:"hospital"}},
      {type:"way",center:{lat:19.44,lon:-99.14},tags:{name:"Clinic North",amenity:"clinic",opening_hours:"24/7"}}
    ]});
  });
  const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.4326,lon:-99.1332,category:"hospital",lang:"vi"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.places.length,2);
  assert.equal(data.places[0].name,"Bệnh viện Trung tâm","Vietnamese OSM name should be preferred when available");
  assert.equal(data.places[0].phone,"+52 55 0000 0000");
  assert.equal(data.places[1].hours,"24/7");
  assert.ok(calls[0].includes("overpass-api.de"));
  assert.ok(calls[1].includes("maps.mail.ru/osm/tools/overpass"));
});

test("nearby lookup reaches the fourth independent Overpass provider after three failures",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async url=>{
    calls.push(String(url));
    if(calls.length<4)return response({error:"provider busy"},503);
    return response({elements:[{type:"node",lat:19.431,lon:-99.132,tags:{name:"Hospital fallback",amenity:"hospital"}}]});
  });
  const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.4326,lon:-99.1332,category:"hospital"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.places.length,1);
  assert.ok(calls[0].includes("overpass-api.de"));
  assert.ok(calls[1].includes("maps.mail.ru"));
  assert.ok(calls[2].includes("overpass.openstreetmap.ru"));
  assert.ok(calls[3].includes("overpass.private.coffee"));
});

test("all eight emergency service categories are accepted and mapped to the correct OSM tags",async t=>{
  const {env:e}=env();
  const expected={
    hospital:'"amenity"~"hospital|clinic"',
    police:'"amenity"="police"',
    ambulance:'"emergency"~"ambulance_station|ambulance_service"',
    fire:'"amenity"="fire_station"',
    pharmacy:'"amenity"="pharmacy"',
    embassy:'"office"~"diplomatic|embassy|consulate"',
    tourist:'"tourism"="information"',
    alerts:'"emergency"="phone"'
  };
  let lastBody="",lastUrl="",lastOptions;
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    lastUrl=url instanceof Request?url.url:String(url);
    lastOptions=options||null;
    if(lastUrl.includes("/api/interpreter")){
      const rawBody=options?.body??(url instanceof Request?await url.clone().text():"");
      lastBody=decodeURIComponent(String(rawBody||""));
    }
    return response({elements:[]});
  });
  for(const [category,tag] of Object.entries(expected)){
    const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.43,lon:-99.13,category}),e);
    assert.equal(res.status,200,category);
    assert.ok(lastBody.includes(tag),category+" OSM selector; url="+lastUrl+" options="+JSON.stringify(lastOptions)+" body="+lastBody);
  }
});

test("nearby services use Photon POI search before Nominatim when Overpass mirrors fail",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    calls.push({url:String(url),headers:options?.headers||{}});
    if(calls.length<=4)return response({error:"Overpass busy"},503);
    return response({features:[{type:"Feature",geometry:{type:"Point",coordinates:[-99.132,19.431]},properties:{name:"Hospital Photon",city:"Mexico City",country:"Mexico"}}]});
  });
  const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.4326,lon:-99.1332,category:"hospital",lang:"vi"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.source,"Photon / Komoot nearby POI fallback");
  assert.equal(data.places.length,1);
  assert.equal(data.places[0].name,"Hospital Photon");
  assert.match(calls[4].url,/photon\.komoot\.io\/api/);
  assert.equal(new URL(calls[4].url).searchParams.get("lang"),"vi");
  assert.equal(calls.length,5);
  assert.equal(e.DB.statements.some(x=>x.sql.includes("emergency-nominatim-global")),false);
});

test("nearby services fall back to a bounded Nominatim POI search when every Overpass mirror fails",async t=>{
  const {env:e}=env(),calls=[];
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    calls.push({url:String(url),headers:options?.headers||{}});
    if(calls.length<=4)return response({error:"Overpass busy"},503);
    if(calls.length===5)return response({features:[]});
    return response([{lat:"19.431",lon:"-99.132",name:"Hospital fallback",display_name:"Hospital fallback, Mexico City, Mexico",address:{country:"Mexico",country_code:"mx"},extratags:{phone:"+52 55 0000 0000",opening_hours:"24/7"}}]);
  });
  const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.4326,lon:-99.1332,category:"hospital"}),e);
  const data=await res.json();
  assert.equal(res.status,200);
  assert.equal(data.source,"OpenStreetMap Nominatim (fallback)");
  assert.equal(data.places.length,1);
  assert.equal(data.places[0].phone,"+52 55 0000 0000");
  assert.equal(data.places[0].hours,"24/7");
  assert.match(calls[4].url,/photon\.komoot\.io\/api/);
  assert.match(calls[5].url,/nominatim\.openstreetmap\.org\/search/);
  assert.match(calls[5].url,/bounded=1/);
  assert.match(calls[5].url,/viewbox=/);
  assert.match(calls[5].headers["User-Agent"],/FLYSMARTGLOBAL/);
  assert.ok(e.DB.statements.some(x=>x.sql.includes("INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE NOT EXISTS")));
});

test("nearby lookup reports provider outage only after all Overpass mirrors fail",async t=>{
  const {env:e}=env();
  const calls=[];
  t.mock.method(globalThis,"fetch",async url=>{calls.push(String(url));return response({error:"busy"},503);});
  const res=await worker.fetch(request("/api/emergency/nearby",{lat:19.43,lon:-99.13,category:"police"}),e);
  const data=await res.json();
  assert.equal(res.status,502);
  assert.equal(data.ok,false);
  assert.equal(calls.length,6);
  assert.match(calls[4],/photon\.komoot\.io\/api/);
  assert.match(calls[5],/nominatim\.openstreetmap\.org\/search/);
});

test("empty coordinates, invalid coordinates and unsupported categories are rejected",async()=>{
  const {env:e}=env();
  const empty=await worker.fetch(request("/api/emergency/geocode",{lat:"",lon:""}),e);
  assert.equal(empty.status,400);
  const invalid=await worker.fetch(request("/api/emergency/nearby",{lat:120,lon:0,category:"hospital"}),e);
  assert.equal(invalid.status,400);
  const category=await worker.fetch(request("/api/emergency/nearby",{lat:19,lon:-99,category:"unknown"}),e);
  assert.equal(category.status,400);
});

test("emergency API rate limiting is bounded and does not persist precise coordinates",async t=>{
  const {env:e}=env();
  let calls=0;
  t.mock.method(globalThis,"fetch",async()=>{calls++;return response({features:[feature("Tokyo",139.69,35.68,{country:"Japan",countrycode:"jp",city:"Tokyo"})]});});
  const res=await worker.fetch(request("/api/emergency/geocode",{q:"Tokyo"}),e);
  assert.equal(res.status,200);
  assert.equal(calls,1);
  const writes=e.DB.statements.filter(x=>/^INSERT|^UPDATE/i.test(x.sql));
  assert.ok(writes.length>0);
  assert.ok(writes.every(x=>x.sql.includes("auth_attempts")));
  assert.equal(writes.some(x=>JSON.stringify(x.params).includes("Tokyo")),false);
});
