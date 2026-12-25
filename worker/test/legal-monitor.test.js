import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLegalChange, runLegalMonitor } from "../src/legal-monitor.js";

const source = {
  country_code:"MX",
  jurisdiction:"MX-FEDERAL",
  topic:"immigration",
  agency:"Instituto Nacional de Migración",
  title:"Official immigration notice",
  url:"https://www.inm.gob.mx/"
};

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

test("scheduled source query prioritizes visa, immigration, consular, fee and processing sources",async()=>{
  const statements=[];
  const DB={prepare(sql){statements.push(sql);return {all:async()=>({results:[]}),first:async()=>null,run:async()=>({meta:{changes:0}}),bind(){return this;}};}};
  await runLegalMonitor({DB});
  const due=statements.find(sql=>sql.includes("FROM legal_sources WHERE active=1"));
  assert.ok(due);
  for(const topic of ["immigration","visa%","border%","consular%","fees%","processing_times%","travel_safety_%"]){assert.ok(due.includes(topic),`missing priority topic ${topic}`);}
  assert.match(due,/LIMIT 60$/);
});
