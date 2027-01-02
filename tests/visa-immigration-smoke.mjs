import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL=process.env.BASE_URL||"http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];
let checkPayload=null;
await page.route("**/api/aviation/airports**",route=>{
 const url=new URL(route.request().url()),country=url.searchParams.get("country"),offset=Number(url.searchParams.get("offset")||0);
 const airports=[
  {code:"LHR",iata:"LHR",icao:"EGLL",name:"London Heathrow Airport",country:"GB",city:"London",type:"large_airport",timeZone:"Europe/London"},
  {code:"JFK",iata:"JFK",icao:"KJFK",name:"John F Kennedy International Airport",country:"US",city:"New York",type:"large_airport",timeZone:"America/New_York"},
  {code:"KZZZ",iata:"",icao:"KZZZ",name:"Example Municipal Airfield",country:"US",city:"Example Town",type:"small_airport",timeZone:""},
  {code:"YYZ",iata:"YYZ",icao:"CYYZ",name:"Toronto Pearson International Airport",country:"CA",city:"Toronto",type:"large_airport",timeZone:"America/Toronto"},
  {code:"MEX",iata:"MEX",icao:"MMMX",name:"Mexico City International Airport",country:"MX",city:"Mexico City",type:"large_airport",timeZone:"America/Mexico_City"}
 ].filter(item=>item.country===country);
 return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"AIRPORTS_LIVE",airports:airports.slice(offset,offset+100),total:airports.length,limit:100,offset,license:"CC-BY-4.0"})});
});
await page.route("https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat",route=>route.fulfill({status:200,contentType:"text/plain",headers:{"access-control-allow-origin":"*"},body:'1,"Example Air",,AB,EXA,EXAMPLE,Exampleland,Y\n'}));
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/api/legal/coverage",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,coverage:{monitoredSources:45,countriesWithSources:45,publishedUpdates:0,verifiedVisaRules:0,verifiedApplicationRoutes:0,verifiedConsularOffices:0,changesAwaitingReview:0,sourcesAwaitingVerification:45},definitions:{}})}));
await page.route("**/api/visa/global-catalogue",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,classification:"GLOBAL_REFERENCE_CATALOGUE_NOT_FSG_LEGAL_VERIFICATION",coverage:{destinationCountries:199,passportNationalities:199,visaPortalDestinations:97,countriesWithGovernmentPortal:78},datasets:[{license:"CC-BY-4.0"}],countries:[{code:"MX",name:"Mexico",hasEntryRequirementsReference:true,passportNationalityAvailable:true}]})}));
await page.route("**/api/visa/official-portals**",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,lastChecked:"2026-12-25",destination:{iso2:"MX",name:"Mexico",programmes:[{kind:"e_visa",name:"Example government portal",site_type:"government",official_url:"https://www.inm.gob.mx/sae/publico/en/solicitud.html",source_url:"https://www.gob.mx/inm/",last_checked:"2026-12-25",link_check:"ok"}]}})}));
await page.route("**/api/visa/intelligence**",route=>{
 const url=new URL(route.request().url()),passport=url.searchParams.get("passport")||"VN";
 const jurisdictions=[{countryCode:"MX",countryName:"Mexico",status:"ASSESSMENT_REFERENCE_AVAILABLE",sourceUrl:"https://travelrequirements.info/en/destination/mexico/",passportAssessment:passport==="CA"?{requirement:"visa-free",notes:"Canadian passport reference record."}:{requirement:"embassy-visa",notes:"Vietnamese passport holders require a visitor visa unless an eligible alternative document applies."},visaTypes:passport==="CA"?[]:[{id:"visitor-visa",name:"Visitor Visa Without Permission to Work",category:"tourist",method:"embassy",stayDays:180,applyUrl:"https://consulmex.sre.gob.mx/",source:{url:"https://www.gob.mx/inm/"}}],primarySources:[{name:"Instituto Nacional de Migración",url:"https://www.gob.mx/inm/",lastVerified:"2026-12-25"}]},{countryCode:"US",countryName:"United States",status:"REFERENCE_AVAILABLE",sourceUrl:"https://travelrequirements.info/en/destination/united-states/",passportAssessment:{requirement:"unknown"},visaTypes:[],primarySources:[]}];
 return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,classification:"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED",coverage:{providerDestinations:199,providerPassports:199,providerVisaMatrixRows:39601,providerSourceRecords:19107},jurisdictions,documentCatalogues:[{issuerCountry:"CA",types:[{id:"canada-pr-card",name:"Canadian Permanent Resident Card",category:"residence",method:"residence_permit",sourceUrl:"https://www.canada.ca/"}]}],portalCandidates:[],providers:[{name:"TravelRequirements.info",documentation:"https://travelrequirements.info/",methodology:"https://travelrequirements.info/",distributions:{visaMatrix:"https://travelrequirements.info/data/visa-matrix.csv",sources:"https://travelrequirements.info/data/sources.csv"}}]})});
});
await page.route("**/api/visa/reference-data**",route=>{
 const requestUrl=new URL(route.request().url()),passport=requestUrl.searchParams.get("passport")||"VN",destination=requestUrl.searchParams.get("destination")||"MX",name=destination==="GB"?"United Kingdom":"Mexico";
 const assessment=passport==="CA"?{requirement:"visa-free",notes:"Canadian passport reference record.",source:{url:"https://www.gov.uk/"}}:{requirement:"embassy-visa",notes:"Vietnamese passport holders require a visitor visa unless an eligible alternative document applies.",quote:{text:"Official visa policy evidence.",url:"https://www.gob.mx/inm/"}};
 const visaTypes=passport==="CA"?[]:[{id:"visitor-visa",name:"Visitor Visa Without Permission to Work",category:"tourist",method:"embassy",stayDays:180,applyUrl:"https://consulmex.sre.gob.mx/",source:{url:"https://www.gob.mx/inm/",lastVerified:"2026-12-25"}}];
 return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,classification:"EXTERNAL_REFERENCE_NOT_FSG_VERIFIED",license:"CC-BY-4.0",attribution:"TravelRequirements.info · CC BY 4.0",datasetVersion:"1.3.0",destination:{iso2:destination,name,page:"https://travelrequirements.info/en/destination/"+(destination==="GB"?"united-kingdom":"mexico")+"/"},passportNationality:passport,passportAssessmentFound:true,passportAssessment:assessment,matchingVisaTypes:visaTypes,primarySources:[{name:destination==="GB"?"UK Government":"Instituto Nacional de Migración",type:"government",url:destination==="GB"?"https://www.gov.uk/":"https://www.gob.mx/inm",lastVerified:"2026-12-25"}],record:{names:{common:name},summary:name+" entry requirements reference.",meta:{lastUpdated:"2026-12-25"},entryRequirements:{passportValidity:{text:"Passport must be valid at immigration inspection.",source:{url:"https://www.gov.uk/"}}}}})});
});
await page.route("**/api/legal/sources",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,sources:[
 {id:"mx-dir",country_code:"MX",topic:"consular_directory",agency:"SRE",title:"Mexico embassy directory",url:"https://portales.sre.gob.mx/directorio/embajadas-de-mexico-en-el-exterior",last_checked_at:"2026-12-25",last_verified_at:null},
 {id:"us-dir",country_code:"US",topic:"consular_directory",agency:"U.S. Department of State",title:"U.S. embassies",url:"https://www.usembassy.gov/"},
 {id:"ca-dir",country_code:"CA",topic:"consular_directory",agency:"Global Affairs Canada",title:"Canada consular directory",url:"https://travel.gc.ca/assistance/embassies-consulates"},
 {id:"gb-dir",country_code:"GB",topic:"consular_directory",agency:"FCDO",title:"UK embassy directory",url:"https://www.gov.uk/world/embassies"},
 {id:"es-dir",country_code:"ES",topic:"consular_directory",agency:"MAEC",title:"Spain consular services",url:"https://www.exteriores.gob.es/en/ServiciosAlCiudadano/Paginas/Servicios-consulares.aspx"},
 {id:"vn-dir",country_code:"VN",topic:"consular_directory",agency:"Vietnam MFA",title:"Vietnam consular portal",url:"https://lanhsuvietnam.gov.vn/"},
 {id:"mx-fee",country_code:"MX",topic:"fees",agency:"INM",title:"Mexico immigration fees",url:"https://www.gob.mx/inm/es/articulos/tarifas-de-derechos-migratorios-2026"},
 {id:"us-time",country_code:"US",topic:"processing_times",agency:"U.S. Department of State",title:"US visa wait times",url:"https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/global-visa-wait-times.html"},
 {id:"ca-time",country_code:"CA",topic:"processing_times",agency:"IRCC",title:"Canada processing times",url:"https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html"},
 {id:"gb-time",country_code:"GB",topic:"processing_times",agency:"UKVI",title:"UK processing times",url:"https://www.gov.uk/guidance/visa-processing-times-applications-outside-the-uk"}
]})}));
await page.route("**/api/legal/updates",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,updates:[{id:"u1",country_code:"MX",jurisdiction:"MX-FEDERAL",title_en:"Mexico official immigration update",title_es:"Actualización migratoria de México",title_vi:"Cập nhật di trú Mexico",summary_en:"Reviewed summary.",summary_es:"Resumen revisado.",summary_vi:"Tóm tắt đã rà soát.",source_url:"https://www.gob.mx/inm/",published_at:"2026-12-24"}]})}));
await page.route("**/api/aviation/airlines**",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"LIVE_AIRLINE_RESULTS",checkedAt:"2026-12-25T00:00:00Z",airlines:[{name:"Example Air",iataCode:"AB",icaoCode:"EXA",country:"Exampleland"}]})}));
const publicOagScheduleRequests=[];
await page.route("**/api/aviation/oag-flights**",route=>{publicOagScheduleRequests.push(route.request().url());return route.fulfill({status:403,contentType:"application/json",body:JSON.stringify({ok:false,error:"Public OAG redistribution rights are not confirmed"})});});
await page.route("**/api/visa/check",route=>{checkPayload=route.request().postDataJSON();return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,stored:false,visaEligibility:{status:"VERIFIED_RULE_REFERENCE_FOUND",entryOutcome:"visa_required",message:"Verified visa-required rule.",matches:[]},transitReadiness:{status:"NOT_PROVIDED",legs:[]},airlineBoardingReadiness:{status:"NOT_CHECKED",message:"No carrier code.",matches:[]},borderEntryReadiness:{status:"NOT_YET_VERIFIED",message:"No border rule.",matches:[]},additionalNationalityAssessment:{passportNationality:"CA",visaEligibility:{status:"NOT_YET_VERIFIED",message:"No verified alternative-passport entry rule.",matches:[]},transitReadiness:{status:"NOT_YET_VERIFIED",legs:[{countryCode:"US",airportCode:"JFK",status:"NOT_YET_VERIFIED",message:"No verified transit rule."}]},airlineBoardingReadiness:{status:"NOT_CHECKED",message:"No carrier rule."},borderEntryReadiness:{status:"NOT_YET_VERIFIED",message:"No border rule."},notice:"Separate assessment for the alternative passport."}})});});
const assistantPayloads=[];
await page.route("**/api/visa/assistant",route=>{assistantPayloads.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"ADVISORY_SOURCE_GROUNDED",answer:"Use the current official government source.",sources:[{title:"Official source",sourceUrl:"https://www.gov.uk/"}]})});});
let savedTravelerProfile=null,travelerProfileDeleteCalled=false;
await page.route("**/api/traveler-profile",async route=>{
 const method=route.request().method();
 if(method==="PUT"){const payload=route.request().postDataJSON();assert.equal(payload.consent,true);savedTravelerProfile=payload.profile;return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,saved:true,profile:savedTravelerProfile})});}
 if(method==="GET")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,profile:savedTravelerProfile})});
 assert.equal(method,"DELETE","Traveler Profile removal must use the authenticated DELETE endpoint");
 travelerProfileDeleteCalled=true;savedTravelerProfile=null;return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,deleted:true})});
});
await page.route("**/api/visa/coverage",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,verifiedRuleCount:0,coverageStatus:"NO_VERIFIED_VISA_RULES_YET"})}));
let includeVerifiedApplicationRoute=true;
await page.route("**/api/visa/applications**",async route=>{
 const url=new URL(route.request().url());
 const routeNationality=url.searchParams.get("passportNationality");
 assert.ok(["VN","CA"].includes(routeNationality),"application route lookup must be performed separately for each supplied passport");
 assert.equal(url.searchParams.get("passportType"),"ordinary");
 assert.equal(url.searchParams.get("destinationCountry"),"GB");
 assert.equal(url.searchParams.get("stayDays"),"14");
 if(routeNationality==="CA"||!includeVerifiedApplicationRoute){await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"NO_VERIFIED_APPLICATION_ROUTE",routes:[],message:"No verified route."})});return;}
 await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,status:"VERIFIED_APPLICATION_ROUTE_FOUND",message:"Verified route for this profile.",routes:[{
 id:"route-1",minimum_stay_days:1,maximum_stay_days:90,visa_category:"Standard Visitor",application_method:"online_application",authority_name:"UK Visas and Immigration",application_url:"https://www.gov.uk/standard-visitor/apply-standard-visitor-visa",appointment_url:"https://www.gov.uk/find-a-visa-application-centre",terms_url:"https://www.gov.uk/standard-visitor",authority_url:"https://www.gov.uk/government/organisations/uk-visas-and-immigration",third_country_applications_allowed:"conditional",third_country_conditions:"Must be legally resident in the country where applying.",interview_requirement:"conditional",biometrics_requirement:"required",passport_submission:"in_person",decision_delivery:"passport_pickup",fee_amount:null,fee_currency:null,processing_min_days:15,processing_max_days:30,processing_notes:"Published service standard; not a guarantee.",last_verified_at:"2026-12-24",source_url:"https://www.gov.uk/standard-visitor/apply-standard-visitor-visa",requirements:[{name:"Valid passport",requirementType:"required",description:"Current travel document.",sourceUrl:"https://www.gov.uk/standard-visitor/apply-standard-visitor-visa"}],office:{name:"UK Visa Application Centre",address:"Verified address",city:"Mexico City",hostCountry:"MX",jurisdiction:"Mexico residents only"}
 }]})});
});

let savedReportPayload=null;
let tripsRequested=false;
await page.route("**/api/trips**",route=>{tripsRequested=true;return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,trips:[{id:"trip-1",destination:"London",start:"2027-04-10",end:"2027-04-20"}]})});});
await page.route("**/api/visa/reports",async route=>{
 if(route.request().method()==="POST"){savedReportPayload=route.request().postDataJSON();await route.fulfill({status:201,contentType:"application/json",body:JSON.stringify({ok:true,id:"report-1",alertsEnabled:true})});return;}
 await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,reports:[]})});
});

await page.goto(baseURL+"/visa-immigration/",{waitUntil:"domcontentloaded"});
await page.addScriptTag({url:baseURL+"/fsg-language-switcher.js"});
await page.waitForSelector("#visaForm");
const visaPurposeOptions=await page.locator('select[name="purpose"] option').evaluateAll(options=>options.map(option=>option.value));
for(const purpose of ["tourism","family_visit","business","work","study","fiance","family_sponsorship","family_reunification","sibling_sponsorship","permanent_residence","medical","asylum","transit","other"])assert.ok(visaPurposeOptions.includes(purpose),"main visa checker must expose "+purpose+" as a selectable purpose");
assert.match(await page.title(),/Global Visa/);
await page.waitForFunction(()=>document.querySelectorAll("#directoryCards .source-card").length>=1,{timeout:15000});
assert.ok((await page.locator("#directoryCards").textContent()).trim().length>0,"consular directory must render source records or an explicit empty state");
await page.locator("#directoryCountry").selectOption("MX");
await page.waitForFunction(()=>document.querySelectorAll("#feeCards .source-card").length>=1);
await page.waitForFunction(()=>document.querySelectorAll("#updateCards .update-card").length>=1);
assert.ok(await page.locator('select[name="passportNationality"] option').count()>=240,"passport nationality selector must contain the global country list");
assert.ok(await page.locator('select[name="additionalNationality"] option').count()>=240,"dual nationality selector must contain the global country list");
assert.ok(await page.locator('select[name="residenceCountry"] option').count()>=240,"residence selector must contain the global country list");
assert.ok(await page.locator('select[name="destinationCountry"] option').count()>=240,"destination selector must contain the global country list");
assert.ok(await page.locator('select[name="issuerCountry"] option').count()>=240,"visa issuing country selector must contain the global country list");
await page.locator('select[name="passportNationality"]').selectOption("VN");
await page.locator("#directoryCountry").selectOption("MX");
await page.waitForFunction(()=>document.querySelector("#directoryCards")?.textContent.includes("Embassy / consular visa reference"));
assert.ok((await page.locator("#directoryCards").textContent()).includes("Visitor Visa Without Permission to Work"),"directory must display passport-specific visa types from the 199 x 199 reference dataset");
assert.ok((await page.locator("#directoryCards").textContent()).includes("not a legal determination verified by FLYSMARTGLOBAL"),"external reference data must remain clearly unverified");
assert.ok((await page.locator("#directoryCards").textContent()).includes("Instituto Nacional de Migración"),"destination record must expose country-specific primary government sources");
await page.locator('select[name="additionalNationality"]').selectOption("CA");
await page.locator('select[name="residenceCountry"]').selectOption("MX");
await page.locator('select[name="destinationCountry"]').selectOption("GB");
await page.locator('select[name="originAirportCountry"]').selectOption("US");
await page.waitForFunction(()=>Array.from(document.querySelector('select[name="originAirportCode"]').options).some(option=>option.value==="JFK"));
await page.locator('input[name="originAirportSearch"]').fill("New York");
await page.locator('select[name="originAirportCode"]').selectOption("JFK",{timeout:15000});
await page.locator('select[name="destinationAirportCode"]').selectOption("LHR",{timeout:15000});
await page.locator('input[name="departureDate"]').fill("2027-04-10");
await page.locator('input[name="stayDays"]').fill("14");
await page.locator('select[name="transitAirportCountry"]').selectOption("US");
await page.waitForFunction(() => Array.from(document.querySelector('select[name="transitAirport"]').options).some(option=>option.value==="KZZZ"));
await page.locator('select[name="transitAirport"]').selectOption("JFK",{timeout:15000});
await page.locator("#addTransitAirport").click();
await page.locator('#transitAirportStops .checks select').nth(0).selectOption("airside");
await page.locator('select[name="transitAirportCountry"]').selectOption("CA");
await page.locator('select[name="transitAirport"]').selectOption("YYZ",{timeout:15000});
await page.locator("#addTransitAirport").click();
await page.locator('#transitAirportStops .checks select').nth(1).selectOption("landside");
await page.locator('select[name="transitAirportCountry"]').selectOption("MX");
await page.locator('select[name="transitAirport"]').selectOption("MEX",{timeout:15000});
await page.locator("#addTransitAirport").click();
await page.locator('#transitAirportStops .checks select').nth(2).selectOption("unknown");
await page.locator('input[name="airlineSearch"]').fill("Example");
await page.locator("#searchAirlineDirectory").click();
await page.waitForFunction(()=>document.querySelector("#airlineDirectoryStatus")?.textContent.includes("Global directory matches loaded"));
await page.locator('select[name="airlineCode"]').selectOption("AB");
assert.equal(await page.locator('select[name="scheduledFlightNumber"]').isDisabled(),true,"OAG schedule options must remain unavailable to public travelers until redistribution rights are confirmed");
assert.match(await page.locator("#scheduledFlightStatus").textContent(),/redistribution rights/,"traveler must see the OAG public redistribution restriction");
await page.locator('input[name="flightNumber"]').fill("AB123");
assert.equal(publicOagScheduleRequests.length,0,"traveler flow must not fetch restricted OAG schedule results");
await page.locator('select[name="issuerCountry"]').selectOption("US");
await page.locator('select[name="visaCategory"]').selectOption("immigration");
await page.waitForFunction(()=>Array.from(document.querySelector('select[name="visaCategoryDetail"]').options).some(option=>option.value==="us_green_card"));
await page.locator('select[name="visaCategoryDetail"]').selectOption("us_green_card");
await page.locator('input[name="documentIssueDate"]').fill("2025-01-01");
await page.locator('input[name="documentExpiry"]').fill("2028-12-31");
await page.locator('input[name="entriesAllowed"]').fill("3");
await page.locator('input[name="entriesUsed"]').fill("1");
assert.match(await page.locator('[data-visa-document] [data-validity-remaining]').first().textContent(),/days valid on planned departure|días de vigencia en la fecha de salida|Còn hiệu lực/i,"remaining document validity must be shown");
await page.locator('select[name="documentStatus"]').selectOption("valid");
await page.locator("#addVisaDocument").click();
assert.equal(await page.locator(".visa-type-coverage-note").count(),2,"each added visa document row must retain the catalogue coverage note");
await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
assert.match(await page.locator("#lAirline").textContent(),/Hãng hàng không/,"airline selector must be clearly labelled in Vietnamese");
assert.match(await page.locator("#lFlightNumber").textContent(),/Số hiệu chuyến bay/,"flight-number dropdown must be clearly labelled in Vietnamese");
await page.waitForFunction(()=>Array.from(document.querySelectorAll(".visa-type-coverage-note")).length===2&&Array.from(document.querySelectorAll(".visa-type-coverage-note")).every(node=>node.textContent.includes("52 nước cấp")));
await page.evaluate(()=>window.FSGSetLanguage("en",{navigate:false}));
await page.waitForFunction(()=>Array.from(document.querySelectorAll(".visa-type-coverage-note")).every(node=>node.textContent.includes("52 issuing countries")));
await page.locator('select[name="issuerCountry"]').nth(1).selectOption("CA");
await page.locator('select[name="visaCategory"]').nth(1).selectOption("immigration");
await page.waitForFunction(()=>Array.from(document.querySelectorAll('select[name="visaCategoryDetail"]')[1].options).some(option=>option.value==="canada_pr_card"));
await page.locator('select[name="visaCategoryDetail"]').nth(1).selectOption("canada_pr_card");
await page.locator('select[name="documentStatus"]').nth(1).selectOption("valid");
await page.locator("#visaForm button[type=submit]").click();
await page.waitForSelector("#visaResults .result-card");
await page.waitForFunction(()=>document.querySelector("#visaResults")?.textContent.includes("Unified global reference · Passport VN")&&document.querySelector("#visaResults")?.textContent.includes("Unified global reference · Passport CA"));
assert.equal(checkPayload.additionalNationality,"CA");
assert.equal(checkPayload.originAirportCode,"JFK");
assert.equal(checkPayload.destinationAirportCode,"LHR");
assert.match(await page.locator('select[name="destinationAirportCode"] option:checked').textContent(),/IATA LHR · ICAO EGLL/);
assert.equal(checkPayload.documents[0].issuedOn,"2025-01-01");
assert.equal(checkPayload.documents[0].entriesAllowed,3);
assert.equal(checkPayload.documents[0].entriesUsed,1);
assert.equal(checkPayload.documents[0].entriesUsed,1);
assert.equal(checkPayload.documents[0].documentStatus,"valid");
assert.equal(checkPayload.documents[0].visaCategory,"immigration");
assert.equal(checkPayload.documents[0].visaCategoryDetail,"us_green_card");
assert.equal(checkPayload.documents[0].documentType,"permanent_residence");
assert.equal(checkPayload.documents.length,2,"all supplied third-country visas and residence permits must be included");
assert.equal(checkPayload.documents[1].issuerCountry,"CA");
assert.equal(checkPayload.documents[1].visaCategoryDetail,"canada_pr_card");
assert.equal(checkPayload.documents[1].documentType,"permanent_residence");
assert.equal(checkPayload.routeLegs.some(leg=>leg.countryCode==="MX"&&leg.airportCode==="MEX"),true,"country-first transit airport picker must submit its selected airport");
assert.equal(checkPayload.routeLegs.some(leg=>leg.countryCode==="US"&&leg.airportCode==="JFK"),true);
assert.equal(checkPayload.routeLegs.some(leg=>leg.countryCode==="CA"&&leg.airportCode==="YYZ"),true,"multiple country-first transit stops must be submitted");
assert.equal(checkPayload.routeLegs.find(leg=>leg.countryCode==="US"&&leg.airportCode==="JFK").transitMode,"airside");
assert.equal(checkPayload.routeLegs.find(leg=>leg.countryCode==="CA"&&leg.airportCode==="YYZ").transitMode,"landside");
assert.equal(checkPayload.airlineCode,"AB");
assert.equal(checkPayload.flightNumber,"AB123");
assert.match(await page.locator("#scheduledFlightStatus").textContent(),/redistribution rights/);
assert.ok(await page.locator("#visaResults .result-card").count()>=5,"verified FSG result cards and separate external reference cards must both render");
assert.ok((await page.locator("#visaResults").textContent()).includes("CA"),"alternative passport readiness must be visible");
assert.ok((await page.locator("#visaResults").textContent()).includes("JFK"),"alternative passport transit legs must be visible");
assert.equal(await page.locator("#saveVisaReport").isVisible(),true);
assert.ok((await page.locator("#visaResults").textContent()).includes("Visa required"));
await page.waitForFunction(()=>document.querySelector("#applicationCards")?.textContent.includes("Standard Visitor"));
await page.waitForFunction(()=>document.querySelector("#coverageNote")?.textContent.includes("199 destinations"));
assert.ok((await page.locator("#coverageNote").textContent()).includes("199 passport nationalities"),"global reference coverage must be visible to travelers");
await page.waitForFunction(()=>document.querySelector("#applicationCards")?.textContent.includes("CA"));
assert.ok((await page.locator("#applicationCards").textContent()).includes("Alternative / dual-nationality passport"),"alternative passport must have its own application route section");
assert.ok((await page.locator("#applicationCards").textContent()).includes("Mexico City"));
assert.ok((await page.locator("#applicationCards").textContent()).includes("Required"));
assert.ok((await page.locator("#applicationCards").textContent()).includes("1 – 90"), "visa application route must show stay-duration scope");
assert.ok(await page.locator('#applicationCards a[href="https://www.gov.uk/standard-visitor/apply-standard-visitor-visa"]').count()>=2);

await page.locator("#loadMyTrips").click();
await page.waitForFunction(()=>document.querySelector('#saveTripSelect option[value="trip-1"]'));
assert.equal(tripsRequested,true,"My Trips must request the authenticated trip list");
await page.locator("#saveTripSelect").selectOption("trip-1");
await page.locator("#saveConsent").check();
await page.locator("#saveAlerts").check();
await page.locator("#saveVisaReportButton").click();
includeVerifiedApplicationRoute=false;
await page.locator("#findApplicationRoute").click();
await page.waitForFunction(()=>document.querySelector("#applicationStatus")?.textContent.includes("A verified entry rule says a visa is required"));
assert.ok((await page.locator("#applicationCards").textContent()).includes("UK embassy directory"),"missing application routes should link to a registered official consular directory");

await page.waitForFunction(()=>document.querySelector("#saveStatus")?.textContent.includes("Readiness summary saved"));
assert.equal(savedReportPayload.saveConsent,true);
assert.equal(savedReportPayload.alertsEnabled,true);
assert.equal(savedReportPayload.destinationCountry,"GB");
assert.equal(savedReportPayload.stayDays,14);
assert.ok(savedReportPayload.resultSummary.visaEligibility.status);
assert.equal("documents" in savedReportPayload,false,"Passport/document details must not be saved to My Trips");
assert.equal("passportExpiry" in savedReportPayload,false,"Passport expiry must not be saved to My Trips");

await page.locator("#assistantQuestion").fill("What does the official update say?");
await page.locator("#assistantAsk").click();
await page.waitForFunction(()=>document.querySelector("#assistantAnswer")?.textContent.includes("current official government source"));
await page.locator("#saveTravelerProfileButton").click();
await page.waitForFunction(()=>document.querySelector("#travelerProfileStatus")?.textContent.includes("saved to your account"));
assert.equal(savedTravelerProfile?.passportNationality,"VN");
assert.equal("passportNumber" in savedTravelerProfile,false);
await page.locator("#assistantUseSavedProfile").check();
await page.locator("#assistantQuestion").fill("Use my saved profile and explain the entry conditions.");
await page.locator("#assistantAsk").click();
await page.waitForFunction(()=>document.querySelector("#assistantAnswer")?.textContent.includes("current official government source"));
assert.equal(assistantPayloads.at(-1)?.useSavedTravelerProfile,true);
assert.equal(assistantPayloads.at(-1)?.profileContextConsent,true);
assert.equal("travelerProfile" in assistantPayloads.at(-1),false,"Saved profile must be retrieved server-side, not resent by the browser.");
await page.locator("#deleteTravelerProfileButton").click();
await page.waitForFunction(()=>document.querySelector("#travelerProfileStatus")?.textContent.includes("deleted from your account"));
assert.equal(travelerProfileDeleteCalled,true,"Delete action must call the account-owned API route");
assert.equal(savedTravelerProfile,null);
assert.equal(await page.locator("#assistantUseSavedProfile").isChecked(),false);
await page.setViewportSize({width:1365,height:900});
await page.locator("#visaForm button[type=submit]").click();
await page.waitForSelector("#visaResults .result-card");
assert.equal(checkPayload.documents.length,2,"desktop must submit the same multiple-document payload");
assert.equal(checkPayload.documents[0].entriesUsed,1,"desktop must preserve document entry-use counts");
assert.equal(checkPayload.routeLegs.length,3,"desktop must preserve every transit airport");
assert.equal(checkPayload.flightNumber,"AB123","desktop must preserve the selected scheduled flight");
await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
await page.waitForFunction(()=>document.querySelector("#title")?.textContent.includes("Thông tin visa"));
for(const width of [320,360,390,768,1365]){
 await page.setViewportSize({width,height:844});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
 assert.equal(overflow,false,"visa hub must not overflow horizontally at "+width+"px");
}
assert.deepEqual(errors,[]);
await browser.close();
console.log("Visa & Immigration hub smoke tests passed (source directory, fees, updates, rule check, application route and checklist, AI assistant, EN/ES/VI and responsive widths).");
