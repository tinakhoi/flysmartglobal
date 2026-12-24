import test from "node:test";
import assert from "node:assert/strict";
import { reviewLegalChange } from "../src/legal-monitor.js";

function createDb(){
  const writes=[];
  return {
    writes,
    prepare(sql){
      return {
        params:[],
        bind(...params){this.params=params;return this;},
        async first(){return {id:"change-1",source_id:"source-1",detected_at:"2026-12-24T00:00:00Z",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"immigration",url:"https://www.gob.mx/example"};},
        async run(){writes.push({sql,params:this.params});return {success:true};}
      };
    }
  };
}
const translations={
  title:{en:"Reviewed update",es:"Actualización revisada",vi:"Cập nhật đã rà soát"},
  summary:{en:"Reviewed official update.",es:"Actualización oficial revisada.",vi:"Cập nhật chính thức đã rà soát."}
};

test("legal update publication rejects impossible publication and effective dates",async()=>{
  const db=createDb();
  const result=await reviewLegalChange({DB:db},{id:"admin-1"},{changeId:"change-1",decision:"publish",...translations,publishedAt:"2026-02-31"});
  assert.equal(result.ok,false);
  assert.equal(result.status,400);
  assert.equal(db.writes.length,0);
});

test("legal update publication rejects malformed date formats",async()=>{
  const db=createDb();
  const result=await reviewLegalChange({DB:db},{id:"admin-1"},{changeId:"change-1",decision:"publish",...translations,effectiveAt:"24/12/2026"});
  assert.equal(result.ok,false);
  assert.equal(result.status,400);
  assert.equal(db.writes.length,0);
});

test("legal update publication accepts valid ISO publication and effective dates",async()=>{
  const db=createDb();
  const result=await reviewLegalChange({DB:db},{id:"admin-1"},{changeId:"change-1",decision:"publish",...translations,publishedAt:"2026-12-20",effectiveAt:"2026-12-24"});
  assert.equal(result.ok,true);
  assert.equal(db.writes.length,2);
  assert.match(db.writes[0].sql,/INSERT INTO legal_updates/);
  assert.deepEqual(db.writes[0].params.slice(-4),["2026-12-20","2026-12-24","admin-1",db.writes[0].params.at(-1)]);
});
