import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("legal coverage reports D1 daily row-read exhaustion separately from missing schema",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"legal-coverage-test-session-secret",
    DB:{
      prepare(){
        return {bind(){return this;},async first(){throw new Error("Your account has exceeded D1's free tier daily row read limit. [code: 7500]");}};
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/legal/coverage"),env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.ok,false);
  assert.equal(body.code,"D1_DAILY_ROW_READ_LIMIT");
  assert.match(body.error,/quota reset/i);
});

test("legal coverage keeps non-quota storage failures distinct",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"legal-coverage-test-session-secret",
    DB:{
      prepare(){
        return {bind(){return this;},async first(){throw new Error("no such table: legal_sources");}};
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/legal/coverage"),env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.code,"VISA_COVERAGE_UNAVAILABLE");
});

test("Visa assistant returns explicit D1 quota response instead of leaking an internal HTTP 500",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"visa-assistant-quota-test-session-secret",
    DB:{
      prepare(){
        return {bind(){return this;},async first(){throw new Error("Your account has exceeded D1's free tier daily row read limit. [code: 7500]");},async run(){throw new Error("Your account has exceeded D1's free tier daily row read limit. [code: 7500]");}};
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/visa/assistant",{
    method:"POST",
    headers:{"content-type":"application/json","origin":"https://flysmartglobal.pages.dev"},
    body:JSON.stringify({question:"Can I enter the UK as a visitor?",countryCode:"GB",nationality:"VN",residenceCountry:"MX",purpose:"tourism",departureDate:"2027-02-01",stayDays:7})
  }),env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.ok,false);
  assert.equal(body.code,"D1_DAILY_ROW_READ_LIMIT");
  assert.match(body.error,/No entry decision was made/);
});

test("public Legal Sources reports D1 quota exhaustion instead of the old not-configured message",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"legal-sources-test-session-secret",
    DB:{
      prepare(){
        return {async all(){throw new Error("Your account has exceeded D1's free tier daily row read limit. [code: 7500]");}};
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/legal/sources",{headers:{origin:"https://flysmartglobal.pages.dev"}}),env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.ok,false);
  assert.equal(body.code,"D1_DAILY_ROW_READ_LIMIT");
  assert.doesNotMatch(body.error,/not configured/i);
});

test("public Legal Sources distinguishes database/schema errors from D1 quota exhaustion",async()=>{
  const env={
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:"legal-sources-test-session-secret",
    DB:{
      prepare(){
        return {async all(){throw new Error("no such table: legal_sources");}};
      }
    }
  };
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/legal/sources",{headers:{origin:"https://flysmartglobal.pages.dev"}}),env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.equal(body.ok,false);
  assert.notEqual(body.code,"D1_DAILY_ROW_READ_LIMIT");
  assert.match(body.error,/database query failed/i);
});


test("aviation provider readiness uses bounded existence probes, never full-table COUNT scans",async()=>{
  const sql=[];
  const env={SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:"aviation-provider-test-session-secret",DB:{prepare(statement){sql.push(statement);return {async first(){return null;}};}}};
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/aviation/providers"),env);
  assert.equal(response.status,200);
  assert.ok(sql.length>=3);
  assert.ok(sql.every(statement=>/SELECT 1 .*LIMIT 1/i.test(statement)));
  assert.ok(sql.every(statement=>!statement.toUpperCase().includes("COUNT(")));
});

test("legal source registry preserves needs-review attention while bounding admin source reads",async()=>{
  const source=await import("../src/legal-monitor.js");
  const sql=[];
  const env={DB:{prepare(statement){sql.push(statement);return {async all(){return {results:[]};}};}}};
  await source.publicLegalSources(env);
  await source.adminLegalSources(env);
  assert.ok(sql[0].includes("EXISTS (SELECT 1 FROM legal_source_changes c WHERE c.source_id=legal_sources.id AND c.review_status='needs_review')"));
  assert.match(sql[0],/LIMIT 500/i);
  assert.match(sql[1],/LIMIT 500/i);
});
