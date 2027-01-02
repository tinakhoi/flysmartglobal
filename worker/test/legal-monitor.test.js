import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLegalChange, runLegalMonitor, publicLegalSources, publicLegalUpdates, invalidateChangedLegalSource, reviewLegalChange, adminLegalSourceSnapshots } from "../src/legal-monitor.js";

const source = {
  country_code:"MX",
  jurisdiction:"MX-FEDERAL",
  topic:"immigration",
  agency:"Instituto Nacional de Migración",
  title:"Official immigration notice",
  url:"https://www.inm.gob.mx/"
};


test("changed official source atomically invalidates its verification evidence and every linked public legal record", async () => {
  const batches=[];
  const DB={
    prepare(sql){return {bind(...args){return {sql,args};}};},
    async batch(statements){batches.push(statements);return statements.map(()=>({meta:{changes:1}}));}
  };
  const source={id:"mx-visa-source",url:"https://www.gob.mx/inm/visas",country_code:"MX"};
  const result=await invalidateChangedLegalSource({DB},source,"2026-12-26T06:00:00.000Z");
  assert.equal(result.invalidated,true);
  assert.equal(batches.length,1);
  assert.equal(batches[0].length,5);
  assert.match(batches[0][0].sql,/verification_status=CASE WHEN verification_status='verified' THEN 'needs_recheck'/);
  assert.match(batches[0][0].sql,/verification_evidence_url=NULL/);
  assert.match(batches[0][1].sql,/UPDATE visa_rules SET status='draft'/);
  assert.match(batches[0][2].sql,/UPDATE visa_application_routes SET status='draft'/);
  assert.match(batches[0][3].sql,/UPDATE visa_application_offices SET status='draft'/);
  assert.match(batches[0][4].sql,/UPDATE legal_updates SET review_status='draft'/);
  for(const statement of batches[0].slice(1)) assert.deepEqual(statement.args.slice(-2),[source.url,source.country_code]);
});

test("AI legal analysis returns a structured candidate without publishing it", async () => {
  const candidate = {
    material_change:true,
    change_type:"visa_requirement",
    headline:"A visa requirement was amended",
    summary:"The official page describes a changed entry requirement.",
    published_date:"2026-12-20",
    effective_date:"2027-01-01",
    affected_nationalities:["Example nationality"],
    visa_categories:["visitor"],
    confidence:"medium",
    evidence_quotes:["Effective 1 January 2027"],
    reason:"The new excerpt contains an explicit effective date."
  };
  let called = false;
  const result = await analyzeLegalChange({
    AI:{async run(model,input){
      called = true;
      assert.equal(model,"@cf/google/gemma-4-26b-a4b-it");
      assert.match(input.messages[1].content,/OLD PAGE EXCERPT/);
      assert.match(input.messages[1].content,/NEW PAGE EXCERPT/);
      return {response:JSON.stringify(candidate)};
    }}
  },source,"Old official rule text","New official rule text");
  assert.equal(called,true);
  assert.equal(result.status,"analyzed");
  assert.equal(result.analysis.material_change,true);
  assert.equal(result.analysis.effective_date,"2027-01-01");
  assert.equal(result.analysis.evidence_quotes.length,1);
  assert.equal(Object.hasOwn(result,"published"),false);
});

test("AI legal analysis fails closed when the model returns malformed JSON", async () => {
  const result = await analyzeLegalChange({AI:{async run(){return {response:"not valid JSON"};}}},source,"old text","new text");
  assert.equal(result.status,"failed");
  assert.equal(result.analysis.confidence,"low");
  assert.equal(result.analysis.material_change,null);
});

test("AI legal analysis reports unavailable binding without inventing a result", async () => {
  const result = await analyzeLegalChange({},source,"old text","new text");
  assert.equal(result.status,"unavailable");
  assert.equal(result.analysis,null);
});

test("AI legal analysis requires a previous source snapshot", async () => {
  const result = await analyzeLegalChange({AI:{async run(){throw new Error("must not run");}}},source,"","new text");
  assert.equal(result.status,"missing_baseline");
  assert.equal(result.analysis,null);
});

test("scheduled monitor retries previously failed AI legal-change analysis",async()=>{
  const statements=[],updates=[];
  const item={id:"change-1",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",agency:"INM",title:"Visa update",url:"https://www.inm.gob.mx/",previous_text:"Old text",current_text:"New text"};
  const DB={prepare(sql){
    statements.push(sql);
    return {all:async()=>({results:sql.includes("WHERE c.ai_status")?[item]:[]}),first:async()=>null,run:async()=>({meta:{changes:1}}),bind(...args){if(sql.startsWith("UPDATE"))updates.push({sql,args});return this;}};
  }};
  const result=await runLegalMonitor({DB,AI:{async run(){return {response:JSON.stringify({material_change:false,change_type:"none",headline:"No legal change",summary:"No material legal change is evidenced.",published_date:null,effective_date:null,affected_nationalities:[],visa_categories:[],confidence:"medium",evidence_quotes:[],reason:"The text does not show a material legal change."})};}}});
  const retry=statements.find(sql=>sql.includes("WHERE c.ai_status"));
  assert.ok(retry);
  assert.match(retry,/queued_limit','unavailable','failed/);
  assert.equal(updates.length,1);
  assert.equal(result.checked,0);
});

test("five-minute official source capture stores a baseline without calling Workers AI",async()=>{
  const originalFetch=globalThis.fetch;
  const statements=[];
  let aiCalls=0;
  const sourceRow={id:"global-tr-mx-123",url:"https://www.gob.mx/inm/",last_content_hash:null,etag:null,last_modified:null,country_code:"MX",jurisdiction:"Mexico",topic:"visa",agency:"INM",title:"Mexico immigration authority"};
  const DB={prepare(sql){
    statements.push(sql);
    return {sql,args:[],bind(...args){this.args=args;return this;},
      async all(){return {results:sql.includes("FROM legal_sources WHERE active=1")?[sourceRow]:[]};},
      async first(){return null;},
      async run(){return {meta:{changes:1}};}
    };
  }};
  globalThis.fetch=async()=>new Response("<html><body>Official immigration guidance for foreign visitors.</body></html>",{status:200,headers:{"content-type":"text/html","etag":"source-v1"}});
  try{
    const result=await runLegalMonitor({DB,AI:{async run(){aiCalls++;throw new Error("AI must not run during baseline capture");}}},{skipAi:true});
    assert.equal(result.checked,1);
    assert.equal(result.captured,1);
    assert.equal(result.errors,0);
    assert.equal(result.aiSkipped,true);
    assert.equal(aiCalls,0);
    assert.ok(statements.some(sql=>sql.includes("INSERT OR IGNORE INTO legal_source_snapshots")),"official page text must be archived in D1");
    assert.ok(statements.some(sql=>sql.includes("UPDATE legal_sources SET last_checked_at")),"source check timestamp and content hash must be saved");
  }finally{globalThis.fetch=originalFetch;}
});

test("admin source snapshot viewer returns captured excerpts only for a known source",async()=>{
  const source={id:"global-tr-mx-123",country_code:"MX",title:"Mexico immigration authority",url:"https://www.gob.mx/inm/"};
  const snapshots=[{content_hash:"abc123",fetched_at:"2026-12-27T02:00:00.000Z",content_text:"Official immigration guidance excerpt."}];
  const DB={prepare(sql){return {bind(){return {first:async()=>source,all:async()=>({results:snapshots})};}};}};
  const result=await adminLegalSourceSnapshots({DB},"global-tr-mx-123");
  assert.equal(result.ok,true);
  assert.equal(result.source.id,source.id);
  assert.equal(result.snapshots.length,1);
  assert.equal(result.snapshots[0].content_text,snapshots[0].content_text);
  const invalid=await adminLegalSourceSnapshots({DB},"bad/id");
  assert.equal(invalid.ok,false);
});

test("official source monitor caps each invocation at four sources and two concurrent fetches",async()=>{
  const originalFetch=globalThis.fetch;
  const dueSources=Array.from({length:4},(_,index)=>({
    id:"source-"+index,url:"https://example.gov.mx/source-"+index,last_content_hash:null,
    etag:null,last_modified:null,country_code:"MX",jurisdiction:"Mexico",
    topic:"visa",agency:"Government",title:"Official source "+index
  }));
  const statements=[];
  let active=0,maxActive=0;
  const DB={prepare(sql){
    statements.push(sql);
    return {bind(){return this;},
      async all(){return {results:sql.includes("FROM legal_sources WHERE active=1")?dueSources:[]};},
      async first(){return null;},
      async run(){return {meta:{changes:1}};}
    };
  }};
  globalThis.fetch=async()=>{
    active++;
    maxActive=Math.max(maxActive,active);
    await new Promise(resolve=>setTimeout(resolve,5));
    active--;
    return new Response("<html><body>Official public immigration guidance.</body></html>",{status:200});
  };
  try{
    const result=await runLegalMonitor({DB},{skipAi:true});
    const due=statements.find(sql=>sql.includes("FROM legal_sources WHERE active=1"));
    assert.match(due,/LIMIT 4$/);
    assert.equal(result.checked,4);
    assert.equal(result.captured,4);
    assert.equal(result.errors,0);
    assert.equal(maxActive,2);
  }finally{globalThis.fetch=originalFetch;}
});

test("scheduled source query prioritizes visa, immigration, consular, fee and processing sources",async()=>{
  const statements=[];
  const DB={prepare(sql){statements.push(sql);return {all:async()=>({results:[]}),first:async()=>null,run:async()=>({meta:{changes:0}}),bind(){return this;}};}};
  await runLegalMonitor({DB});
  const due=statements.find(sql=>sql.includes("FROM legal_sources WHERE active=1"));
  assert.ok(due);
  for(const topic of ["immigration","visa%","border%","consular%","fees%","processing_times%","travel_safety_%"]){assert.ok(due.includes(topic),`missing priority topic ${topic}`);}
  assert.match(due,/last_error IS NOT NULL/,"failed captures must be scheduled independently of their normal check interval");
  assert.match(due,/last_http_status=403 THEN 1\.0/,"HTTP 403 sources retry after 24 hours");
  assert.match(due,/last_http_status=404 THEN 7\.0/,"HTTP 404 sources retry after seven days");
  assert.ok(due.includes("last_http_status IS NULL THEN 1.0/24.0"),"network failures retry after one hour");
  assert.match(due,/last_http_status BETWEEN 500 AND 599 THEN 0\.25/,"5xx sources retry after six hours");
  assert.match(due,/subrequest/,"subrequest failures use a separate retry interval");
  assert.match(due,/timeout/,"timeouts use a separate retry interval");
  assert.match(due,/ORDER BY CASE WHEN last_error IS NOT NULL THEN 0 ELSE 1 END/,"failed sources must not starve behind the normal catalogue");
  assert.match(due,/LIMIT 4$/);
});

test("admin source verification requires independent evidence and atomically revokes dependent records", async () => {
  const updates=[],batches=[];
  let sourceUrl="https://example.gov.mx/visas";
  const DB={
    prepare(sql){return {sql,bind(...args){return {sql,args,first:async()=>({id:"mx-sre-foreign-visas",audience:null,topic:"visa",url:sourceUrl,country_code:"MX"}),run:async()=>{updates.push({sql,args});return {meta:{changes:1}};}};}};},
    async batch(statements){batches.push(statements);return statements.map(()=>({meta:{changes:1}}));}
  };
  const { updateLegalSourceStatus } = await import("../src/legal-monitor.js");
  const missingScope=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",confirmed:true});
  assert.equal(missingScope.ok,false);
  assert.equal(missingScope.status,400);
  const unconfirmed=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",audience:"Visitors applying for a visa to Mexico",confirmed:false,verificationEvidenceUrl:"https://www.gob.mx/inm",verificationEvidenceNote:"Reviewed current visa guidance and jurisdiction for foreign visitors."});
  assert.equal(unconfirmed.ok,false);
  assert.equal(unconfirmed.status,400);
  const missingReviewer=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",audience:"Visitors applying for a visa to Mexico",confirmed:true,verificationEvidenceUrl:"https://www.gob.mx/inm",verificationEvidenceNote:"Reviewed current visa guidance and jurisdiction for foreign visitors."});
  assert.equal(missingReviewer.ok,false);
  assert.equal(missingReviewer.status,403);
  assert.equal(updates.length,0);
  const missingEvidence=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",audience:"Visitors applying for a visa to Mexico",confirmed:true});
  assert.equal(missingEvidence.ok,false);
  assert.equal(missingEvidence.status,400);
  const sameEvidence=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",audience:"Visitors applying for a visa to Mexico",confirmed:true,verificationEvidenceUrl:"https://example.gov.mx/visas",verificationEvidenceNote:"Reviewed current visa guidance and jurisdiction for foreign visitors."});
  assert.equal(sameEvidence.ok,false);
  assert.equal(sameEvidence.status,400);
  const verified=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"verified",audience:"Foreign nationals applying for a visa to Mexico; check consular jurisdiction",confirmed:true,verificationEvidenceUrl:"https://www.gob.mx/inm",verificationEvidenceNote:"Reviewed current official immigration guidance, the page's current content, and the exact audience and jurisdiction conditions."},{id:"admin-1"});
  assert.equal(verified.ok,true);
  assert.equal(verified.topic,"visa");
  assert.equal(updates.length,1);
  assert.match(updates[0].sql,/verification_evidence_url/);
  assert.equal(updates[0].args.at(-1),"mx-sre-foreign-visas");

  const revoked=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"needs_recheck"});
  assert.equal(revoked.ok,true);
  assert.equal(revoked.dependentRecordsRevoked,true);
  assert.equal(batches.length,1);
  assert.equal(batches[0].length,5);
  assert.match(batches[0][0].sql,/verification_status=\?,audience=\?/);
  assert.match(batches[0][0].sql,/verification_evidence_url=NULL/);
  assert.match(batches[0][1].sql,/UPDATE visa_rules SET status='draft'/);
  assert.match(batches[0][2].sql,/UPDATE visa_application_routes SET status='draft'/);
  assert.match(batches[0][3].sql,/UPDATE visa_application_offices SET status='draft'/);
  assert.match(batches[0][4].sql,/UPDATE legal_updates SET review_status='draft'/);
  assert.deepEqual(batches[0][1].args.slice(1),[sourceUrl,"MX"]);
  assert.deepEqual(batches[0][4].args,[sourceUrl,"MX"]);

  sourceUrl="https://example.gov.mx:443/visas#current";
  const inactive=await updateLegalSourceStatus({DB},"mx-sre-foreign-visas",{verificationStatus:"inactive"});
  assert.equal(inactive.ok,true);
  assert.equal(batches.length,2);
  assert.equal(batches[1][0].args[0],0);
});

test("public legal updates require an explicit reviewer and review timestamp", async () => {
  let sql = "";
  const DB = { prepare(statement) { sql = statement; return { all: async () => ({ results: [] }) }; } };
  const result = await publicLegalUpdates({ DB });
  assert.deepEqual(result, { ok: true, updates: [] });
  assert.match(sql, /review_status='published'/);
  assert.match(sql, /reviewed_by IS NOT NULL/);
  assert.match(sql, /trim\(reviewed_by\)!=''/);
  assert.match(sql, /reviewed_at IS NOT NULL/);
});


test("atomic legal-source invalidation fails closed when the D1 batch rejects", async () => {
  let batchCalls = 0;
  const DB = {
    prepare(sql) { return { bind(...args) { return { sql, args }; } }; },
    async batch(statements) {
      batchCalls++;
      assert.equal(statements.length, 5);
      throw new Error("D1 transaction failed");
    }
  };
  await assert.rejects(
    () => invalidateChangedLegalSource({ DB }, { id:"mx-source", url:"https://www.gob.mx/inm", country_code:"MX" }, "2026-12-26T06:00:00.000Z"),
    /D1 transaction failed/
  );
  assert.equal(batchCalls, 1);
});


test("legal-change publication fails closed unless the source has current human verification evidence", async () => {
  const writes=[];
  const change={id:"change-1",source_id:"mx-source",detected_at:"2026-12-26T00:00:00.000Z",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",url:"https://www.gob.mx/inm/visas",verification_status:"needs_recheck",verification_evidence_url:null,verification_evidence_note:null,verification_checked_at:null,verification_checked_by:null};
  const DB={prepare(sql){return {bind(){return {first:async()=>change,run:async()=>{writes.push(sql);},all:async()=>({results:[]})};}};}};
  const result=await reviewLegalChange({DB},{id:"admin-1"},{changeId:"change-1",decision:"publish",title:{en:"Visa update",es:"Actualización de visa",vi:"Cập nhật visa"},summary:{en:"Reviewed update",es:"Actualización revisada",vi:"Cập nhật đã rà soát"}});
  assert.equal(result.ok,false);
  assert.equal(result.status,409);
  assert.equal(writes.length,0);
});

test("legal-change publication atomically writes the reviewed update and review state in all three languages", async () => {
  const batches=[];
  const change={id:"change-1",source_id:"mx-source",detected_at:"2026-12-26T00:00:00.000Z",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",url:"https://www.gob.mx/inm/visas",verification_status:"verified",verification_evidence_url:"https://www.gob.mx/inm",verification_evidence_note:"Reviewed the official immigration source and its current jurisdiction-specific guidance.",verification_checked_at:"2026-12-26T00:00:00.000Z",verification_checked_by:"admin-2"};
  const DB={
    prepare(sql){return {sql,bind(...args){return {sql,args,first:async()=>change,all:async()=>({results:[]})};}};},
    async batch(statements){batches.push(statements);return statements.map(()=>({meta:{changes:1}}));}
  };
  const result=await reviewLegalChange({DB},{id:"admin-1"},{changeId:"change-1",decision:"publish",title:{en:"Visa update",es:"Actualización de visa",vi:"Cập nhật visa"},summary:{en:"Reviewed update",es:"Actualización revisada",vi:"Cập nhật đã rà soát"}});
  assert.equal(result.ok,true);
  assert.equal(batches.length,1);
  assert.equal(batches[0].length,2);
  assert.match(batches[0][0].sql,/INSERT INTO legal_updates/);
  assert.match(batches[0][0].sql,/c.review_status='needs_review'/);
  assert.match(batches[0][0].sql,/s.active=1 AND s.verification_status='verified'/);
  assert.match(batches[0][1].sql,/UPDATE legal_source_changes SET review_status='published'/);
  assert.match(batches[0][1].sql,/EXISTS \(SELECT 1 FROM legal_sources/);
});

test("legal update publication returns conflict when evidence expires or another reviewer wins the race", async () => {
  const change={id:"change-1",source_id:"mx-source",detected_at:"2026-12-26T00:00:00.000Z",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",url:"https://www.gob.mx/inm/visas",verification_status:"verified",verification_evidence_url:"https://www.gob.mx/inm",verification_evidence_note:"Reviewed the official immigration source and its current jurisdiction-specific guidance.",verification_checked_at:"2026-12-26T00:00:00.000Z",verification_checked_by:"admin-2"};
  let batchCalls=0;
  const DB={
    prepare(sql){return {sql,bind(){return {sql,first:async()=>change};}};},
    async batch(statements){batchCalls++;assert.equal(statements.length,2);return [{meta:{changes:0}},{meta:{changes:0}}];}
  };
  const result=await reviewLegalChange({DB},{id:"admin-1"},{changeId:"change-1",decision:"publish",title:{en:"Visa update",es:"Actualización de visa",vi:"Cập nhật visa"},summary:{en:"Reviewed update",es:"Actualización revisada",vi:"Cập nhật đã rà soát"}});
  assert.equal(result.ok,false);
  assert.equal(result.status,409);
  assert.equal(batchCalls,1);
});

test("legal update publication fails closed when the atomic D1 batch fails", async () => {
  const change={id:"change-1",source_id:"mx-source",detected_at:"2026-12-26T00:00:00.000Z",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",url:"https://www.gob.mx/inm/visas",verification_status:"verified",verification_evidence_url:"https://www.gob.mx/inm",verification_evidence_note:"Reviewed the official immigration source and its current jurisdiction-specific guidance.",verification_checked_at:"2026-12-26T00:00:00.000Z",verification_checked_by:"admin-2"};
  let batches=0;
  const DB={
    prepare(sql){return {sql,bind(){return {sql,first:async()=>change};}};},
    async batch(){batches++;throw new Error("D1 transaction failed");}
  };
  await assert.rejects(()=>reviewLegalChange({DB},{id:"admin-1"},{changeId:"change-1",decision:"publish",title:{en:"Visa update",es:"Actualización de visa",vi:"Cập nhật visa"},summary:{en:"Reviewed update",es:"Actualización revisada",vi:"Cập nhật đã rà soát"}}),/D1 transaction failed/);
  assert.equal(batches,1);
});

test("legal monitor returns actionable per-source HTTP failure details without failing the whole sweep", async () => {
  const originalFetch=globalThis.fetch;
  const dueSources=[403,503].map((status,index)=>({id:"blocked-"+status,url:"https://example.gov.mx/source-"+status,last_content_hash:null,etag:null,last_modified:null,country_code:"MX",jurisdiction:"MX",topic:"visa",agency:"INM",title:"Source "+status}));
  const DB={prepare(sql){return {bind(){return this;},async all(){return {results:sql.includes("FROM legal_sources WHERE active=1")?dueSources:[]};},async first(){return null;},async run(){return {meta:{changes:1}};}};}};
  globalThis.fetch=async url=>new Response("blocked",{status:Number(String(url).split("-").pop())});
  try{
    const result=await runLegalMonitor({DB},{skipAi:true});
    assert.equal(result.checked,2);
    assert.equal(result.errors,2);
    assert.deepEqual(result.failures.map(item=>item.error).sort(),["HTTP_403","HTTP_503"]);
    assert.deepEqual(result.failures.map(item=>item.id).sort(),["blocked-403","blocked-503"]);
  }finally{globalThis.fetch=originalFetch;}
});


test("public legal-source registry avoids per-source change-table scans",async()=>{
  let queried="";
  const rows=[{id:"mx-inm",country_code:"MX",monitor_status:"pending"}];
  const DB={prepare(sql){queried=sql;return {all:async()=>({results:rows})};}};
  const result=await publicLegalSources({DB});
  assert.equal(result.ok,true);
  assert.deepEqual(result.sources,rows);
  assert.match(queried,/EXISTS\s*\(SELECT 1 FROM legal_source_changes c WHERE c.source_id=legal_sources.id AND c.review_status='needs_review'\)/);
  assert.match(queried,/LIMIT 500$/);
});
