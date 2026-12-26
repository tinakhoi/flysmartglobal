import test from "node:test";
import assert from "node:assert/strict";
import { normalizeGlobalVisaSource, syncGlobalVisaSources } from "../src/global-visa-catalogue.js";

test("global visa source import accepts only HTTPS government and IGO source candidates",()=>{
  const destination={iso2:"MX",name:"Mexico"};
  assert.deepEqual(normalizeGlobalVisaSource(destination,{type:"government",name:"National Immigration Authority",url:"https://example.gov/immigration"}),{
    country_code:"MX",jurisdiction:"Mexico",topic:"visa",agency:"National Immigration Authority",title:"Mexico — National Immigration Authority",url:"https://example.gov/immigration",check_interval_hours:168
  });
  assert.equal(normalizeGlobalVisaSource(destination,{type:"other",name:"Unverified blog",url:"https://example.com"}),null);
  assert.equal(normalizeGlobalVisaSource(destination,{type:"government",name:"Unsafe",url:"http://example.gov"}),null);
  assert.equal(normalizeGlobalVisaSource({iso2:"MEX",name:"Mexico"},{type:"government",name:"Authority",url:"https://example.gov"}),null);
});

test("global visa source sync processes a bounded country batch and never verifies imported links",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:i===0?"US":i===1?"CA":"AA",name:i===0?"United States":i===1?"Canada":"Country "+i,url:"https://travelrequirements.info/data/destinations/"+i+".json"}));
  const inserts=[];
  const updates=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async first(){return {next_index:0};},async run(){if(sql.startsWith("INSERT OR IGNORE"))inserts.push({sql,values:this.values});else updates.push({sql,values:this.values});return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    const idx=Number(value.match(/(\d+)\.json$/)?.[1]||0);
    const country=destinations[idx];
    return new Response(JSON.stringify({iso2:country.iso2,meta:{primarySources:[
      {type:"government",name:"Government Immigration",url:"https://gov.example/"+country.iso2},
      {type:"igo",name:"International Organization",url:"https://igo.example/"+country.iso2},
      {type:"other",name:"Commercial blog",url:"https://blog.example/"+country.iso2}
    ]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    assert.equal(result.totalDestinations,120);
    assert.equal(result.countriesProcessed,2);
    assert.equal(result.sourceLinksRegistered,4);
    assert.equal(result.nextIndex,2);
    assert.equal(inserts.length,4);
    assert.ok(inserts.every(item=>item.sql.includes("INSERT OR IGNORE")));
    assert.ok(inserts.every(item=>item.values[3]==="visa"));
    assert.ok(inserts.every(item=>item.values[7]===168));
    assert.equal(updates.length,1);
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync pauses after a complete weekly pass",async()=>{
  const originalFetch=globalThis.fetch;let requested=0;
  globalThis.fetch=async()=>{requested++;return new Response(JSON.stringify({destinations:Array.from({length:120},(_,i)=>({iso2:"US",name:"United States",url:"https://travelrequirements.info/data/destinations/"+i+".json"}))}),{status:200,headers:{"content-type":"application/json"}});};
  const DB={prepare(){return {bind(){return this;},async first(){return {next_index:0,last_sync_at:new Date().toISOString()};},async run(){throw new Error("fresh catalogue should not write");}};}};
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.equal(result.skipped,true);
    assert.equal(result.reason,"GLOBAL_REFERENCE_SYNC_FRESH");
    assert.equal(requested,1,"only the small catalogue index is checked before the weekly pause");
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync advances past a failed country instead of blocking 120+ coverage",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:i===0?"US":i===1?"CA":"MX",name:"Country "+i,url:"https://travelrequirements.info/data/destinations/"+i+".json"}));
  const updates=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async first(){return {next_index:0};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state"))updates.push(this.values);return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value.endsWith("/0.json"))return new Response("unavailable",{status:503});
    return new Response(JSON.stringify({iso2:"CA",meta:{primarySources:[{type:"government",name:"Canada Immigration",url:"https://canada.example/immigration"}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    assert.equal(result.failed,1);
    assert.equal(result.countriesProcessed,2);
    assert.equal(result.nextIndex,2,"the cursor must move past a failed country");
    assert.equal(updates.length,1);
    assert.equal(updates[0][0],2);
    assert.equal(updates[0][2],null,"a failed partial pass must not be marked as a completed weekly sync");
  }finally{globalThis.fetch=originalFetch;}
});
