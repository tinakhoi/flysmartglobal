import test from "node:test";
import assert from "node:assert/strict";
import { validateVisaCheckInput } from "../src/visa-engine.js";
const base={passportNationality:"VN",passportType:"ordinary",residenceCountry:"MX",destinationCountry:"GB",purpose:"tourism",departureDate:"2027-04-10",stayDays:10};

test("visa application purposes cover visit, fiance, family sponsorship, sibling sponsorship and asylum",()=>{
  const extended=["family_visit","fiance","family_sponsorship","family_reunification","sibling_sponsorship","permanent_residence","medical","asylum"];
  for(const purpose of extended){
    const result=validateVisaCheckInput({...base,purpose});
    assert.equal(result.ok,true,purpose+" must be accepted by the Step 5.1 visa engine");
    assert.equal(result.value.purpose,purpose);
  }
});
