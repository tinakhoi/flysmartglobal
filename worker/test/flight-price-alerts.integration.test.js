import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET="a7-flight-alert-integration-test-secret-at-least-32";
const ORIGIN="https://flysmartglobal.pages.dev";
async function digest(value){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function signature(value){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value))))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/g,"");}
function makeEnv(options={}){
  const users=new Map([["user-a",{id:"user-a",email:"a@example.com",role:"user",status:"active"}],["user-b",{id:"user-b",email:"b@example.com",role:"user",status:"active"}]]);
  const sessions=new Map(),alerts=new Map();
  const env={SITE_ORIGIN:ORIGIN,SESSION_SECRET:SECRET,TRAVELPAYOUTS_API_TOKEN:"test-fare-token",RESEND_API_KEY:"test-resend-key",RESEND_FROM:"alerts@example.com",DB:{
    prepare(sql){const statement={sql,params:[],bind(...p){this.params=p;return this;},
      async first(){
        if(sql.includes("FROM sessions s JOIN users u")){const [sid,hash,expires]=this.params,s=sessions.get(sid);if(!s||s.token_hash!==hash||!(s.expires_at>expires))return null;const u=users.get(s.user_id);return u?{...u,session_id:sid}:null;}
        if(sql.includes("SELECT COUNT(*) AS n FROM flight_price_alerts")){
          const currentActive=[...alerts.values()].filter(a=>a.user_id===this.params[0]&&a.status==="active").length;
          const currentDaily=[...alerts.values()].filter(a=>a.user_id===this.params[0]).length;
          if(sql.includes("julianday(created_at)"))return {n:Number(options.dailyCount||0)+currentDaily};
          return {n:Number(options.activeCount||0)+currentActive};
        }
        return null;
      },
      async all(){
        if(sql.includes("FROM flight_price_alerts WHERE user_id=?")){const [userId]=this.params;return {results:[...alerts.values()].filter(a=>a.user_id===userId).map(a=>({id:a.id,origin:a.origin,destination:a.destination,month:a.travel_month,currency:a.currency,market:a.market,targetPriceMinor:a.target_price_minor,status:a.status,lastCheckedAt:null,lastPriceMinor:null,lastPriceDate:null,lastNotifiedAt:null,expiresAt:a.expires_at,createdAt:a.created_at}))};}
        return {results:[]};
      },
      async run(){
        if(sql.includes("INSERT INTO flight_price_alerts(")){
          const [id,user_id,origin,destination,travel_month,currency,market,target_price_minor,expires_at]=this.params;
          const currentActive=[...alerts.values()].filter(a=>a.user_id===user_id&&a.status==="active").length;
          const currentDaily=[...alerts.values()].filter(a=>a.user_id===user_id).length;
          if(Number(options.activeCount||0)+currentActive>=10||Number(options.dailyCount||0)+currentDaily>=20)return {meta:{changes:0}};
          alerts.set(id,{id,user_id,origin,destination,travel_month,currency,market,target_price_minor,expires_at,status:"active",created_at:new Date().toISOString()});
          return {meta:{changes:1}};
        }
        if(sql.includes("UPDATE flight_price_alerts SET status='cancelled'")){const [id,userId]=this.params,a=alerts.get(id);if(!a||a.user_id!==userId||a.status!=="active")return {meta:{changes:0}};a.status="cancelled";return {meta:{changes:1}};}
        return {meta:{changes:1}};
      }
    };return statement;}
  }};
  return {env,sessions,alerts};
}
async function cookieFor(sessions,userId,sid){const token=sid+"."+await signature(sid);sessions.set(sid,{user_id:userId,token_hash:await digest(token),expires_at:"2999-01-01T00:00:00.000Z"});return "__Host-fsg_session="+encodeURIComponent(token);}
function request(path,method="GET",body,cookie){const headers={Origin:ORIGIN,Accept:"application/json"};if(body!==undefined)headers["Content-Type"]="application/json";if(cookie)headers.Cookie=cookie;return new Request(ORIGIN+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});}
const json=response=>response.json();
const month=()=>{const d=new Date();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+2);return d.toISOString().slice(0,7);};
const valid={origin:"MEX",destination:"NRT",month:month(),currency:"USD",market:"MX",targetPrice:850,consent:true};

test("A7 requires authentication and explicit email consent",async()=>{
 const {env}=makeEnv();
 assert.equal((await worker.fetch(request("/api/flight-price-alerts"),env)).status,401);
 // Use a signed-in session for input validation.
 const state=makeEnv();const authCookie=await cookieFor(state.sessions,"user-a","session-a");
 const invalid=await worker.fetch(request("/api/flight-price-alerts","POST",{...valid,consent:false},authCookie),state.env);
 assert.equal(invalid.status,400);
});

test("A7 refuses to create alerts when provider data or email delivery is not configured",async()=>{
 const state=makeEnv(),cookie=await cookieFor(state.sessions,"user-a","session-a");
 delete state.env.TRAVELPAYOUTS_API_TOKEN;
 const response=await worker.fetch(request("/api/flight-price-alerts","POST",valid,cookie),state.env);
 assert.equal(response.status,503);
 assert.equal(state.alerts.size,0);
});

test("A7 creates, lists and cancels alerts only for the owning account",async()=>{
 const state=makeEnv(),cookieA=await cookieFor(state.sessions,"user-a","session-a"),cookieB=await cookieFor(state.sessions,"user-b","session-b");
 const created=await worker.fetch(request("/api/flight-price-alerts","POST",valid,cookieA),state.env);
 assert.equal(created.status,201);
 const payload=await json(created);assert.equal(payload.alert.status,"active");
 const listed=await worker.fetch(request("/api/flight-price-alerts","GET",undefined,cookieA),state.env);
 assert.equal((await json(listed)).alerts.length,1);
 const otherAccountList=await worker.fetch(request("/api/flight-price-alerts","GET",undefined,cookieB),state.env);
 assert.equal((await json(otherAccountList)).alerts.length,0,"Other accounts must not see this alert");
 const foreign=await worker.fetch(request("/api/flight-price-alerts/"+payload.alert.id,"DELETE",undefined,cookieB),state.env);
 assert.equal(foreign.status,404);
 const cancelled=await worker.fetch(request("/api/flight-price-alerts/"+payload.alert.id,"DELETE",undefined,cookieA),state.env);
 assert.equal(cancelled.status,200);assert.equal((await json(cancelled)).cancelled,true);
 const again=await worker.fetch(request("/api/flight-price-alerts/"+payload.alert.id,"DELETE",undefined,cookieA),state.env);
 assert.equal(again.status,404);
});


test("A7 enforces both per-account active and daily creation limits before inserting",async()=>{
 for(const [options,expectedMessage] of [
  [{activeCount:10},"up to 10 active flight alerts"],
  [{dailyCount:20},"up to 20 flight alerts per day"]
 ]){
  const state=makeEnv(options),cookie=await cookieFor(state.sessions,"user-a","session-a");
  const response=await worker.fetch(request("/api/flight-price-alerts","POST",valid,cookie),state.env);
  const payload=await json(response);
  assert.equal(response.status,429);
  assert.match(payload.error,new RegExp(expectedMessage));
  assert.equal(state.alerts.size,0,"rate-limited requests must not create an alert");
 }
});

test("A7 atomically prevents concurrent requests from exceeding the per-account active alert cap",async()=>{
 const state=makeEnv(),cookie=await cookieFor(state.sessions,"user-a","session-a");
 const responses=await Promise.all(Array.from({length:14},()=>worker.fetch(request("/api/flight-price-alerts","POST",valid,cookie),state.env)));
 const statuses=responses.map(response=>response.status).sort((a,b)=>a-b);
 assert.deepEqual(statuses,[...Array(10).fill(201),...Array(4).fill(429)]);
 assert.equal(state.alerts.size,10,"concurrent requests must never create more than ten active alerts");
});

test("A7 atomically prevents concurrent requests from exceeding the per-account daily creation cap",async()=>{
 const state=makeEnv({dailyCount:17}),cookie=await cookieFor(state.sessions,"user-a","session-a");
 const responses=await Promise.all(Array.from({length:8},()=>worker.fetch(request("/api/flight-price-alerts","POST",valid,cookie),state.env)));
 const statuses=responses.map(response=>response.status).sort((a,b)=>a-b);
 assert.deepEqual(statuses,[...Array(3).fill(201),...Array(5).fill(429)]);
 assert.equal(state.alerts.size,3,"concurrent requests must never exceed twenty creations in the rolling day");
});
