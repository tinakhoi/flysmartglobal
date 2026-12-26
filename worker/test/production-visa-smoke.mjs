const base=process.env.API_BASE_URL||"https://flysmartglobal-api.tinakhoi0303.workers.dev";
async function request(path,options){const response=await fetch(base+path,{headers:{accept:"application/json","content-type":"application/json",...(options?.headers||{})},...options});const body=await response.json().catch(()=>null);return {response,body};}
const health=await request("/api/health");
if(!health.response.ok||health.body?.ok!==true||health.body?.capabilities?.legalAiMonitoring!==true||health.body?.capabilities?.visaApplicationEvidence!==true||typeof health.body?.capabilities?.globalSourceDiscovery!=="boolean"){
 console.error("Production AI, structured application evidence or global search configuration health check failed:",health.response.status,health.body);process.exit(1);
}
console.log("Production AI monitoring and structured visa evidence passed; worldwide search configured:",health.body.capabilities.globalSourceDiscovery);
const legalCoverage=await request("/api/legal/coverage");
if(!legalCoverage.response.ok||legalCoverage.body?.ok!==true||!Number.isFinite(legalCoverage.body.coverage?.monitoredSources)||!Number.isFinite(legalCoverage.body.coverage?.countriesWithSources)){
 console.error("Production Worker legal coverage endpoint failed:",legalCoverage.response.status,legalCoverage.body);process.exit(1);
}
console.log("Production Worker legal coverage passed:",legalCoverage.body.coverage.monitoredSources,"monitored sources across",legalCoverage.body.coverage.countriesWithSources,"countries.");
const airportDirectory=await request("/api/aviation/airports?country=US");
if(!airportDirectory.response.ok||airportDirectory.body?.ok!==true||!["AIRPORTS_LIVE","AIRPORT_PROVIDER_UNAVAILABLE","AIRPORT_PROVIDER_ERROR"].includes(airportDirectory.body.status)){
 console.error("Production public airport directory failed:",airportDirectory.response.status,airportDirectory.body);process.exit(1);
}
const airlineDirectory=await request("/api/aviation/airlines?search=american");
if(!airlineDirectory.response.ok||airlineDirectory.body?.ok!==true||!["LIVE_AIRLINE_RESULTS","NO_AIRLINE_MATCHES","AIRLINE_REFERENCE_UNAVAILABLE"].includes(airlineDirectory.body.status)){
 console.error("Production public global airline directory failed:",airlineDirectory.response.status,airlineDirectory.body);process.exit(1);
}
if(airlineDirectory.body.status==="LIVE_AIRLINE_RESULTS"&&!airlineDirectory.body.airlines.some(item=>item.iataCode||item.icaoCode)){
 console.error("Production airline directory returned records without IATA / ICAO identifiers.");process.exit(1);
}
console.log("Production public airport and worldwide airline directory routes passed:",airportDirectory.body.status,airlineDirectory.body.status,airlineDirectory.body.datasetRecords||0);
const globalCatalogue=await request("/api/visa/global-catalogue");
if(!globalCatalogue.response.ok||globalCatalogue.body?.ok!==true||globalCatalogue.body.classification!=="GLOBAL_REFERENCE_CATALOGUE_NOT_FSG_LEGAL_VERIFICATION"||globalCatalogue.body.coverage?.destinationCountries<120||globalCatalogue.body.coverage?.passportNationalities<120||!Array.isArray(globalCatalogue.body.countries)||globalCatalogue.body.countries.length<120||!globalCatalogue.body.datasets?.some(x=>x.license==="CC-BY-4.0")){
 console.error("Production global visa catalogue must expose at least 120 destinations and passport nationalities with CC BY attribution:",globalCatalogue.response.status,globalCatalogue.body?.coverage);process.exit(1);
}
const mxGlobal=globalCatalogue.body.countries.find(x=>x.code==="MX");
if(!mxGlobal?.hasEntryRequirementsReference||!mxGlobal?.passportNationalityAvailable){
 console.error("Production global catalogue is missing Mexico destination/passport coverage:",mxGlobal);process.exit(1);
}
console.log("Production global catalogue passed:",globalCatalogue.body.coverage.destinationCountries,"destinations,",globalCatalogue.body.coverage.passportNationalities,"passport nationalities,",globalCatalogue.body.coverage.visaPortalDestinations,"portal destinations.");
const passportReference=await request("/api/visa/reference-data?destination=MX&passport=VN");
if(!passportReference.response.ok||passportReference.body?.ok!==true||passportReference.body.classification!=="EXTERNAL_REFERENCE_NOT_FSG_VERIFIED"||passportReference.body.passportNationality!=="VN"||passportReference.body.passportAssessmentFound!==true||!passportReference.body.passportAssessment?.requirement||!Array.isArray(passportReference.body.matchingVisaTypes)||!Array.isArray(passportReference.body.primarySources)||passportReference.body.primarySources.length<1){
 console.error("Production passport-specific 199 x 199 visa reference failed:",passportReference.response.status,passportReference.body);process.exit(1);
}
console.log("Production passport-specific reference passed:",passportReference.body.passportNationality,"→",passportReference.body.destination.iso2,passportReference.body.passportAssessment.requirement,"visa types:",passportReference.body.matchingVisaTypes.length);
const coverage=await request("/api/visa/coverage");
if(!coverage.response.ok||coverage.body?.ok!==true||!["LIMITED_VERIFIED_RULE_COVERAGE","LIMITED_VERIFIED_APPLICATION_COVERAGE","LIMITED_VERIFIED_VISA_AND_APPLICATION_COVERAGE","NO_VERIFIED_VISA_RULES_YET"].includes(coverage.body.coverageStatus)){
 if(!Array.isArray(coverage.body?.officialSourceCatalog?.byCountryAndTopic)||!Array.isArray(coverage.body?.officialSourceCatalog?.coverageGaps)||!Array.isArray(coverage.body?.officialSourceCatalog?.requiredTopics)||coverage.body.officialSourceCatalog.requiredTopics.length!==6){
 console.error("Visa source topic coverage matrix is missing required country/topic dimensions:",coverage.body?.officialSourceCatalog);process.exit(1);
 }
 console.error("Visa rule coverage endpoint failed:",coverage.response.status,coverage.body);process.exit(1);
}
const check=await request("/api/visa/check",{method:"POST",body:JSON.stringify({
 passportNationality:"VN",passportType:"ordinary",passportExpiry:"2028-12-31",residenceCountry:"MX",destinationCountry:"MX",purpose:"tourism",departureDate:"2027-02-01",stayDays:7,documents:[],routeLegs:[],airlineCode:""
})});
if(!check.response.ok||check.body?.ok!==true||check.body?.stored!==false||!check.body?.visaEligibility?.status||!check.body?.borderEntryReadiness?.status){
 console.error("Visa check endpoint failed:",check.response.status,check.body);process.exit(1);
}
const application=await request("/api/visa/applications?passportNationality=VN&passportType=ordinary&residenceCountry=MX&destinationCountry=GB&purpose=tourism&stayDays=14&departureDate=2027-02-01");
if(!application.response.ok||application.body?.ok!==true||!["VERIFIED_APPLICATION_ROUTE_FOUND","NO_VERIFIED_APPLICATION_ROUTE"].includes(application.body.status)||!Array.isArray(application.body.routes)){
 console.error("Visa application route lookup failed:",application.response.status,application.body);process.exit(1);
}
const offices=await request("/api/visa/application-offices?destinationCountry=GB&residenceCountry=MX");
if(!offices.response.ok||offices.body?.ok!==true||!Array.isArray(offices.body.offices)){
 console.error("Consular office lookup failed:",offices.response.status,offices.body);process.exit(1);
}
const airlineDirectory=await request("/api/aviation/airlines?search=American");
if(!airlineDirectory.response.ok||airlineDirectory.body?.ok!==true||!["AIRLINE_PROVIDER_NOT_CONFIGURED","LIVE_AIRLINE_RESULTS","NO_AIRLINE_MATCHES","AIRLINE_PROVIDER_UNAVAILABLE"].includes(airlineDirectory.body.status)||!Array.isArray(airlineDirectory.body.airlines)){
 console.error("Production global airline directory search failed:",airlineDirectory.response.status,airlineDirectory.body);process.exit(1);
}
if(airlineDirectory.body.airlines.some(item=>!item.name||(!item.iataCode&&!item.icaoCode))){
 console.error("Production global airline directory returned an incomplete carrier:",airlineDirectory.body.airlines);process.exit(1);
}
const scheduleDate=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
const schedule=await request("/api/aviation/airport-arrivals?airport=MEX&airline=AM&date="+scheduleDate);
if(!schedule.response.ok||schedule.body?.ok!==true||!["SCHEDULE_PROVIDER_NOT_CONFIGURED","SCHEDULE_RATE_LIMITED","LIVE_SCHEDULE_RESULTS","NO_MATCHING_SCHEDULED_FLIGHTS","SCHEDULE_PROVIDER_UNAVAILABLE"].includes(schedule.body.status)||!Array.isArray(schedule.body.flights)){
 console.error("Production aviation schedule lookup failed:",schedule.response.status,schedule.body);process.exit(1);
}
if(schedule.body.flights.some(flight=>!/^([A-Z0-9]{2,3})[0-9]{1,4}[A-Z]?$/.test(flight.flightNumber||"")||flight.arrivalAirport!=="MEX")){
 console.error("Production aviation schedule returned an invalid or mismatched flight number:",schedule.body.flights);process.exit(1);
}
const assistant=await request("/api/visa/assistant",{method:"POST",body:JSON.stringify({
 question:"Summarize the latest human-reviewed official immigration update for the United Kingdom. State the effective date only if the reviewed source provides one.",
 countryCode:"GB",nationality:"VN",passportType:"ordinary",residenceCountry:"MX",purpose:"tourism",departureDate:"2027-02-01",stayDays:14
})});
if(!assistant.response.ok||assistant.body?.ok!==true||!["ADVISORY_SOURCE_GROUNDED","NO_VERIFIED_EVIDENCE"].includes(assistant.body?.status)||!assistant.body?.answer||!Array.isArray(assistant.body?.sources)||(assistant.body.status==="ADVISORY_SOURCE_GROUNDED"&&assistant.body.sources.length===0)||(assistant.body.status==="NO_VERIFIED_EVIDENCE"&&assistant.body.sources.length!==0)){
 console.error("Immigration AI grounded-answer / safe-refusal check failed:",assistant.response.status,assistant.body);process.exit(1);
}
console.log("Production visa rule coverage passed:",coverage.body.coverageStatus,coverage.body.verifiedRuleCount);
console.log("Production global airline directory passed:",airlineDirectory.body.status,"carriers:",airlineDirectory.body.airlines.length);
console.log("Production scheduled-flight lookup passed:",schedule.body.status,"verified schedule rows:",schedule.body.flights.length);
console.log("Production visa check passed:",check.body.visaEligibility.status,check.body.transitReadiness.status,check.body.airlineBoardingReadiness.status,check.body.borderEntryReadiness.status);
console.log("Production application route lookup passed:",application.body.status,"verified routes:",application.body.routes.length,"offices:",offices.body.offices.length);
if(assistant.body.liveSearchStatus!=="LIVE_SEARCH_COMPLETED_UNVERIFIED"||!Array.isArray(assistant.body.liveSearchCandidates)||assistant.body.liveSearchCandidates.some(item=>{try{const url=new URL(item.url);return url.protocol!=="https:"||item.verificationStatus!=="UNVERIFIED_SEARCH_CANDIDATE"||item.authorityConfirmed!==false;}catch{return true;}})){console.error("Production Brave live visa search check failed: API key missing, search unavailable, or candidate safety labels invalid.",assistant.body.liveSearchStatus,assistant.body.liveSearchCandidates?.length);process.exit(1);}
console.log("Production immigration AI safety check passed:",assistant.body.status,"sources:",assistant.body.sources.length,assistant.body.status==="NO_VERIFIED_EVIDENCE"?"(no published evidence; model inference not exercised)":"(live source-grounded inference exercised)");
console.log("Production Brave visa search passed:",assistant.body.liveSearchStatus,"unverified HTTPS candidates:",assistant.body.liveSearchCandidates.length);
