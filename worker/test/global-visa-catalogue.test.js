import test from "node:test";
import assert from "node:assert/strict";
import { getVisaDocumentTypes, normalizeGlobalVisaSource, syncGlobalVisaSources, listGlobalVisaSyncFailures } from "../src/global-visa-catalogue.js";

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
  const countryInventory=[];
  const updates=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {next_index:0};},async run(){if(sql.startsWith("INSERT OR IGNORE"))inserts.push({sql,values:this.values});else if(sql.includes("visa_reference_countries"))countryInventory.push({sql,values:this.values});else if(sql.startsWith("UPDATE visa_reference_sync_state"))updates.push({sql,values:this.values});return {meta:{changes:1}};}};return statement;}};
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
    assert.equal(countryInventory.length,3,"the full deduplicated country inventory must be recorded in the first sync cycle, not only the source batch");
    assert.deepEqual(countryInventory.map(item=>item.values[0]),["US","CA","AA"]);
    assert.ok(countryInventory.every(item=>item.sql.includes("ON CONFLICT(country_code) DO UPDATE")));
    assert.ok(inserts.every(item=>item.sql.includes("INSERT OR IGNORE")));
    assert.ok(inserts.every(item=>item.values[3]==="visa"));
    assert.ok(inserts.every(item=>item.values[7]===168));
    assert.equal(updates.length,1);
  }finally{globalThis.fetch=originalFetch;}
});

test("scheduled global visa source sync defaults to a 12-country fetch batch",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,index)=>({
    iso2:String.fromCharCode(65+Math.floor(index/26))+String.fromCharCode(65+index%26),
    name:"Country "+index,
    url:"https://travelrequirements.info/data/destinations/"+index+".json"
  }));
  let recordFetches=0;
  const DB={prepare(sql){return {bind(){return this;},
    async all(){return {results:[]};},
    async first(){return {next_index:0,cycle_failed_count:0};},
    async run(){return {meta:{changes:1}};}
  };}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    recordFetches++;
    const index=Number(value.match(/(\d+)\.json$/)?.[1]||0);
    const destination=destinations[index];
    return new Response(JSON.stringify({iso2:destination.iso2,meta:{primarySources:[]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.equal(result.totalDestinations,120);
    assert.equal(result.countriesProcessed,12);
    assert.equal(result.nextIndex,12);
    assert.equal(recordFetches,12);
    assert.equal(result.failed,0);
  }finally{globalThis.fetch=originalFetch;}
});

test("scheduled visa sync retries open failed countries without stalling the regular cursor",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,index)=>({
    iso2:String.fromCharCode(65+Math.floor(index/26))+String.fromCharCode(65+index%26),
    name:"Country "+index,
    url:"https://travelrequirements.info/data/destinations/"+index+".json"
  }));
  const fetched=[];
  const DB={prepare(sql){return {values:[],bind(...values){this.values=values;return this;},
    async all(){
      if(sql.includes("visa_reference_sync_failures"))return {results:[{country_code:destinations[2].iso2}]};
      return {results:[]};
    },
    async first(){return {next_index:60,cycle_failed_count:0};},
    async run(){return {meta:{changes:1}};}
  };}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    const index=Number(value.slice(value.lastIndexOf("/")+1).replace(".json",""));
    fetched.push(index);
    const destination=destinations[index];
    return new Response(JSON.stringify({iso2:destination.iso2,meta:{primarySources:[]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.ok(fetched.includes(2),"the previously failed country should be retried immediately");
    assert.deepEqual(fetched.filter(index=>index>=60&&index<120),[60,61,62,63,64,65,66,67,68,69,70]);
    assert.equal(result.countriesProcessed,12);
    assert.equal(result.nextIndex,71,"retry work must not advance or skip the regular rotation");
    assert.equal(result.failed,0);
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync pauses after a complete weekly pass",async()=>{
  const originalFetch=globalThis.fetch;let requested=0;
  globalThis.fetch=async()=>{requested++;return new Response(JSON.stringify({destinations:Array.from({length:120},(_,i)=>({iso2:"US",name:"United States",url:"https://travelrequirements.info/data/destinations/"+i+".json"}))}),{status:200,headers:{"content-type":"application/json"}});};
  const DB={prepare(sql){return {bind(){return this;},async all(){return {results:sql.includes("visa_reference_countries")?[{country_code:"US"}]:[]};},async first(){return {next_index:0,last_sync_at:new Date().toISOString()};},async run(){throw new Error("fresh catalogue should not write");}};}};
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
  const failureWrites=[];
  let failedCountryAttempts=0;
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {next_index:0};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state"))updates.push(this.values);if(sql.startsWith("INSERT INTO visa_reference_sync_failures"))failureWrites.push({sql,values:this.values});return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value.endsWith("/0.json")){failedCountryAttempts++;return new Response("unavailable",{status:503});}
    return new Response(JSON.stringify({iso2:"CA",meta:{primarySources:[{type:"government",name:"Canada Immigration",url:"https://canada.example/immigration"}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    assert.equal(result.failed,1);
    assert.equal(failureWrites.length,1,"each failed country must be persisted for durable diagnosis");
    assert.ok(failureWrites[0].sql.includes("ON CONFLICT(sync_key,country_code,source_url) DO UPDATE"));
    assert.ok(failureWrites[0].sql.includes("attempts=visa_reference_sync_failures.attempts+excluded.attempts"));
    assert.equal(failureWrites[0].values[4],503,"the persisted HTTP status must remain numeric");
    assert.equal(failureWrites[0].values[5],"HTTP_503","the normalized error code is stored after the HTTP status");
    assert.equal(failureWrites[0].values[6],3,"the persisted attempt count must include all retries");
    assert.equal(failedCountryAttempts,3,"transient HTTP 503 failures must be retried twice before being recorded");
    assert.deepEqual(result.failedCountries.map(item=>({countryCode:item.countryCode,httpStatus:item.httpStatus})),[{countryCode:"US",httpStatus:503}]);
    assert.equal(result.countriesProcessed,2);
    assert.equal(result.nextIndex,2,"the cursor must move past a failed country");
    assert.equal(updates.length,1);
    assert.equal(updates[0][0],2);
    assert.equal(updates[0][2],null,"a failed partial pass must not be marked as a completed weekly sync");
    assert.equal(updates[0][4],1,"the failure count must persist across the full source rotation");
  }finally{globalThis.fetch=originalFetch;}
});

test("visa sync retries retain cumulative attempts and actionable network error details",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,index)=>({
    iso2:String.fromCharCode(65+Math.floor(index/26))+String.fromCharCode(65+index%26),
    name:"Country "+index,
    url:"https://travelrequirements.info/data/destinations/"+index+".json"
  }));
  const failureWrites=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},
    async all(){if(sql.includes("visa_reference_sync_failures"))return {results:[{country_code:destinations[2].iso2}]};return {results:[]};},
    async first(){return {next_index:40,cycle_failed_count:0};},
    async run(){if(sql.startsWith("INSERT INTO visa_reference_sync_failures"))failureWrites.push({sql,values:this.values});return {meta:{changes:1}};}
  };return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    throw new TypeError("fetch failed",{cause:{code:"ECONNRESET"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:1});
    assert.equal(result.failed,1);
    assert.equal(failureWrites.length,1);
    assert.ok(failureWrites[0].sql.includes("attempts=visa_reference_sync_failures.attempts+excluded.attempts"),"retries must accumulate, not reset, historical attempt counts");
    assert.equal(failureWrites[0].values[6],3,"three network attempts in this invocation must be added to the historical count");
    assert.match(failureWrites[0].values[5],/NETWORK_TYPERROR_ECONNRESET|NETWORK_TYPEERROR_ECONNRESET/,"the failure code must preserve a useful network cause");
    assert.ok(result.failedCountries[0].error.includes("ECONNRESET"));
    assert.equal(result.nextIndex,40,"retry-only work must not advance the regular cursor");
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync does not mark a rotation fresh when an earlier batch failed",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:"US",name:"Country "+i,url:"https://travelrequirements.info/data/destinations/"+i+".json"}));
  let state={next_index:0,total_destinations:120,last_sync_at:null,cycle_failed_count:0};
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){if(sql.includes("SELECT COUNT(*) AS total FROM visa_reference_sync_failures"))return {total:1};return {...state};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state")){state={next_index:this.values[0],total_destinations:this.values[1],last_sync_at:this.values[2],cycle_failed_count:this.values[4]};}return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value.endsWith("/0.json"))return new Response("temporary source failure",{status:503});
    return new Response(JSON.stringify({iso2:"US",meta:{primarySources:[{type:"government",name:"Government Immigration",url:"https://gov.example/immigration"}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    let result;
    for(let batch=0;batch<4;batch++)result=await syncGlobalVisaSources({DB},{batchSize:30});
    assert.equal(result.cycleComplete,true);
    assert.equal(result.cycleFailedCount,1);
    assert.equal(state.next_index,0);
    assert.equal(state.last_sync_at,null,"a rotation with any failed country must not be marked fresh for seven days");
    assert.equal(state.cycle_failed_count,0,"the failed count resets only after the incomplete rotation is recorded");
  }finally{globalThis.fetch=originalFetch;}
});

test("completed visa sync cycle clears stale failure count when every failed country recovered on retry",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,index)=>({iso2:String.fromCharCode(65+Math.floor(index/26))+String.fromCharCode(65+index%26),name:"Country "+index,url:"https://travelrequirements.info/data/destinations/"+index+".json"}));
  const writes=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){if(sql.includes("FROM visa_reference_sync_failures WHERE sync_key=? AND resolved_at IS NULL ORDER BY"))return {results:[{country_code:destinations[2].iso2}]};if(sql.includes("FROM visa_reference_countries"))return {results:destinations.map(item=>({country_code:item.iso2,country_name:item.name}))};return {results:[]};},async first(){if(sql.includes("SELECT next_index,total_destinations"))return {next_index:109,total_destinations:120,last_sync_at:null,cycle_failed_count:1,last_cycle_completed_at:null,last_cycle_failed_count:1};if(sql.includes("SELECT COUNT(*) AS total FROM visa_reference_sync_failures"))return {total:0};return null;},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state"))writes.push({sql,values:this.values});return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    const index=Number(value.slice(value.lastIndexOf("/")+1).replace(".json",""));
    return new Response(JSON.stringify({iso2:destinations[index].iso2,meta:{primarySources:[]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.equal(result.cycleComplete,true);
    assert.equal(result.failed,0);
    assert.equal(result.cycleFailedCount,0,"a recovered failure must not poison the completed cycle");
    assert.equal(result.lastCycleFailedCount,0);
    assert.ok(result.lastSyncAt,"a complete rotation with no open failures can be marked fresh");
    assert.equal(writes.length,1);
    assert.equal(writes[0].values[2],result.lastAttemptAt);
    assert.equal(writes[0].values[7],0);
  }finally{globalThis.fetch=originalFetch;}
});

test("global source sync imports only government-labelled eVisa portal candidates",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:i===0?"US":"CA",name:i===0?"United States":"Canada",url:"https://travelrequirements.info/data/destinations/"+i+".json"}));
  const portalDestinations=[
    {iso2:"US",name:"United States",programmes:[
      {site_type:"government",site_label:"Official ESTA",official_url:"https://esta.cbp.dhs.gov/",status:"active"},
      {site_type:"third_party",site_label:"Commercial visa agent",official_url:"https://agent.example/us",status:"active"}
    ]},
    {iso2:"CA",name:"Canada",programmes:[
      {site_type:"government",site_label:"Official eTA",official_url:"https://eta.canada.ca/",status:"active"}
    ]}
  ];
  const inserts=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[{country_code:"US"},{country_code:"CA"}]};},async first(){return {next_index:0,cycle_failed_count:0};},async run(){if(sql.startsWith("INSERT OR IGNORE"))inserts.push(this.values);return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:portalDestinations}),{status:200,headers:{"content-type":"application/json"}});
    const idx=Number(value.match(/(\d+)\.json$/)?.[1]||0),country=destinations[idx];
    return new Response(JSON.stringify({iso2:country.iso2,meta:{primarySources:[]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    const portalRows=inserts.filter(row=>String(row[0]).startsWith("global-pp-"));
    assert.equal(result.portalDestinations,2);
    assert.equal(result.portalCountriesProcessed,2);
    assert.equal(result.portalLinksRegistered,2);
    assert.equal(portalRows.length,2);
    assert.ok(portalRows.every(row=>String(row[6]).startsWith("https://")));
    assert.ok(portalRows.every(row=>String(row[5]).includes("Passport Privilege CC BY 4.0")));
    assert.ok(!portalRows.some(row=>String(row[6]).includes("agent.example")),"third-party portals must not be imported as government sources");
  }finally{globalThis.fetch=originalFetch;}
});

test("country-specific visa document type API returns source-linked names for the issuing country",async()=>{
  const originalFetch=globalThis.fetch;
  const record={iso2:"DZ",names:{common:"Algeria"},meta:{lastUpdated:"2026-10-12"},visaTypes:[
    {id:"embassy-tourist",name:"Tourist visa",category:"tourist",method:"embassy",source:{url:"https://www.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria",name:"Algeria Ministry of Foreign Affairs",type:"government",lastVerified:"2026-10-09"}},
    {id:"embassy-business",name:"Business visa",category:"business",method:"embassy",source:{url:"https://www.mfa.gov.dz/services-for-foreigners/entry-visa-to-algeria",name:"Algeria Ministry of Foreign Affairs",type:"government",lastVerified:"2026-10-09"}}
  ]};
  globalThis.fetch=async url=>{
    if(String(url)==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({attribution:"TravelRequirements CC BY 4.0",destinations:[{iso2:"DZ",name:"Algeria",url:"https://travelrequirements.info/data/destinations/algeria.json"}]}),{status:200,headers:{"content-type":"application/json"}});
    if(String(url)==="https://travelrequirements.info/data/destinations/algeria.json")return new Response(JSON.stringify(record),{status:200,headers:{"content-type":"application/json"}});
    throw new Error("Unexpected external fetch "+String(url));
  };
  try{
    const result=await getVisaDocumentTypes("DZ");
    assert.equal(result.status,"COUNTRY_VISA_TYPES_AVAILABLE");
    assert.equal(result.issuerCountry,"DZ");
    assert.equal(result.countryName,"Algeria");
    assert.equal(result.types.length,2);
    assert.equal(result.types[0].sourceType,"government");
    assert.equal(result.types[0].lastVerified,"2026-10-09");
    assert.equal(result.classification,"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED");
    assert.match(result.attribution,/CC BY 4.0/);
  }finally{globalThis.fetch=originalFetch;}
});
test("country-specific visa document type API rejects untrusted destination URLs from the manifest",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({destinations:[{iso2:"DZ",name:"Algeria",url:"https://evil.example/data/destinations/algeria.json"}]}),{status:200,headers:{"content-type":"application/json"}});
  try{
    const result=await getVisaDocumentTypes("DZ");
    assert.equal(result.status,"REFERENCE_URL_REJECTED");
    assert.deepEqual(result.types,[]);
  }finally{globalThis.fetch=originalFetch;}
});

test("fresh source sync still backfills every missing country in the global inventory",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({
    iso2:String.fromCharCode(65+Math.floor(i/26))+String.fromCharCode(65+i%26),
    name:"Country "+i,
    url:"https://travelrequirements.info/data/destinations/"+i+".json"
  }));
  const inserted=[];
  globalThis.fetch=async url=>{
    assert.equal(String(url),"https://travelrequirements.info/data/index.json","a fresh source rotation must not fetch each country record");
    return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
  };
  const DB={prepare(sql){return {
    values:[],bind(...values){this.values=values;return this;},
    async all(){return {results:[]};},
    async first(){return {next_index:0,last_sync_at:new Date().toISOString()};},
    async run(){if(sql.includes("visa_reference_countries")){inserted.push(this.values);return {meta:{changes:1}};}throw new Error("fresh source sync must not write rotation state or fetch records");}
  };}};
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.equal(result.skipped,true);
    assert.equal(result.countryInventoryCount,120);
    assert.equal(result.countriesAdded,120);
    assert.equal(inserted.length,120);
    assert.equal(inserted[0][0],"AA");
    assert.equal(inserted[119][0],"EP");
  }finally{globalThis.fetch=originalFetch;}
});


test("unified visa intelligence combines destination, transit, passport matrix, residence-document issuers and portal candidates",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:199},(_,i)=>{
    const code=i===0?"MX":i===1?"US":i===2?"CA":"A"+String(i).padStart(1,"0");
    const slug=i===0?"mexico":i===1?"united-states":i===2?"canada":"country-"+i;
    return {iso2:code,name:i===0?"Mexico":i===1?"United States":i===2?"Canada":"Country "+i,region:"test",url:"https://travelrequirements.info/data/destinations/"+slug+".json",page:"https://travelrequirements.info/en/destination/"+slug+"/",lastUpdated:"2026-10-22"};
  });
  const index={version:"1.3.0",dateModified:"2026-10-22",coverage:{destinations:199,passports:199,matrixRows:39601,sources:19107},destinations};
  const makeRecord=(code,name)=>({iso2:code,names:{common:name},visaPolicy:{byPassport:{VN:{status:"visa_required",visaTypes:["tourist"]}}},visaTypes:[{id:"tourist",name:"Tourist visa",category:"tourist",method:"evisa",stayDays:30,validityDays:90,entries:"single",applyUrl:"https://"+code.toLowerCase()+".gov.example/apply",source:{name:name+" Immigration",url:"https://"+code.toLowerCase()+".gov.example/visa",type:"government",lastVerified:"2026-10-20"}}],meta:{lastUpdated:"2026-10-22",primarySources:[{name:name+" Immigration",type:"government",url:"https://"+code.toLowerCase()+".gov.example/immigration",lastVerified:"2026-10-20"}]}});
  const records={mexico:makeRecord("MX","Mexico"),"united-states":makeRecord("US","United States"),canada:{...makeRecord("CA","Canada"),visaTypes:[{id:"pr",name:"Permanent resident card",category:"residence",method:"residence_permit",source:{name:"Canada Immigration",url:"https://canada.ca/immigration",type:"government",lastVerified:"2026-10-20"}}]}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify(index),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({last_checked:"2026-10-21",destinations:[{iso2:"MX",programmes:[{site_type:"government",site_label:"Mexico eVisa",official_url:"https://www.inm.gob.mx/",status:"active"},{site_type:"third_party",site_label:"Visa agent",official_url:"https://agent.example/",status:"active"}]}]}),{status:200,headers:{"content-type":"application/json"}});
    const slug=value.split("/").pop().replace(".json","");
    const record=records[slug];
    if(!record)throw new Error("Unexpected destination record "+value);
    return new Response(JSON.stringify(record),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const {getVisaIntelligenceBundle}=await import("../src/global-visa-catalogue.js");
    const result=await getVisaIntelligenceBundle({destination:"MX",passportNationality:"VN",transitCountry:"US",documentIssuers:["CA"]});
    assert.equal(result.ok,true);
    assert.equal(result.status,"REFERENCE_BUNDLE_READY");
    assert.equal(result.coverage.providerDestinations,199);
    assert.equal(result.coverage.providerVisaMatrixRows,39601);
    assert.equal(result.coverage.providerSourceRecords,19107);
    assert.equal(result.coverage.requestedJurisdictions,2);
    assert.deepEqual(result.jurisdictions.map(item=>item.countryCode),["MX","US"]);
    assert.equal(result.jurisdictions[0].passportAssessment.status,"visa_required");
    assert.equal(result.jurisdictions[0].visaTypes[0].stayDays,30);
    assert.equal(result.jurisdictions[0].visaTypes[0].applyUrl,"https://mx.gov.example/apply");
    assert.equal(result.jurisdictions[1].countryName,"United States");
    assert.equal(result.documentCatalogues.length,1);
    assert.equal(result.documentCatalogues[0].issuerCountry,"CA");
    assert.equal(result.documentCatalogues[0].types[0].name,"Permanent resident card");
    assert.equal(result.portalCandidates.some(item=>item.classification==="GOVERNMENT_PORTAL_CANDIDATE_NEEDS_REVIEW"),true);
    assert.equal(result.portalCandidates.some(item=>item.classification==="THIRD_PARTY_PORTAL_NOT_OFFICIAL"),true);
    assert.equal(result.classification,"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED");
    assert.match(result.attribution,/CC BY 4.0/);
  }finally{globalThis.fetch=originalFetch;}
});

test("unified visa intelligence rejects incomplete passport and destination profiles",async()=>{
  const {getVisaIntelligenceBundle}=await import("../src/global-visa-catalogue.js");
  const result=await getVisaIntelligenceBundle({destination:"MEX",passportNationality:"VN"});
  assert.equal(result.ok,false);
  assert.equal(result.status,"INVALID_TRAVEL_PROFILE");
});

test("admin visa sync diagnostics paginate and filter failure history without treating it as verified rules",async()=>{
  const calls=[];
  const DB={prepare(sql){const statement={sql,values:[],bind(...values){this.values=values;return this;},async first(){calls.push({sql:this.sql,values:this.values});if(this.sql.includes("SUM(CASE"))return {total:4,open:2};return {total:1};},async all(){calls.push({sql:this.sql,values:this.values});return {results:[{country_code:"MX",http_status:503,error_code:"HTTP_503",attempts:3,resolved_at:null}]};}};return statement;}};
  const result=await listGlobalVisaSyncFailures({DB},{page:2,pageSize:10,status:"open",countryCode:"mx"});
  assert.equal(result.ok,true);
  assert.equal(result.summary.recorded,4);
  assert.equal(result.summary.open,2);
  assert.equal(result.total,1);
  assert.equal(result.failures[0].country_code,"MX");
  assert.equal(result.failures[0].http_status,503);
  assert.match(calls[2].sql,/resolved_at IS NULL/);
  assert.match(calls[2].sql,/country_code=\?/);
  assert.deepEqual(calls[2].values,["travelrequirements-primary-sources","MX",10,10]);

  const fractional=await listGlobalVisaSyncFailures({DB},{page:"2.9",pageSize:"10.9",status:"open",countryCode:"MX"});
  assert.equal(fractional.page,2,"page numbers must be normalized to whole integers");
  assert.equal(fractional.pageSize,10,"page sizes must be normalized to whole integers");
  assert.deepEqual(calls[5].values,["travelrequirements-primary-sources","MX",10,10],"fractional query values must never reach SQLite LIMIT/OFFSET");
});


test("global visa source sync records malformed and untrusted destination URLs as failures instead of silently completing a cycle",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=[
    {iso2:"US",name:"United States",url:"not-a-url"},
    {iso2:"CA",name:"Canada",url:"https://attacker.example/data/destinations/canada.json"},
    ...Array.from({length:118},(_,i)=>({iso2:"MX",name:"Mexico",url:"https://travelrequirements.info/data/destinations/"+(i+2)+".json"}))
  ];
  const failureWrites=[],stateUpdates=[];
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")throw new Error("optional portal catalogue unavailable");
    if(value.includes("/0.json")||value.includes("/1.json"))throw new Error("untrusted record URL must never be fetched");
    return new Response(JSON.stringify({iso2:"MX",meta:{primarySources:[]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {next_index:0,cycle_failed_count:0};},async run(){if(sql.startsWith("INSERT INTO visa_reference_sync_failures"))failureWrites.push({sql,values:this.values});if(sql.startsWith("UPDATE visa_reference_sync_state"))stateUpdates.push(this.values);return {meta:{changes:1}};}};return statement;}};
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    assert.equal(result.failed,2);
    assert.equal(result.skipped,0,"invalid provider records must not be silently counted as successful skips");
    assert.deepEqual(result.failedCountries.map(item=>item.error),["INVALID_DESTINATION_RECORD_URL","UNTRUSTED_DESTINATION_RECORD_URL"]);
    assert.equal(failureWrites.length,2,"both malformed and untrusted index entries must be durably diagnosed");
    assert.ok(failureWrites.every(item=>item.values[4]===null));
    assert.equal(result.nextIndex,2,"the rotation still advances beyond bad provider entries");
    assert.equal(stateUpdates[0][2],null,"a batch containing invalid records must not mark the rotation fresh");
    assert.equal(stateUpdates[0][4],2,"invalid records count toward the incomplete rotation");
  }finally{globalThis.fetch=originalFetch;}
});


test("global visa source sync retains the last completed cycle outcome after resetting the active counter",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:120},(_,i)=>({iso2:"US",name:"Country "+i,url:"invalid-record-url"}));
  const writes=[];
  let state={next_index:0,last_sync_at:null,cycle_failed_count:0,last_cycle_completed_at:"2026-12-01T00:00:00.000Z",last_cycle_failed_count:7};
  const stateSelects=[];
  const DB={prepare(sql){if(sql.startsWith("SELECT next_index,total_destinations,last_sync_at,cycle_failed_count"))stateSelects.push(sql);const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){if(sql.includes("SELECT COUNT(*) AS total FROM visa_reference_sync_failures"))return {total:120};return {...state};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state")){writes.push({sql,values:this.values});state={next_index:this.values[0],last_sync_at:this.values[2],cycle_failed_count:this.values[4],last_attempt_at:this.values[5],last_cycle_completed_at:this.values[6],last_cycle_failed_count:this.values[7]};}return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    if(String(url)==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(String(url)==="https://passportprivilege.co/data/official-visa-sites.json")throw new Error("optional portal catalogue unavailable");
    throw new Error("invalid destination records must never be fetched");
  };
  try{
    const firstBatch=await syncGlobalVisaSources({DB},{batchSize:60});
    assert.equal(firstBatch.lastCycleCompletedAt,"2026-12-01T00:00:00.000Z","a partial rotation must retain the previous completed-cycle timestamp");
    assert.equal(firstBatch.lastCycleFailedCount,7,"a partial rotation must retain the previous completed-cycle failure count");
    assert.ok(stateSelects[0].includes("last_cycle_completed_at,last_cycle_failed_count"),"the state query must load the prior cycle outcome columns");
    const result=await syncGlobalVisaSources({DB},{batchSize:60});
    assert.equal(result.cycleComplete,true);
    assert.equal(result.cycleFailedCount,120);
    assert.equal(result.nextIndex,0);
    assert.equal(result.lastCycleFailedCount,120);
    assert.ok(result.lastAttemptAt);
    assert.equal(result.lastCycleCompletedAt,result.lastAttemptAt);
    assert.equal(writes.length,2);
    assert.equal(writes[1].values[4],0,"the active cycle counter resets for the next rotation");
    assert.equal(writes[1].values[5],result.lastAttemptAt);
    assert.equal(writes[1].values[6],result.lastAttemptAt);
    assert.equal(writes[1].values[7],120,"the completed failed-cycle outcome must remain available after reset");
  }finally{globalThis.fetch=originalFetch;}
});
