import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function createDb(){
  const queries=[];
  return {
    queries,
    prepare(sql){
      queries.push(sql);
      return {
        bind(){return this;},
        async all(){return {results:[]};},
        async first(){return null;}
      };
    }
  };
}
const envFor=db=>({
  DB:db,
  SITE_ORIGIN:"https://flysmartglobal.pages.dev",
  SESSION_SECRET:"test-only-session-secret-with-at-least-32-bytes"
});

test("public destination discovery returns published destinations only",async()=>{
  const db=createDb(),env=envFor(db);
  const request=new Request("https://flysmartglobal.pages.dev/api/marketplace/destinations?kind=city&lang=en",{
    headers:{Origin:env.SITE_ORIGIN}
  });
  const response=await worker.fetch(request,env);
  assert.equal(response.status,200);
  assert.match(db.queries[0],/WHERE d\.status='published'/);
  assert.doesNotMatch(db.queries[0],/d\.status!='archived'/);
});

test("public business detail query excludes pending and unverified records",async()=>{
  const db=createDb(),env=envFor(db);
  const request=new Request("https://flysmartglobal.pages.dev/api/marketplace/business/example-business",{
    headers:{Origin:env.SITE_ORIGIN}
  });
  const response=await worker.fetch(request,env);
  assert.equal(response.status,404);
  assert.match(db.queries[0],/b\.listing_status='published'/);
  assert.match(db.queries[0],/b\.verification_status IN \('verified','data_provider_listed'\)/);
});
