import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("health capability probes use bounded D1 reads instead of full-table COUNT scans", async()=>{
  const queries=[];
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"health-test-session-secret",
    AI:{run:async()=>({})},
    DB:{
      prepare(sql){
        return {
          async first(){
            queries.push(sql);
            return null;
          }
        };
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/health"),env);
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.ok,true);
  assert.equal(body.capabilities.partnerApplications,true);
  assert.equal(body.capabilities.visaRuleEngine,true);
  assert.equal(body.capabilities.visaReadinessReports,true);
  assert.equal(body.capabilities.visaApplicationIntelligence,true);
  assert.equal(body.capabilities.visaApplicationEvidence,true);
  assert.ok(queries.length>=7);
  assert.ok(queries.every(sql=>/LIMIT 1/i.test(sql)),queries.join("\n"));
  assert.equal(queries.some(sql=>/COUNT\s*\(/i.test(sql)),false);
});
