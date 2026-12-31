import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("API health separates credential presence from live provider verification",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    FLIGHTBYTE_API_KEY:"configured-flightbyte-test-key",
    FLIGHTBYTE_WEBHOOK_SECRET:"configured-webhook-test-secret",
    OAG_SUBSCRIPTION_KEY:"configured-oag-test-key",
    TRAVELPAYOUTS_API_TOKEN:"configured-travelpayouts-test-token",
    RESEND_API_KEY:"configured-resend-test-key",
    RESEND_FROM:"alerts@example.test",
    BRAVE_SEARCH_API_KEY:"configured-brave-test-key",
    AI:{async run(){return {}; }},
    DB:{prepare(){return {bind(){return this;},async first(){return {ok:1};}};}}
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/health"),env);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.connectionEvidence.flightByte.apiKeyConfigured,true);
  assert.equal(data.connectionEvidence.flightByte.liveProviderVerified,false);
  assert.equal(data.connectionEvidence.oag.subscriptionKeyConfigured,true);
  assert.equal(data.connectionEvidence.oag.liveProviderVerified,false);
  assert.equal(data.connectionEvidence.travelpayouts.liveProviderVerified,false);
  assert.equal(data.connectionEvidence.resend.liveEmailVerified,false);
  assert.equal(data.connectionEvidence.braveSearch.liveSearchVerified,false);
  assert.equal(data.connectionEvidence.workersAI.liveInferenceVerified,false);
  assert.equal(JSON.stringify(data).includes("configured-oag-test-key"),false,"health must never expose provider secrets");
});
