import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function fixture(rows=[]){
  const calls=[];
  return {
    calls,
    env:{
      DB:{prepare(sql){calls.push(sql);return {bind(...args){return {all:async()=>({results:rows})};}};}},
      SITE_ORIGIN:"https://flysmartglobal.pages.dev",
      SESSION_SECRET:"test-session-secret"
    }
  };
}

test("public visa office directory returns only verified, effective offices accepted for the supplied residence",async()=>{
  const rows=[
    {id:"office-mx",destination_country:"GB",office_name:"Mexico applicants",status:"verified",effective_from:"2026-01-01",effective_to:null,accepted_residence_countries_json:'["MX"]',submission_modes_json:'["in_person"]'},
    {id:"office-us",destination_country:"GB",office_name:"US applicants",status:"verified",effective_from:"2026-01-01",effective_to:null,accepted_residence_countries_json:'["US"]',submission_modes_json:'["mail"]'}
  ];
  const f=fixture(rows);
  const response=await worker.fetch(new Request("https://api.example.test/api/visa/application-offices?destinationCountry=GB&residenceCountry=MX"),f.env);
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.status,"VERIFIED_OFFICES_FOUND");
  assert.deepEqual(body.offices.map(x=>x.id),["office-mx"]);
  assert.deepEqual(body.offices[0].acceptedResidenceCountries,["MX"]);
  assert.match(f.calls[0],/WHERE status='verified' AND destination_country=\?/);
  assert.match(f.calls[0],/effective_from<=date\('now'\)/);
  assert.match(f.calls[0],/ORDER BY host_country,city,office_name LIMIT 500$/);
});

test("public visa office directory rejects malformed country codes before querying D1",async()=>{
  const f=fixture();
  const response=await worker.fetch(new Request("https://api.example.test/api/visa/application-offices?destinationCountry=GBR&residenceCountry=MX"),f.env);
  assert.equal(response.status,400);
  assert.equal(f.calls.length,0);
});
