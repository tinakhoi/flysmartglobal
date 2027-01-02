import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { readFile } from "node:fs/promises";

function makeEnv(){
  const writes=[];
  return {writes,env:{
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"affiliate-click-locale-test-secret-at-least-32",
    DB:{prepare(sql){return {params:[],bind(...params){this.params=params;return this;},async first(){return {n:0};},async run(){writes.push({sql,params:this.params});return {success:true,meta:{changes:1}};}};}}
  }};
}
function request(language){return new Request("https://flysmartglobal.pages.dev/api/affiliate/click",{method:"POST",headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.20"},body:JSON.stringify({clickId:"123e4567-e89b-42d3-a456-426614174000",provider:"Klook",category:"tours",language,sourcePath:"/de/destinations"})});}
test("affiliate click API preserves every supported FLYSMARTGLOBAL locale",async()=>{
  for(const language of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]){
    const {env,writes}=makeEnv();
    const response=await worker.fetch(request(language),env);
    assert.equal(response.status,202,language);
    const insert=writes.find(x=>x.sql.includes("INSERT INTO affiliate_clicks"));
    assert.ok(insert,language+" click must be persisted");
    assert.equal(insert.params[3],language);
  }
});
test("affiliate click API rejects unknown locale values",async()=>{
  const {env,writes}=makeEnv();
  const response=await worker.fetch(request("xx"),env);
  assert.equal(response.status,400);
  assert.equal(writes.some(x=>x.sql.includes("INSERT INTO affiliate_clicks")),false);
});
test("affiliate click migration permits all 15 supported locales",async()=>{
  const sql=await readFile(new URL("../migrations/0044_affiliate_click_locale_coverage.sql",import.meta.url),"utf8");
  for(const language of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"])assert.ok(sql.includes("'"+language+"'"),language);
});
