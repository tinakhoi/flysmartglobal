import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateTravelerProfile } from "../src/index.js";

const baseProfile = () => ({
  passportNationality:"VN",
  passportType:"ordinary",
  passportExpiry:"2031-04-30",
  residenceCountry:"MX",
  additionalNationalities:["US","CA","US"],
  residenceDocuments:[
    {type:"permanent_residence",issuingCountry:"US",expiryDate:null,visaCategory:"immigration",documentStatus:"valid",entryCount:"multiple",entriesAllowed:null,entriesUsed:null},
    {type:"visa",issuingCountry:"JP",expiryDate:"2029-05-31",issuedOn:"2027-01-01",visaCategory:"tourism",visaCategoryDetail:"Temporary visitor",documentStatus:"valid",entryCount:"multiple",entriesAllowed:3,entriesUsed:1}
  ]
});

test("traveler profile preserves passport expiry, multiple citizenships and multiple visa/residence documents",()=>{
  const input=baseProfile();
  input.passportNumber="must-not-be-stored";
  input.residenceDocuments[1].documentNumber="must-not-be-stored";
  const profile=validateTravelerProfile(input);
  assert.ok(profile);
  assert.equal(profile.passportExpiry,"2031-04-30");
  assert.deepEqual(profile.additionalNationalities,["US","CA"]);
  assert.equal(profile.residenceDocuments.length,2);
  assert.equal(profile.residenceDocuments[0].type,"permanent_residence");
  assert.equal(profile.residenceDocuments[1].type,"visa");
  assert.equal(profile.residenceDocuments[1].entriesAllowed,3);
  assert.equal("passportNumber" in profile,false);
  assert.equal("documentNumber" in profile.residenceDocuments[1],false);
});

test("traveler profile rejects invalid expiry dates, unsupported documents and more than ten records",()=>{
  const invalidExpiry=baseProfile();invalidExpiry.passportExpiry="2031-02-30";
  assert.equal(validateTravelerProfile(invalidExpiry),null);
  const invalidDoc=baseProfile();invalidDoc.residenceDocuments[0].type="bank_statement";
  assert.equal(validateTravelerProfile(invalidDoc),null);
  const tooMany=baseProfile();tooMany.residenceDocuments=Array.from({length:11},()=>({type:"other",issuingCountry:"US",expiryDate:null}));
  assert.equal(validateTravelerProfile(tooMany),null);
  const invalidEntries=baseProfile();invalidEntries.residenceDocuments[1].entriesUsed=4;
  assert.equal(validateTravelerProfile(invalidEntries),null);
});

test("Traveler Profile UI has explicit storage and AI-sharing consent and no browser-side persistence",async()=>{
  const [ui,html,prebooking,worker]=await Promise.all([
    readFile(new URL("../../traveler-profile-ui.js",import.meta.url),"utf8"),
    readFile(new URL("../../visa-immigration/index.html",import.meta.url),"utf8"),
    readFile(new URL("../../pre-booking-visa-check.js",import.meta.url),"utf8"),
    readFile(new URL("../src/index.js",import.meta.url),"utf8")
  ]);
  assert.match(html,/traveler-profile-panel/);
  assert.match(html,/tp-store-consent/);
  assert.match(html,/tp-share-ai/);
  assert.match(ui,/api\("\/api\/traveler\/profile","PUT"/);
  assert.match(ui,/api\("\/api\/traveler\/profile\/ai-sharing","PATCH"/);
  assert.match(ui,/api\("\/api\/traveler\/profile","DELETE"/);
  assert.match(ui,/additionalNationalities/);
  assert.match(ui,/residenceDocuments/);
  assert.doesNotMatch(ui,/localStorage|sessionStorage/);
  assert.match(prebooking,/pv-manage-profile/);
  assert.match(prebooking,/passportExpiry/);
  assert.match(worker,/ai_share_consent_at IS NOT NULL/);
  assert.match(worker,/decryptTravelerProfile/);
});

test("Traveler Profile reads, writes, consent changes and deletion are scoped only to the authenticated owner",async()=>{
  const worker=await readFile(new URL("../src/index.js",import.meta.url),"utf8");
  const getStart=worker.indexOf('if(path==="/api/traveler/profile"&&method==="GET")');
  const putStart=worker.indexOf('if(path==="/api/traveler/profile"&&method==="PUT")',getStart);
  const shareStart=worker.indexOf('if(path==="/api/traveler/profile/ai-sharing"&&method==="PATCH")',putStart);
  const deleteStart=worker.indexOf('if(path==="/api/traveler/profile"&&method==="DELETE")',shareStart);
  const reportStart=worker.indexOf('if(path==="/api/visa/reports"&&method==="GET")',deleteStart);
  assert.ok(getStart>=0&&putStart>getStart&&shareStart>putStart&&deleteStart>shareStart&&reportStart>deleteStart);
  const getRoute=worker.slice(getStart,putStart);
  const putRoute=worker.slice(putStart,shareStart);
  const shareRoute=worker.slice(shareStart,deleteStart);
  const deleteRoute=worker.slice(deleteStart,reportStart);
  assert.match(getRoute,/userOperationsRateLimitResponse\(env,user,"traveler-profile-read",30,headers\)/);
  assert.match(putRoute,/userOperationsRateLimitResponse\(env,user,"traveler-profile-write",10,headers\)/);
  assert.match(shareRoute,/userOperationsRateLimitResponse\(env,user,"traveler-profile-ai-sharing",10,headers\)/);
  assert.match(deleteRoute,/userOperationsRateLimitResponse\(env,user,"traveler-profile-delete",10,headers\)/);
  assert.match(getRoute,/FROM traveler_profiles WHERE user_id=\?\"\)\.bind\(user\.id\)/);
  assert.match(putRoute,/VALUES\(\?,\?,\?,/);
  assert.match(putRoute,/\.bind\(user\.id,encrypted\.ciphertext,encrypted\.iv/);
  assert.match(shareRoute,/WHERE user_id=\?\"\)\.bind\(b\.enabled\?1:0,user\.id\)/);
  assert.match(deleteRoute,/DELETE FROM traveler_profiles WHERE user_id=\?\"\)\.bind\(user\.id\)/);
  for(const route of [getRoute,putRoute,shareRoute,deleteRoute]){
    assert.match(route,/if\(!user\)return fail\("Authentication required\.\",401\)/);
    assert.doesNotMatch(route,/b\.userId|searchParams\.get\("userId"\)/);
  }
});
