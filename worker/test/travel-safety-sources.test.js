import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function envWithDb({rows=[],failure=null}={}) {
  const calls=[];
  return {
    calls,
    env:{
      DB:{
        prepare(sql){
          calls.push(sql);
          return {all:async()=>{
            if(failure)throw failure;
            return {results:rows};
          }};
        }
      },
      SITE_ORIGIN:"https://flysmartglobal.pages.dev",
      SESSION_SECRET:"test-session-secret"
    }
  };
}

test("public travel-safety source registry uses a bounded read-only query and returns only matching source rows",async()=>{
  const rows=[{id:"mx-safety",country_code:"MX",topic:"travel_safety_advisory",monitor_status:"checked"}];
  const fixture=envWithDb({rows});
  const response=await worker.fetch(new Request("https://api.example.test/api/travel-safety/sources"),fixture.env);
  const body=await response.json();
  assert.equal(response.status,200);
  assert.deepEqual(body.sources,rows);
  assert.match(fixture.calls[0],/s\.topic LIKE 'travel_safety_%'/);
  assert.match(fixture.calls[0],/ORDER BY s\.country_code,s\.jurisdiction,s\.agency LIMIT 500$/);
  assert.doesNotMatch(fixture.calls[0],/^\s*(INSERT|UPDATE|DELETE|REPLACE)/i);
  assert.match(response.headers.get("cache-control")||"",/max-age=300/);
});

test("public travel-safety source registry fails closed when D1 is unavailable",async()=>{
  const fixture=envWithDb({failure:new Error("D1 unavailable")});
  const response=await worker.fetch(new Request("https://api.example.test/api/travel-safety/sources"),fixture.env);
  const body=await response.json();
  assert.equal(response.status,503);
  assert.match(body.error,/not configured yet/i);
});
