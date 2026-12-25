import test from "node:test";
import assert from "node:assert/strict";
import { validateAlertInput } from "../src/price-alerts.js";

test("A7 accepts valid opt-in alert input and converts target to minor units",()=>{
  const value=validateAlertInput({origin:"mex",destination:"nrt",month:"2027-04",currency:"USD",market:"MX",targetPrice:850,consent:true});
  assert.deepEqual(value,{origin:"MEX",destination:"NRT",month:"2027-04",currency:"USD",market:"MX",targetPriceMinor:85000});
});
test("A7 rejects missing consent, invalid routes, months, currencies and thresholds",()=>{
  const base={origin:"MEX",destination:"NRT",month:"2027-04",currency:"USD",market:"MX",targetPrice:850,consent:true};
  for(const change of [{consent:false},{origin:"MX"},{destination:"MEX"},{month:"2027-13"},{currency:"BTC"},{market:"CA"},{targetPrice:0},{targetPrice:-1},{targetPrice:"not-a-price"}]){
    assert.equal(validateAlertInput({...base,...change}),null);
  }
});
test("A7 handles zero-decimal VND targets without multiplying by 100",()=>{
  const value=validateAlertInput({origin:"HAN",destination:"SGN",month:"2027-05",currency:"VND",market:"VN",targetPrice:2500000,consent:true});
  assert.equal(value.targetPriceMinor,2500000);
});
