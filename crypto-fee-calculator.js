/* FLYSMARTGLOBAL crypto fee estimator. Informational only; no transactions or custody. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.FSGCryptoFeeCalculator=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  function calculate(input){
    const required=["amount","providerRate","referenceRate","percentFee","fixedFee","networkFeeAmount"];
    if(!input||required.some(key=>input[key]===null||input[key]===undefined||input[key]===""))throw new TypeError("A required quote or fee field is missing; unknown fees must not be assumed to be zero.");
    const amount=Number(input.amount),providerRate=Number(input.providerRate),referenceRate=Number(input.referenceRate);
    const percentFee=Number(input.percentFee),fixedFee=Number(input.fixedFee),networkFeeAmount=Number(input.networkFeeAmount);
    const networkTokenRate=input.networkTokenRate===null||input.networkTokenRate===undefined||input.networkTokenRate===""?null:Number(input.networkTokenRate);
    if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(providerRate)||providerRate<=0||!Number.isFinite(referenceRate)||referenceRate<=0)throw new TypeError("Amount and both exchange rates must be greater than zero.");
    if(!Number.isFinite(percentFee)||percentFee<0||percentFee>100||!Number.isFinite(fixedFee)||fixedFee<0||!Number.isFinite(networkFeeAmount)||networkFeeAmount<0)throw new TypeError("Enter confirmed non-negative provider and network fees; percentage must be between 0 and 100.");
    if(networkFeeAmount>0&&(!Number.isFinite(networkTokenRate)||networkTokenRate<=0))throw new TypeError("A valid fiat price for the network gas token is required when the network fee is greater than zero.");
    const marketGross=amount*referenceRate;
    const providerGross=amount*providerRate;
    const spread=marketGross-providerGross;
    const explicitPercentFee=providerGross*percentFee/100;
    const providerCosts=explicitPercentFee+fixedFee;
    const networkFeeValue=networkFeeAmount===0?0:networkFeeAmount*networkTokenRate;
    const platformFee=0;
    const estimatedReceived=providerGross-providerCosts;
    const totalCostVsReference=spread+providerCosts+networkFeeValue;
    return Object.freeze({marketGross,providerGross,spread,explicitPercentFee,providerCosts,networkFeeValue,platformFee,estimatedReceived,totalCostVsReference,networkFeeAmount,networkTokenRate});
  }
  return Object.freeze({calculate});
});
