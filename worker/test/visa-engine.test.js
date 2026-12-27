import test from "node:test";
import assert from "node:assert/strict";
import { validateVisaCheckInput, checkVisaReadiness, getVisaRuleCoverage, answerVisaQuestion } from "../src/visa-engine.js";

const validInput = {
  passportNationality:"VN",
  passportType:"ordinary",
  residenceCountry:"MX",
  destinationCountry:"GB",
  purpose:"tourism",
  departureDate:"2027-04-10",
  stayDays:10,
  documents:[{issuerCountry:"US",documentType:"visa",visaCategory:"visitor",issuedOn:"2026-01-01",documentStatus:"valid",validUntil:"2027-12-31",entryCount:"multiple",entriesAllowed:3,entriesUsed:1,used:true}],
  routeLegs:[{countryCode:"US",airportCode:"JFK",transitMode:"airside",separateTicket:true,selfTransfer:false,baggageRecheck:false,airportChange:false,overnight:false}],
  airlineCode:"AA"
};
function emptyDb() {
  return {prepare(sql){const result={all:async()=>({results:[]}),first:async()=>({n:0}),run:async()=>({meta:{changes:0}})};return {all:result.all,first:result.first,run:result.run,bind(...values){const expected=(sql.match(/\?/g)||[]).length;assert.equal(values.length,expected,"D1 bind count must match SQL placeholder count");return result;}};}};
}

function assistantDb() {
  return {prepare(sql){return {bind(){return this;},all:async()=>({results:sql.includes("FROM legal_updates")&&sql.includes("reviewed_by IS NOT NULL")&&sql.includes("trim(reviewed_by)!=''")&&sql.includes("reviewed_at IS NOT NULL")?[{country_code:"GB",jurisdiction:"GB-UK",topic:"visa",title_en:"Official immigration update",summary_en:"Reviewed official update summary",source_url:"https://www.gov.uk/guidance/immigration-rules",published_at:"2026-12-01",effective_at:"2026-12-01",reviewed_at:"2026-12-02"}]:[]})};}};
}
test("immigration assistant extracts Workers AI chat-completion choices content",async()=>{
  const result=await answerVisaQuestion({DB:assistantDb(),AI:{run:async()=>({result:{choices:[{message:{content:"Use the reviewed UK government source and confirm the current rules."}}]}})}},{question:"What should I check before travelling?",countryCode:"GB",nationality:"VN",residenceCountry:"MX",purpose:"tourism",departureDate:"2027-02-01",stayDays:14});
  assert.equal(result.status,"ADVISORY_SOURCE_GROUNDED");
  assert.match(result.answer,/reviewed UK government source/);
  assert.equal(result.sources.length,1);
  assert.equal(result.stored,false);
});
test("immigration assistant distinguishes an empty AI answer from missing evidence",async()=>{
  const result=await answerVisaQuestion({DB:assistantDb(),AI:{run:async()=>({response:""})}},{question:"Explain the official application route.",countryCode:"GB",nationality:"VN"});
  assert.equal(result.status,"AI_NO_GROUNDED_ANSWER");
  assert.equal(result.sources.length,1,"reviewed evidence remains visible even when the model produces no answer");
});
test("immigration assistant extracts direct Workers AI response content",async()=>{
  const result=await answerVisaQuestion({DB:assistantDb(),AI:{run:async()=>({response:"Check the official government guidance before applying."})}},{question:"How do I find the official application route?",countryCode:"GB",nationality:"VN",residenceCountry:"MX"});
  assert.equal(result.status,"ADVISORY_SOURCE_GROUNDED");
  assert.match(result.answer,/official government guidance/);
});

test("visa check validates required nationality, passport, destination and departure date",()=>{
  assert.equal(validateVisaCheckInput(validInput).ok,true);
  assert.equal(validateVisaCheckInput({...validInput,passportNationality:"Vietnam"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,passportType:"unknown"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,departureDate:"2027-02-31"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,passportExpiry:"2027-04-09"}).ok,false,"passport expiry before departure must fail closed");
});
test("visa check preserves a selected airline flight number and rejects mismatched carrier prefixes",()=>{
  assert.equal(validateVisaCheckInput({...validInput,flightNumber:"AA123"}).ok,true);
  assert.equal(validateVisaCheckInput({...validInput,flightNumber:"AA123"}).value.flightNumber,"AA123");
  assert.equal(validateVisaCheckInput({...validInput,flightNumber:"AA123",airlineCode:"BA"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,airlineCode:"NIA",flightNumber:"AB123"}).ok,true,"ICAO-only carrier references must not reject the actual IATA flight designator on a ticket");
  assert.equal(validateVisaCheckInput({...validInput,flightNumber:"not-a-flight"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,flightNumber:""}).ok,true);
});

test("visa rule query binds stay duration and effective dates to all SQL placeholders",async()=>{
  const calls=[];
  const db={prepare(sql){return {bind(...values){if(sql.includes("maximum_stay_days"))calls.push({sql,values});return {all:async()=>({results:[]})};}};}};
  await checkVisaReadiness({DB:db},validInput);
  assert.equal(calls.length,5,"entry, recognition, border, airline and transit rule queries should each run");
  for(const call of calls){
    assert.equal((call.sql.match(/\?/g)||[]).length,10);
    assert.deepEqual(call.values.slice(6),[10,10,"2027-04-10","2027-04-10"]);
    assert.match(call.sql,/EXISTS \(SELECT 1 FROM legal_sources/,"visa rules must be linked to a separately reviewed legal source");
    assert.match(call.sql,/verification_evidence_url IS NOT NULL/);
    assert.match(call.sql,/verification_evidence_note IS NOT NULL/);
    assert.match(call.sql,/verification_checked_by IS NOT NULL/);
  }
});

test("transit route flags require explicit verified permission for each traveler-declared risk",async()=>{
  const checks=[
    ["separateTicket","separate_ticket_allowed"],
    ["selfTransfer","self_transfer_allowed"],
    ["baggageRecheck","baggage_recheck_allowed"],
    ["airportChange","airport_change_allowed"],
    ["overnight","overnight_allowed"]
  ];
  for(const [inputField,ruleField] of checks){
    const row={id:"transit-risk",rule_version:1,rule_type:"transit",entry_outcome:"unknown",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"US",purpose:"tourism",effective_from:"2027-01-01",effective_to:null,source_url:"https://travel.state.gov/",last_verified_at:"2027-02-01T00:00:00Z",summary:"Verified transit rule",maximum_stay_days:null,minimum_passport_validity_days:null,transit_airport:"JFK",transit_mode:"airside",airline_code:null,separate_ticket_allowed:null,self_transfer_allowed:null,baggage_recheck_allowed:null,airport_change_allowed:null,overnight_allowed:null};
    const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="transit"?[row]:[]})};}};}};
    const routeLeg={...validInput.routeLegs[0],separateTicket:false,selfTransfer:false,baggageRecheck:false,airportChange:false,overnight:false,[inputField]:true};
    const unknown=await checkVisaReadiness({DB:db},{...validInput,routeLegs:[routeLeg]});
    assert.equal(unknown.transitReadiness.status,"NOT_YET_VERIFIED",inputField+" must not pass when the verified rule leaves its condition unknown");
    row[ruleField]=1;
    const allowed=await checkVisaReadiness({DB:db},{...validInput,routeLegs:[routeLeg]});
    assert.equal(allowed.transitReadiness.status,"VERIFIED_RULE_REFERENCES_FOUND",inputField+" passes only when the verified rule explicitly allows it");
    row[ruleField]=0;
    const denied=await checkVisaReadiness({DB:db},{...validInput,routeLegs:[routeLeg]});
    assert.equal(denied.transitReadiness.status,"NOT_YET_VERIFIED",inputField+" must not pass when the verified rule prohibits it");
  }
});

test("visa check returns independent unverified states when no verified rules exist",async()=>{
  const result=await checkVisaReadiness({DB:emptyDb()},validInput);
  assert.equal(result.ok,true);
  assert.equal(result.stored,false);
  assert.equal(result.visaEligibility.status,"NOT_YET_VERIFIED");
  assert.equal(result.transitReadiness.status,"NOT_YET_VERIFIED");
  assert.equal(result.airlineBoardingReadiness.status,"NOT_YET_VERIFIED");
  assert.equal(result.borderEntryReadiness.status,"NOT_YET_VERIFIED");
  assert.equal(result.visaEligibility.matches.length,0);
});
test("visa check never turns a source catalogue or empty result into visa-free status",async()=>{
  const result=await checkVisaReadiness({DB:emptyDb()},{...validInput,routeLegs:[],documents:[]});
  assert.equal(result.visaEligibility.status,"NOT_YET_VERIFIED");
  assert.equal(result.transitReadiness.status,"NOT_PROVIDED");
  assert.equal(result.warnings.length>=3,true);
});
test("only a currently verified matching rule is returned as a reference, never as approval",async()=>{
  const row={id:"rule-1",rule_version:2,rule_type:"entry",entry_outcome:"visa_required",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",recognition_basis:"nationality",effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",source_published_at:"2027-01-01",last_verified_at:"2027-02-01T00:00:00Z",summary:"Official rule reference",maximum_stay_days:90};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="entry"?[row]:[]})}}};}};
  const result=await checkVisaReadiness({DB:db},validInput);
  assert.equal(result.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
  assert.equal(result.visaEligibility.decision,"REVIEW_REQUIRED");
  assert.equal(result.visaEligibility.entryOutcome,"visa_required");
  assert.equal(result.visaEligibility.matches[0].ruleId,"rule-1");
});
test("coverage reports no global visa coverage when no verified rules exist",async()=>{
  const result=await getVisaRuleCoverage({DB:emptyDb()});
  assert.equal(result.verifiedRuleCount,0);
  assert.equal(result.coverageStatus,"NO_VERIFIED_VISA_RULES_YET");
});

test("third-country document entry-use count is validated and preserved",()=>{
  const valid=validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],entriesAllowed:3,entriesUsed:2}]});
  assert.equal(valid.ok,true);
  assert.equal(valid.value.documents[0].entriesUsed,2);
  const invalid=validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],entriesUsed:-1}]});
  assert.equal(invalid.ok,false);
  const overused=validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],entriesAllowed:1,entriesUsed:2}]});
  assert.equal(overused.ok,false,"used entries cannot exceed the permitted entry count");
});

test("third-country visa recognition requires a matching issuer, document type and category",async()=>{
  const row={id:"recognition-1",rule_version:1,rule_type:"third_country_recognition",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",recognition_basis:"third_country_visa",recognized_issuer:"US",recognized_document_type:"visa",visa_category:"visitor",minimum_remaining_validity_days:30,entry_count_condition:"multiple",must_be_used:1,effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",last_verified_at:"2027-02-01T00:00:00Z",summary:"Reviewed third-country document rule"};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="third_country_recognition"?[row]:[]})}}};}};
  const matched=await checkVisaReadiness({DB:db},validInput);
  assert.equal(matched.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
  row.visa_category="Standard Visitor visa (6 months)";
  const broadCategory=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],visaCategory:"tourism"}]});
  row.visa_category="visitor";
  assert.equal(broadCategory.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND","broad tourism category should match an official visitor rule label");
  const wrongIssuer=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],issuerCountry:"CA"}]});
  assert.equal(wrongIssuer.visaEligibility.status,"NOT_YET_VERIFIED");
  const insufficientValidity=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],validUntil:"2027-04-20"}]});
  assert.equal(insufficientValidity.visaEligibility.status,"NOT_YET_VERIFIED");
  const exhaustedMultiple=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],entriesAllowed:1,entriesUsed:1}]});
  assert.equal(exhaustedMultiple.visaEligibility.status,"NOT_YET_VERIFIED","a fully used multiple-entry document cannot qualify for a third-country exemption");
});
test("permanent-residence cards such as a US Green Card can satisfy an explicitly scoped residence-permit recognition rule",async()=>{
  const row={id:"green-card-recognition",rule_version:1,rule_type:"third_country_recognition",status:"verified",recognition_basis:"residence_permit",recognized_issuer:"US",recognized_document_type:"*",visa_category:"*",minimum_remaining_validity_days:null,entry_count_condition:"*",must_be_used:null,passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",last_verified_at:"2027-02-01T00:00:00Z",summary:"Reviewed residence permit recognition"};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="third_country_recognition"?[row]:[]})};}};}};
  const greenCard={issuerCountry:"US",documentType:"permanent_residence",visaCategory:"immigration",issuedOn:"2020-01-01",documentStatus:"valid",validUntil:"2030-01-01",entryCount:"multiple",used:true};
  const matched=await checkVisaReadiness({DB:db},{...validInput,documents:[greenCard]});
  assert.equal(matched.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
  const unrelatedVisa=await checkVisaReadiness({DB:db},{...validInput,documents:[{...greenCard,documentType:"visa"}]});
  assert.equal(unrelatedVisa.visaEligibility.status,"NOT_YET_VERIFIED","a generic residence-permit rule must not accept an unrelated visa");
  row.recognized_document_type="permanent_residence";
  const explicitType=await checkVisaReadiness({DB:db},{...validInput,documents:[greenCard]});
  assert.equal(explicitType.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND","an explicitly named permanent-residence document type must match");
});

test("immigration assistant prompt receives only explicitly consented traveler context and structured readiness",async()=>{
  let prompt="";
  const db={prepare(sql){return {bind(){return {all:async()=>({results:[{country_code:"GB",jurisdiction:"United Kingdom",topic:"visa",title_en:"Official visitor guidance",summary_en:"Reviewed visitor requirements",source_url:"https://www.gov.uk/standard-visitor",published_at:"2026-12-01",effective_at:"2026-12-01",reviewed_at:"2026-12-20"}]})};}};}};
  const readiness={ok:true,visaEligibility:{status:"NOT_YET_VERIFIED"},transitReadiness:{status:"NOT_YET_VERIFIED"},airlineBoardingReadiness:{status:"NOT_CHECKED"}};
  const profile={passportNationality:"VN",passportType:"ordinary",residenceCountry:"MX",destinationCountry:"GB",purpose:"tourism",departureDate:"2027-04-10",documents:[{issuerCountry:"US",documentType:"permanent_residence",visaCategory:"immigration",documentStatus:"valid",validUntil:"2030-01-01"}],routeLegs:[{countryCode:"US",airportCode:"JFK",transitMode:"airside"}],airlineCode:"AA",flightNumber:"AA123"};
  const result=await answerVisaQuestion({DB:db,AI:{async run(model,options){prompt=options.messages[1].content;return {response:"Use the reviewed official guidance and verify the unresolved conditions."};}}},{question:"Can I travel and how should I prepare?",countryCode:"GB",nationality:"VN",passportType:"ordinary",residenceCountry:"MX",purpose:"tourism",departureDate:"2027-04-10",language:"en",profileContextConsent:true,travelerContext:profile,readinessAssessment:readiness});
  assert.equal(result.status,"ADVISORY_SOURCE_GROUNDED");
  assert.match(prompt,/"issuerCountry":"US"/);
  assert.match(prompt,/"airportCode":"JFK"/);
  assert.match(prompt,/"airlineCode":"AA"/);
  assert.match(prompt,/"NOT_YET_VERIFIED"/);
  let unconsentedPrompt="";
  const unconsented=await answerVisaQuestion({DB:db,AI:{async run(model,options){unconsentedPrompt=options.messages[1].content;return {response:"Use the reviewed official guidance and verify unresolved conditions."};}}},{question:"Can I travel and how should I prepare?",countryCode:"GB",nationality:"VN",language:"en",profileContextConsent:false,travelerContext:profile,readinessAssessment:readiness});
  assert.equal(unconsented.status,"ADVISORY_SOURCE_GROUNDED");
  assert.doesNotMatch(unconsentedPrompt,/"issuerCountry":"US"/,"profile documents must not enter AI context without explicit consent");
  assert.doesNotMatch(unconsentedPrompt,/"airportCode":"JFK"/,"route details must not enter AI context without explicit consent");
});
test("immigration assistant refuses to invent answers without reviewed evidence",async()=>{
  let called=false;
  const result=await (await import("../src/visa-engine.js")).answerVisaQuestion({DB:emptyDb(),AI:{async run(){called=true;return {response:"invented answer"};}}},{question:"Can I enter this country?",countryCode:"GB",nationality:"VN"});
  assert.equal(called,false);
  assert.equal(result.status,"NO_VERIFIED_EVIDENCE");
  assert.equal(result.stored,false);
});

test("coverage exposes verified route, nationality, profile-pair and office dimensions",async()=>{
  const sqlSeen=[];const db={prepare(sql){sqlSeen.push(sql);const result={all:async()=>({results:sql.includes("FROM visa_rules")?[{rule_type:"entry",rule_count:6,destination_count:3,nationality_count:2,verified_profile_pairs:4,last_verified_at:"2026-12-24T00:00:00Z"}]:[]}),first:async()=>sql.includes("SELECT COUNT(*) AS pair_count")?{pair_count:3}:sql.includes("visa_application_routes")?{count:4,countries:2,nationalities:2,verified_profile_pairs:3,last_verified_at:"2026-12-24T00:00:00Z"}:sql.includes("visa_application_offices")?{count:3,countries:2,host_countries:1}:{n:0}};return {...result,bind(){return result;}};}};
  const result=await getVisaRuleCoverage({DB:db});
  assert.equal(result.verifiedRuleCount,6);
  assert.equal(result.verifiedRuleProfilePairs,3);
  assert.equal(result.ruleTypes[0].nationality_count,2);
  assert.equal(result.verifiedApplicationRouteCount,4);
  assert.equal(result.applicationRouteCountries,2);
  assert.equal(result.applicationRouteNationalities,2);
  assert.equal(result.applicationRouteProfilePairs,3);
  assert.equal(result.verifiedConsularOfficeCount,3);
  assert.equal(result.consularOfficeCountries,2);
  assert.equal(result.consularOfficeHostCountries,1);
  assert.ok(result.coverageLimitations.some(x=>/passport type, residence, purpose/i.test(x)));
  assert.ok(result.coverageLimitations.some(x=>/Source-catalogue/i.test(x)));
  assert.match(result.note,/never visa-free/i);
  assert.equal(sqlSeen.filter(sql=>sql.includes("verified_profile_pairs")).every(sql=>sql.includes("CASE WHEN passport_nationality<>'*' THEN")),true);
  assert.ok(sqlSeen.some(sql=>sql.includes("SELECT COUNT(*) AS pair_count")&&sql.includes("SELECT DISTINCT passport_nationality,destination_country")));
});
test("zero verified visa records remains an explicit no-coverage state",async()=>{
  const db={prepare(sql){const result={all:async()=>({results:[]}),first:async()=>sql.includes("visa_application_routes")?{count:0,countries:0,nationalities:0,verified_profile_pairs:0,last_verified_at:null}:sql.includes("visa_application_offices")?{count:0,countries:0,host_countries:0}:{n:0}};return {...result,bind(){return result;}};}};
  const result=await getVisaRuleCoverage({DB:db});
  assert.equal(result.coverageStatus,"NO_VERIFIED_VISA_RULES_YET");
  assert.equal(result.verifiedRuleProfilePairs,0);
  assert.equal(result.applicationRouteProfilePairs,0);
});
test("immigration AI uses only matching human-verified visa application procedures",async()=>{
  let prompt="";
  const route={id:"route-1",office_id:"office-1",accepted_residence_countries_json:JSON.stringify(["MX"]),destination_country:"GB",minimum_stay_days:1,maximum_stay_days:90,passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",purpose:"tourism",visa_category:"Standard Visitor",application_method:"online_application",authority_name:"UK Visas and Immigration",application_url:"https://www.gov.uk/standard-visitor/apply-standard-visitor-visa",appointment_url:"https://www.gov.uk/find-a-visa-application-centre",terms_url:"https://www.gov.uk/standard-visitor",authority_url:"https://www.gov.uk",third_country_applications_allowed:"conditional",third_country_conditions:"Legal residence required in filing jurisdiction.",interview_requirement:"conditional",biometrics_requirement:"required",passport_submission:"in_person",decision_delivery:"passport_pickup",requirements_json:JSON.stringify([{name:"Valid passport",requirementType:"required",description:"Current passport."}]),forms_json:JSON.stringify([{name:"Official visitor form",code:"VAF-1",version:"2026-12",language:"en",instructions:"Complete every required field."}]),fee_items_json:JSON.stringify([{name:"Government visa fee",amount:120,currency:"GBP",feeType:"government_fee"}]),payment_methods_json:JSON.stringify([{method:"online_card"}]),originals_copies_json:JSON.stringify([{document:"Passport",originals:1,copies:1}]),application_steps_json:JSON.stringify([{step:1,title:"Submit online"}]),appointment_wait_min_days:8,appointment_wait_max_days:15,appointment_wait_notes:"Published local wait estimate.",form_language:"en",form_version:"2026-12",passport_return_notes:"Courier or pickup as instructed.",processing_source_url:"https://www.gov.uk/visa-processing-times",fee_amount:120,fee_currency:"GBP",fee_notes:null,processing_min_days:15,processing_max_days:30,processing_notes:"Published service standard.",source_url:"https://www.gov.uk/standard-visitor/apply-standard-visitor-visa",last_verified_at:"2026-12-24T00:00:00Z",office_name:"UK Visa Application Centre",address:"Verified address",city:"Mexico City",host_country:"MX",jurisdiction_description:"Mexico residents"};
  const db={prepare(sql){return {bind(){return {all:async()=>({results:sql.includes("visa_application_routes")?[route]:[]})}}};}};
  const result=await (await import("../src/visa-engine.js")).answerVisaQuestion({DB:db,AI:{async run(model,options){prompt=options.messages[1].content;return {response:"Apply online, then attend biometrics at the verified centre. See official links."};}}},{question:"How do I apply for a UK visitor visa?",countryCode:"GB",nationality:"VN",passportType:"ordinary",residenceCountry:"MX",purpose:"tourism",stayDays:14});
  assert.equal(result.status,"ADVISORY_SOURCE_GROUNDED");
  assert.match(prompt,/UK Visa Application Centre/);
  assert.match(prompt,/Legal residence required/);
  assert.match(prompt,/Valid passport/);
  assert.match(prompt,/120/);
  assert.match(prompt,/15/);
  assert.match(prompt,/appointmentUrl/);
  assert.match(prompt,/14/);
  assert.match(prompt,/Official visitor form/);
  assert.match(prompt,/Government visa fee/);
  assert.match(prompt,/online_card/);
  assert.match(prompt,/appointmentWait/);
  assert.match(prompt,/Published local wait estimate/);
  assert.match(prompt,/processingSourceUrl/);
  let mismatchedAiCalled=false;
  const mismatch=await (await import("../src/visa-engine.js")).answerVisaQuestion({DB:db,AI:{async run(){mismatchedAiCalled=true;return {response:"not allowed"};}}},{question:"How do I apply for a UK visitor visa?",countryCode:"GB",nationality:"VN",passportType:"ordinary",residenceCountry:"CA",purpose:"tourism",stayDays:14});
  assert.equal(mismatch.status,"NO_VERIFIED_EVIDENCE");
  assert.equal(mismatchedAiCalled,false,"AI must not show a filing office outside its accepted residence jurisdiction");
});

test("dual nationality is validated and evaluated as a separate passport rather than merged",async()=>{
  const input={...validInput,additionalNationality:"MX"};
  const validated=validateVisaCheckInput(input);
  assert.equal(validated.ok,true);
  assert.equal(validated.value.additionalNationality,"MX");
  const result=await checkVisaReadiness({DB:emptyDb()},input);
  assert.equal(result.additionalNationalityAssessment.passportNationality,"MX");
  assert.equal(result.additionalNationalityAssessment.visaEligibility.status,"NOT_YET_VERIFIED");
  assert.equal(result.additionalNationalityAssessment.transitReadiness.status,"NOT_YET_VERIFIED");
  assert.equal(result.additionalNationalityAssessment.airlineBoardingReadiness.status,"NOT_YET_VERIFIED");
  assert.equal(result.additionalNationalityAssessment.borderEntryReadiness.status,"NOT_YET_VERIFIED");
  assert.match(result.additionalNationalityAssessment.notice,/separate assessment/i);
  assert.equal(validateVisaCheckInput({...input,additionalNationality:"Mexico"}).ok,false);
});
test("destination airport IATA code and visa issue date are validated",()=>{
  assert.equal(validateVisaCheckInput({...validInput,destinationAirportCode:"LHR"}).ok,true);
  assert.equal(validateVisaCheckInput({...validInput,destinationAirportCode:"London"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],issuedOn:"2027-04-11"}]}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],issuedOn:"2027-03-01"}]}).ok,true);
  assert.equal(validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],issuedOn:"2027-12-31",validUntil:"2027-04-01"}]}).ok,false);
});
test("expired, pending or revoked third-country documents cannot satisfy recognition rules",async()=>{
  const row={id:"recognition-status",rule_version:1,rule_type:"third_country_recognition",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",recognition_basis:"third_country_visa",recognized_issuer:"US",recognized_document_type:"visa",visa_category:"visitor",minimum_remaining_validity_days:30,entry_count_condition:"multiple",must_be_used:1,effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",last_verified_at:"2027-02-01T00:00:00Z",summary:"Reviewed third-country document rule"};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="third_country_recognition"?[row]:[]})}}};}};
  for(const documentStatus of ["unknown","expired","pending","revoked"]){
    const result=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],documentStatus}]});
    assert.equal(result.visaEligibility.status,"NOT_YET_VERIFIED",documentStatus);
  }
  const valid=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],documentStatus:"valid"}]});
  assert.equal(valid.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
});

test("AI visa assistant returns live Brave search leads as unverified and never upgrades them to legal evidence",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async url=>{
    assert.match(String(url),/api\.search\.brave\.com\/res\/v1\/web\/search/);
    return new Response(JSON.stringify({web:{results:[{title:"Government visa portal",url:"https://immigration.example.gov/visa",description:"Official information candidate."},{title:"Travel blog",url:"http://unsafe.example/blog",description:"Not HTTPS."}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const db={prepare(sql){return {bind(){return {all:async()=>({results:[]})}}};}};
    const result=await (await import("../src/visa-engine.js")).answerVisaQuestion({DB:db,BRAVE_SEARCH_API_KEY:"test-only",AI:{async run(){throw new Error("AI must not run without reviewed legal evidence");}}},{question:"What are the visa requirements?",countryCode:"GB",nationality:"VN",residenceCountry:"MX",purpose:"tourism"});
    assert.equal(result.status,"NO_VERIFIED_EVIDENCE");
    assert.equal(result.liveSearchStatus,"LIVE_SEARCH_COMPLETED_UNVERIFIED");
    assert.equal(result.liveSearchCandidates.length,1);
    assert.equal(result.liveSearchCandidates[0].verificationStatus,"UNVERIFIED_SEARCH_CANDIDATE");
    assert.equal(result.liveSearchCandidates[0].authorityConfirmed,false);
    assert.match(result.answer,/NOT YET VERIFIED/);
    assert.match(result.answer,/unverified leads/);
  }finally{globalThis.fetch=originalFetch;}
});


test("AI-unavailable visa assistant still returns safe live-search leads and includes the traveler question",async()=>{
  const originalFetch=globalThis.fetch;
  let requestedUrl="";
  globalThis.fetch=async url=>{
    requestedUrl=String(url);
    return new Response(JSON.stringify({web:{results:[{title:"Official immigration portal",url:"https://immigration.example.gov/entry",description:"Candidate only."}]}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const result=await (await import("../src/visa-engine.js")).answerVisaQuestion({BRAVE_SEARCH_API_KEY:"test-only"},{question:"Do I need a visa for tourism?",countryCode:"GB",nationality:"VN",residenceCountry:"MX",purpose:"tourism"});
    assert.equal(result.status,"ASSISTANT_UNAVAILABLE");
    assert.equal(result.liveSearchStatus,"LIVE_SEARCH_COMPLETED_UNVERIFIED");
    assert.equal(result.liveSearchCandidates.length,1);
    assert.equal(result.liveSearchCandidates[0].authorityConfirmed,false);
    assert.match(decodeURIComponent(new URL(requestedUrl).searchParams.get("q")),/Do I need a visa for tourism/);
  }finally{globalThis.fetch=originalFetch;}
});

test("coverage separates monitored official sources from verified legal rules and routes", async () => {
  const { getVisaRuleCoverage } = await import("../src/visa-engine.js");
  const queries=[];
  const DB={prepare(sql){queries.push(sql);return {
    all:async()=>sql.includes("FROM visa_reference_countries")?{results:[{country_code:"MX",country_name:"Mexico"},{country_code:"CA",country_name:"Canada"},{country_code:"VN",country_name:"Vietnam"}]}:sql.includes("GROUP BY rule_type")?{results:[]} : sql.includes("GROUP BY country_code,topic")?{results:[{country_code:"MX",topic:"visa",source_count:2,verified_source_count:1,needs_recheck_count:1},{country_code:"MX",topic:"immigration",source_count:1,verified_source_count:0,needs_recheck_count:1},{country_code:"MX",topic:"fees",source_count:1,verified_source_count:0,needs_recheck_count:1}]} : sql.includes("FROM legal_sources GROUP BY")?{results:[{country_code:"MX",source_count:4,verified_source_count:1,needs_recheck_count:3}]}:{results:[]},
    first:async()=>sql.includes("FROM legal_sources")?{total_sources:4,source_countries:1,verified_sources:1,needs_recheck_sources:3,active_sources:4}:sql.includes("pair_count")?{pair_count:0}:sql.includes("visa_application_routes")?{count:0,countries:0,nationalities:0,verified_profile_pairs:0,last_verified_at:null}:{count:0,countries:0,host_countries:0}
  };}};
  const result=await getVisaRuleCoverage({DB});
  const pairQuery=queries.find(sql=>sql.includes("AS pair_count"));
  assert.ok(pairQuery.endsWith("passport_nationality<>'*')"));
  assert.equal(result.verifiedRuleCount,0);
  assert.equal(result.verifiedApplicationRouteCount,0);
  assert.equal(result.verifiedConsularOfficeCount,0);
  assert.equal(result.officialSourceCatalog.total,4);
  assert.equal(result.officialSourceCatalog.verified,1);
  assert.equal(result.officialSourceCatalog.byCountry[0].country_code,"MX");
  assert.equal(result.officialSourceCatalog.countries,3);
  assert.equal(result.officialSourceCatalog.countriesWithSources,1);
  assert.equal(result.officialSourceCatalog.byCountryAndTopic.length,18,"coverage matrix must include every required topic for every known country");
  const mexicoVisaTopic=result.officialSourceCatalog.byCountryAndTopic.find(row=>row.countryCode==="MX"&&row.topic==="visa");
  assert.equal(mexicoVisaTopic.verifiedSourceCount,1);
  assert.equal(result.officialSourceCatalog.coverageGaps.length,3,"countries with zero source records must still appear in the gap report");
  assert.deepEqual(result.officialSourceCatalog.coverageGaps.find(row=>row.countryCode==="CA").missingVerifiedTopics,["visa","immigration","border_entry","consular_directory","fees","processing_times"]);
  assert.deepEqual(result.officialSourceCatalog.coverageGaps.find(row=>row.countryCode==="MX").missingVerifiedTopics,["immigration","border_entry","consular_directory","fees","processing_times"]);
  assert.equal(result.officialSourceCatalog.requiredTopics.length,6);
  assert.equal(result.coverageStatus,"NO_VERIFIED_VISA_RULES_YET");
  assert.match(result.coverageLimitations[3],/not a visa rule/);
});

test("specific visa class is retained separately from broad recognition category",()=>{
  const input={...validInput,documents:[{issuerCountry:"US",documentType:"permanent_residence",visaCategory:"immigration",visaCategoryDetail:"us_green_card",documentStatus:"valid",validUntil:"2030-01-01",entryCount:"multiple",entriesAllowed:null,entriesUsed:0,used:true}]};
  const result=validateVisaCheckInput(input);
  assert.equal(result.ok,true);
  assert.equal(result.value.documents[0].visaCategory,"immigration");
  assert.equal(result.value.documents[0].visaCategoryDetail,"us_green_card");
  assert.equal(result.value.documents[0].documentType,"permanent_residence");
});
test("visa document status accepts refused, suspended and lost states without treating them as valid",()=>{
  for(const documentStatus of ["refused","suspended","lost"]){
    const result=validateVisaCheckInput({...validInput,documents:[{...validInput.documents[0],documentStatus}]});
    assert.equal(result.ok,true);
    assert.equal(result.value.documents[0].documentStatus,documentStatus);
  }
});
