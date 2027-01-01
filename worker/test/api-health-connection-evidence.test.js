import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("API health separates credential presence from live provider verification",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"health-test-session-secret-at-least-32-characters",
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
  assert.equal(data.connectionEvidence.flightByte.liveProviderVerification,"not_probed");
  assert.equal(data.connectionEvidence.oag.subscriptionKeyConfigured,true);
  assert.equal(data.connectionEvidence.oag.liveProviderVerification,"not_probed");
  assert.equal(data.connectionEvidence.travelpayouts.liveProviderVerification,"not_probed");
  assert.equal(data.connectionEvidence.resend.liveEmailVerification,"not_probed");
  assert.equal(data.connectionEvidence.braveSearch.liveSearchVerification,"not_probed");
  assert.equal(data.connectionEvidence.workersAI.liveInferenceVerification,"not_probed");
  assert.equal(JSON.stringify(data).includes("configured-oag-test-key"),false,"health must never expose provider secrets");
});
