import test from "node:test";
import assert from "node:assert/strict";
import { getVisaDocumentTypes, normalizeGlobalVisaSource, syncGlobalVisaSources } from "../src/global-visa-catalogue.js";

function uniqueCountryCodes(count, preferred = ["US","CA"]) {
  const codes = [...new Set(preferred)];
  for (let first = 65; first <= 90 && codes.length < count; first++) {
    for (let second = 65; second <= 90 && codes.length < count; second++) {
      const code = String.fromCharCode(first) + String.fromCharCode(second);
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes.slice(0,count);
}
function makeDestinations(count, preferred = ["US","CA"]) {
  return uniqueCountryCodes(count,preferred).map((iso2,index)=>({
    iso2,
    name:index===0?"United States":index===1?"Canada":"Country "+index,
    url:"https://travelrequirements.info/data/destinations/"+index+".json"
  }));
}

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
  const destinations=makeDestinations(185);
  const inserts=[];
  const countryInventory=[];
  const updates=[];
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {next_index:0};},async run(){if(sql.startsWith("INSERT OR IGNORE"))inserts.push({sql,values:this.values});else if(sql.includes("visa_reference_countries"))countryInventory.push({sql,values:this.values});else updates.push({sql,values:this.values});return {meta:{changes:1}};}};return statement;}};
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
    assert.equal(result.totalDestinations,185);
    assert.equal(result.countriesProcessed,2);
    assert.equal(result.sourceLinksRegistered,4);
    assert.equal(result.nextIndex,2);
    assert.equal(inserts.length,4);
    assert.equal(countryInventory.length,185,"all unique countries must be recorded in the inventory, not only the source batch");
    assert.deepEqual(countryInventory.map(item=>item.values[0]),uniqueCountryCodes(185));
    assert.equal(result.countryInventoryCount,185);
    assert.ok(countryInventory.every(item=>item.sql.includes("ON CONFLICT(country_code) DO UPDATE")));
    assert.ok(inserts.every(item=>item.sql.includes("INSERT OR IGNORE")));
    assert.ok(inserts.every(item=>item.values[3]==="visa"));
    assert.ok(inserts.every(item=>item.values[7]===168));
    assert.equal(updates.length,1);
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync pauses after a complete weekly pass",async()=>{
  const originalFetch=globalThis.fetch;let requested=0;
  const destinations=makeDestinations(185);
  globalThis.fetch=async()=>{requested++;return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});};
  const DB={prepare(sql){return {bind(){return this;},async all(){return {results:sql.includes("visa_reference_countries")?destinations.map(item=>({country_code:item.iso2})):[]};},async first(){return {next_index:0,last_sync_at:new Date().toISOString()};},async run(){throw new Error("fresh catalogue should not write");}};}};
  try{
    const result=await syncGlobalVisaSources({DB});
    assert.equal(result.skipped,true);
    assert.equal(result.reason,"GLOBAL_REFERENCE_SYNC_FRESH");
    assert.equal(requested,1,"only the small catalogue index is checked before the weekly pause");
  }finally{globalThis.fetch=originalFetch;}
});

test("global visa source sync advances past a failed country instead of blocking 185+ coverage",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=makeDestinations(185);
  const updates=[];
  let failedCountryAttempts=0;
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {next_index:0};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state"))updates.push(this.values);return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    const index=Number(value.match(/(\d+)\.json$/)?.[1]||0);
    if(index===0){failedCountryAttempts++;return new Response("unavailable",{status:503});}
    return new Response(JSON.stringify({iso2:destinations[index].iso2,meta:{primarySources:[{type:"government",name:"Government Immigration",url:"https://gov.example/"+destinations[index].iso2}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await syncGlobalVisaSources({DB},{batchSize:2});
    assert.equal(result.failed,1);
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

test("global visa source sync does not mark a rotation fresh when an earlier batch failed",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=makeDestinations(185);
  let state={next_index:0,total_destinations:185,last_sync_at:null,cycle_failed_count:0};
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:[]};},async first(){return {...state};},async run(){if(sql.startsWith("UPDATE visa_reference_sync_state")){state={next_index:this.values[0],total_destinations:this.values[1],last_sync_at:this.values[2],cycle_failed_count:this.values[4]};}return {meta:{changes:1}};}};return statement;}};
  globalThis.fetch=async url=>{
    const value=String(url);
    if(value==="https://travelrequirements.info/data/index.json")return new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
    if(value==="https://passportprivilege.co/data/official-visa-sites.json")return new Response(JSON.stringify({destinations:[]}),{status:200,headers:{"content-type":"application/json"}});
    const index=Number(value.match(/(\d+)\.json$/)?.[1]||0);
    if(index===0)return new Response("temporary source failure",{status:503});
    return new Response(JSON.stringify({iso2:destinations[index].iso2,meta:{primarySources:[{type:"government",name:"Government Immigration",url:"https://gov.example/"+destinations[index].iso2}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    let result;
    for(const batchSize of [30,30,30,30,30,30,5])result=await syncGlobalVisaSources({DB},{batchSize});
    assert.equal(result.cycleComplete,true);
    assert.equal(result.cycleFailedCount,1);
    assert.equal(state.next_index,0);
    assert.equal(state.last_sync_at,null,"a rotation with any failed country must not be marked fresh for seven days");
    assert.equal(state.cycle_failed_count,0,"the failed count resets only after the incomplete rotation is recorded");
  }finally{globalThis.fetch=originalFetch;}
});

test("global source sync imports only government-labelled eVisa portal candidates",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=makeDestinations(185);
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
  const DB={prepare(sql){const statement={values:[],bind(...values){this.values=values;return this;},async all(){return {results:sql.includes("visa_reference_countries")?destinations.map(item=>({country_code:item.iso2})):[]};},async first(){return {next_index:0,cycle_failed_count:0};},async run(){if(sql.startsWith("INSERT OR IGNORE"))inserts.push(this.values);return {meta:{changes:1}};}};return statement;}};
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
  const destinations=Array.from({length:185},(_,i)=>({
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
    assert.equal(result.countryInventoryCount,185);
    assert.equal(result.countriesAdded,185);
    assert.equal(inserted.length,185);
    assert.equal(inserted[0][0],"AA");
    assert.equal(inserted[119][0],"EP");
  }finally{globalThis.fetch=originalFetch;}
});


test("unified visa intelligence combines destination, transit, passport matrix, residence-document issuers and portal candidates",async()=>{
  const originalFetch=globalThis.fetch;
  const codes=uniqueCountryCodes(199,["MX","US","CA"]);
  const destinations=codes.map((code,i)=>{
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
    assert.equal(result.coverage.providerDestinationRecords,199);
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

test("global source sync rejects duplicate provider rows that do not represent 185 unique countries",async()=>{
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:185},(_,index)=>({iso2:index===0?"US":index===1?"CA":"AA",name:"Repeated country "+index,url:"https://travelrequirements.info/data/destinations/"+index+".json"}));
  globalThis.fetch=async()=>new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
  const DB={prepare(){throw new Error("D1 must not be touched for an invalid duplicate country catalogue");}};
  try{
    await assert.rejects(syncGlobalVisaSources({DB}),/185 unique ISO-3166-1 alpha-2 destinations/);
  }finally{globalThis.fetch=originalFetch;}
});

test("unified visa intelligence rejects a 185-row manifest with fewer than 185 unique countries",async()=>{
  const {getVisaIntelligenceBundle}=await import("../src/global-visa-catalogue.js");
  const originalFetch=globalThis.fetch;
  const destinations=Array.from({length:185},(_,index)=>({iso2:index===0?"US":index===1?"CA":"AA",name:"Repeated country "+index,url:"https://travelrequirements.info/data/destinations/"+index+".json"}));
  globalThis.fetch=async()=>new Response(JSON.stringify({destinations}),{status:200,headers:{"content-type":"application/json"}});
  try{
    const result=await getVisaIntelligenceBundle({destination:"US",passportNationality:"VN"});
    assert.equal(result.ok,false);
    assert.match(result.detail,/185 unique ISO-3166-1 alpha-2 countries/);
  }finally{globalThis.fetch=originalFetch;}
});

test("unified visa intelligence rejects incomplete passport and destination profiles",async()=>{
  const {getVisaIntelligenceBundle}=await import("../src/global-visa-catalogue.js");
  const result=await getVisaIntelligenceBundle({destination:"MEX",passportNationality:"VN"});
  assert.equal(result.ok,false);
  assert.equal(result.status,"INVALID_TRAVEL_PROFILE");
});
