import test from "node:test";
import assert from "node:assert/strict";
import { validateVisaCheckInput, checkVisaReadiness, getVisaRuleCoverage } from "../src/visa-engine.js";

const validInput = {
  passportNationality:"VN",
  passportType:"ordinary",
  residenceCountry:"MX",
  destinationCountry:"GB",
  purpose:"tourism",
  departureDate:"2027-04-10",
  stayDays:10,
  documents:[{issuerCountry:"US",documentType:"visa",visaCategory:"visitor",validUntil:"2027-12-31",entryCount:"multiple",used:true}],
  routeLegs:[{countryCode:"US",airportCode:"JFK",transitMode:"airside",separateTicket:true,selfTransfer:false,baggageRecheck:false,airportChange:false,overnight:false}],
  airlineCode:"AA"
};
function emptyDb() {
  return {prepare(sql){const result={all:async()=>({results:[]}),first:async()=>({n:0}),run:async()=>({meta:{changes:0}})};return {all:result.all,first:result.first,run:result.run,bind(){return result;}};}};
}
test("visa check validates required nationality, passport, destination and departure date",()=>{
  assert.equal(validateVisaCheckInput(validInput).ok,true);
  assert.equal(validateVisaCheckInput({...validInput,passportNationality:"Vietnam"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,passportType:"unknown"}).ok,false);
  assert.equal(validateVisaCheckInput({...validInput,departureDate:"2027-02-31"}).ok,false);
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
  const row={id:"rule-1",rule_version:2,rule_type:"entry",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",recognition_basis:"nationality",effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",source_published_at:"2027-01-01",last_verified_at:"2027-02-01T00:00:00Z",summary:"Official rule reference",maximum_stay_days:90};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="entry"?[row]:[]})}}};}};
  const result=await checkVisaReadiness({DB:db},validInput);
  assert.equal(result.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
  assert.equal(result.visaEligibility.decision,"REVIEW_REQUIRED");
  assert.equal(result.visaEligibility.matches[0].ruleId,"rule-1");
});
test("coverage reports no global visa coverage when no verified rules exist",async()=>{
  const result=await getVisaRuleCoverage({DB:emptyDb()});
  assert.equal(result.verifiedRuleCount,0);
  assert.equal(result.coverageStatus,"NO_VERIFIED_VISA_RULES_YET");
});

test("third-country visa recognition requires a matching issuer, document type and category",async()=>{
  const row={id:"recognition-1",rule_version:1,rule_type:"third_country_recognition",passport_nationality:"VN",passport_type:"ordinary",residence_country:"MX",destination_country:"GB",purpose:"tourism",recognition_basis:"third_country_visa",recognized_issuer:"US",recognized_document_type:"visa",visa_category:"visitor",minimum_remaining_validity_days:30,entry_count_condition:"multiple",must_be_used:1,effective_from:"2027-01-01",effective_to:null,source_url:"https://www.gov.uk/visit-uk",last_verified_at:"2027-02-01T00:00:00Z",summary:"Reviewed third-country document rule"};
  const db={prepare(sql){return {bind(type){return {all:async()=>({results:type==="third_country_recognition"?[row]:[]})}}};}};
  const matched=await checkVisaReadiness({DB:db},validInput);
  assert.equal(matched.visaEligibility.status,"VERIFIED_RULE_REFERENCE_FOUND");
  const wrongIssuer=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],issuerCountry:"CA"}]});
  assert.equal(wrongIssuer.visaEligibility.status,"NOT_YET_VERIFIED");
  const insufficientValidity=await checkVisaReadiness({DB:db},{...validInput,documents:[{...validInput.documents[0],validUntil:"2027-04-20"}]});
  assert.equal(insufficientValidity.visaEligibility.status,"NOT_YET_VERIFIED");
});
test("immigration assistant refuses to invent answers without reviewed evidence",async()=>{
  let called=false;
  const result=await (await import("../src/visa-engine.js")).answerVisaQuestion({DB:emptyDb(),AI:{async run(){called=true;return {response:"invented answer"};}}},{question:"Can I enter this country?",countryCode:"GB",nationality:"VN"});
  assert.equal(called,false);
  assert.equal(result.status,"NO_VERIFIED_EVIDENCE");
  assert.equal(result.stored,false);
});
