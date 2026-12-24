import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const {calculate}=require("../crypto-fee-calculator.js");

test("calculates spread, explicit provider fees and a separate TRX network fee",()=>{
  const r=calculate({amount:1000,providerRate:0.999,referenceRate:1,percentFee:1,fixedFee:2,networkFeeAmount:5,networkTokenRate:0.25});
  assert.equal(r.marketGross,1000);
  assert.equal(r.providerGross,999);
  assert.equal(r.spread,1);
  assert.equal(r.providerCosts,11.99);
  assert.equal(r.networkFeeValue,1.25);
  assert.equal(r.platformFee,0);
  assert.equal(Number(r.estimatedReceived.toFixed(2)),987.01);
  assert.equal(Number(r.totalCostVsReference.toFixed(2)),14.24);
});

test("allows an explicitly confirmed zero network fee without a gas-token price",()=>{
  const r=calculate({amount:100,providerRate:1,referenceRate:1,percentFee:0,fixedFee:0,networkFeeAmount:0,networkTokenRate:null});
  assert.equal(r.networkFeeValue,0);
  assert.equal(r.estimatedReceived,100);
});

test("does not treat a missing network fee as zero",()=>{
  assert.throws(()=>calculate({amount:100,providerRate:1,referenceRate:1,percentFee:0,fixedFee:0,networkFeeAmount:"",networkTokenRate:null}));
});

test("requires the gas-token price when a network fee is charged",()=>{
  assert.throws(()=>calculate({amount:100,providerRate:1,referenceRate:1,percentFee:0,fixedFee:0,networkFeeAmount:2,networkTokenRate:null}),/network gas token/);
});

test("rejects negative fees and out-of-range percentage fees",()=>{
  const base={amount:100,providerRate:1,referenceRate:1,percentFee:0,fixedFee:0,networkFeeAmount:0,networkTokenRate:null};
  assert.throws(()=>calculate({...base,fixedFee:-1}));
  assert.throws(()=>calculate({...base,percentFee:100.1}));
});

test("keeps a better provider rate visible as a negative spread rather than hiding it",()=>{
  const r=calculate({amount:10,providerRate:101,referenceRate:100,percentFee:0,fixedFee:0,networkFeeAmount:0,networkTokenRate:null});
  assert.equal(r.spread,-10);
  assert.equal(r.estimatedReceived,1010);
});
