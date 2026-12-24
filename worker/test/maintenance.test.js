import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("scheduled maintenance prunes expired sessions, account tokens and old rate-limit records",async()=>{
  const statements=[];
  const db={
    prepare(sql){
      statements.push(sql);
      return {
        bind(){return this;},
        async all(){return {results:[]};},
        async run(){return {success:true};}
      };
    },
    async batch(items){return items.map(()=>({success:true}));}
  };
  const env={DB:db};
  const pending=[];
  worker.scheduled({},env,{waitUntil(promise){pending.push(promise);}});
  await Promise.all(pending);
  assert.ok(statements.some(sql=>sql.includes("SELECT id,url,last_content_hash")));
  assert.ok(statements.some(sql=>sql.includes("DELETE FROM sessions WHERE expires_at")));
  assert.ok(statements.some(sql=>sql.includes("DELETE FROM account_action_tokens")));
  assert.ok(statements.some(sql=>sql.includes("DELETE FROM auth_attempts")));
});
