import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
const SECRET="global-search-test-secret-with-more-than-32-bytes";
async function authCookie(){
 const sid="global-search-session";
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(sid)));
 const signature=btoa(String.fromCharCode(...sig)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 const token=sid+"."+signature;
 return "__Host-fsg_session="+encodeURIComponent(token);
}
function searchDb(){
 const calls=[];
 return {calls,prepare(sql){let params=[];return {sql,bind(...values){params=values;return this;},async first(){if(sql.includes("FROM sessions s JOIN users u"))return {id:"user-42",email:"traveler@example.test",role:"user",status:"active",session_id:"global-search-session"};return null;},async all(){calls.push({sql,params});if(sql.includes("FROM destinations d"))return {results:[{id:"city-tokyo",kind:"city",country_code:"JP",slug:"tokyo",title:"Tokyo",description:"Japan"}]};if(sql.includes("FROM businesses b"))return {results:[{public_slug:"tokyo-hotel",title:"Tokyo Hotel",description:"Verified stay",country_code:"JP"}]};if(sql.includes("FROM business_services bs"))return {results:[{service_id:"s1",public_slug:"tokyo-hotel",title:"Airport transfer",category:"transport",business_name:"Tokyo Hotel"}]};if(sql.includes("FROM marketplace_offers o"))return {results:[{id:"o1",public_slug:"tokyo-hotel",title:"Tokyo offer",provider_name:"Provider"}]};if(sql.includes("FROM trips WHERE user_id=?"))return {results:[{id:"trip-1",origin:"Mexico City",destination:"Tokyo",start_date:"2027-01-01",end_date:"2027-01-10"}]};return {results:[]};},async run(){return {success:true,meta:{changes:1}};}};},};
}
async function call({q="tokyo",auth=false,db=searchDb()}={}){
 const headers={Accept:"application/json"};if(auth)headers.Cookie=await authCookie();
 const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/global-search?q="+encodeURIComponent(q)+"&lang=vi",{headers}),{DB:db,SESSION_SECRET:SECRET,SITE_ORIGIN:"https://flysmartglobal.pages.dev"});
 return {response,data:await response.json(),db};
}
test("global search returns published public destinations, businesses, services and offers",async()=>{
 const {response,data,db}=await call();
 assert.equal(response.status,200);
 assert.equal(data.ok,true);
 assert.equal(data.language,"vi");
 assert.equal(data.results.destinations[0].title,"Tokyo");
 assert.equal(data.results.businesses[0].public_slug,"tokyo-hotel");
 assert.equal(data.results.services[0].title,"Airport transfer");
 assert.equal(data.results.offers[0].title,"Tokyo offer");
 assert.equal(data.results.myTrips.length,0);
 assert.equal(data.personalResults,false);
 for(const call of db.calls.filter(x=>x.sql.includes("FROM businesses b")||x.sql.includes("FROM business_services bs")||x.sql.includes("FROM marketplace_offers o"))){
  assert.match(call.sql,/listing_status='published'/);
  assert.match(call.sql,/verification_status IN \('verified','data_provider_listed'\)/);
 }
});
test("global search returns only the signed-in user's trip destinations and dates",async()=>{
 const {response,data,db}=await call({auth:true});
 assert.equal(response.status,200);
 assert.equal(data.personalResults,true);
 assert.equal(data.results.myTrips.length,1);
 const tripQuery=db.calls.find(x=>x.sql.includes("FROM trips WHERE user_id=?"));
 assert.ok(tripQuery);
 assert.match(tripQuery.sql,/WHERE user_id=\?/);
 assert.doesNotMatch(tripQuery.sql,/notes/);
 assert.equal(tripQuery.params[0],"user-42");
});
test("unauthenticated global search never queries personal trips",async()=>{
 const {data,db}=await call({auth:false});
 assert.equal(data.results.myTrips.length,0);
 assert.equal(db.calls.some(x=>x.sql.includes("FROM trips WHERE user_id=?")),false);
});
test("global search requires two characters and binds user text as parameters",async()=>{
 const short=await call({q:"x"});
 assert.equal(short.response.status,400);
 const injection=await call({q:"' OR 1=1 --"});
 const businessQuery=injection.db.calls.find(x=>x.sql.includes("FROM businesses b"));
 assert.ok(businessQuery);
 assert.ok(businessQuery.params.some(x=>x.includes("' OR 1=1 --")));
 assert.doesNotMatch(businessQuery.sql,/OR 1=1/);
});
