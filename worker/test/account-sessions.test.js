import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const secret="test-only-session-secret-with-at-least-32-bytes";
const sid="current-session";
const user={id:"user-1",email:"owner@example.test",role:"user",status:"active",session_id:sid};
const sessions=[
  {id:sid,created_at:"2026-12-20T00:00:00.000Z",last_seen_at:"2026-12-24T00:00:00.000Z",expires_at:"2027-01-07T00:00:00.000Z"},
  {id:"session-other",created_at:"2026-12-21T00:00:00.000Z",last_seen_at:"2026-12-23T00:00:00.000Z",expires_at:"2027-01-08T00:00:00.000Z"}
];
async function cookie(){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(sid));
  const token=sid+"."+Buffer.from(signature).toString("base64url");
  return "__Host-fsg_session="+encodeURIComponent(token);
}
function createDb({ownedSession=true}={}){
  const calls=[],queries=[];
  return {
    calls,queries,
    prepare(sql){
      queries.push(sql);
      const statement={params:[],bind(...params){this.params=params;return this;},
        async first(){
          if(sql.includes("JOIN users u ON u.id=s.user_id"))return user;
          if(sql.includes("SELECT id FROM sessions WHERE id=? AND user_id=?"))return ownedSession&&this.params[1]===user.id&&this.params[0]==="session-other"?{id:"session-other"}:null;
          return null;
        },
        async all(){return {results:sessions};},
        async run(){calls.push({sql,params:this.params});return {success:true,meta:{changes:1}};}
      };
      return statement;
    }
  };
}
const envFor=DB=>({DB,SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:secret});

test("account session list is scoped to the authenticated owner and marks the current session",async()=>{
  const db=createDb(),env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/account/sessions",{headers:{Cookie:await cookie(),Origin:env.SITE_ORIGIN}}),env);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.sessions.length,2);
  assert.ok(db.queries.some(sql=>sql.includes("FROM sessions WHERE user_id=?")));
  assert.equal(data.sessions.find(x=>x.id===sid).current,true);
  assert.equal(data.sessions.find(x=>x.id==="session-other").current,false);
  assert.ok(db.calls.some(x=>x.sql.includes("UPDATE sessions SET last_seen_at")));
});

test("a user can revoke only a session belonging to their own account",async()=>{
  const db=createDb(),env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/account/sessions/revoke",{method:"POST",headers:{Cookie:await cookie(),Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},body:JSON.stringify({sessionId:"session-other"})}),env);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.currentSessionRevoked,false);
  assert.ok(db.calls.some(x=>x.sql==="DELETE FROM sessions WHERE id=? AND user_id=?"&&x.params[0]==="session-other"&&x.params[1]===user.id));
});

test("a user cannot revoke a session owned by another account",async()=>{
  const db=createDb({ownedSession:false}),env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/account/sessions/revoke",{method:"POST",headers:{Cookie:await cookie(),Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},body:JSON.stringify({sessionId:"session-other"})}),env);
  assert.equal(response.status,404);
  assert.equal(db.calls.some(x=>x.sql.includes("DELETE FROM sessions WHERE id=? AND user_id=?")),false);
});

test("revoke-all deletes only sessions for the authenticated user and clears the cookie",async()=>{
  const db=createDb(),env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/account/sessions/revoke-all",{method:"POST",headers:{Cookie:await cookie(),Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},body:"{}"}),env);
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.revokedAll,true);
  assert.match(response.headers.get("Set-Cookie"),/Max-Age=0/);
  assert.ok(db.calls.some(x=>x.sql==="DELETE FROM sessions WHERE user_id=?"&&x.params[0]===user.id));
});

test("updating a trip rejects a return date before departure without writing to the database",async()=>{
  const db=createDb(),env=envFor(db);
  const response=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/trips/trip-1",{
    method:"PUT",
    headers:{Cookie:await cookie(),Origin:env.SITE_ORIGIN,"Content-Type":"application/json"},
    body:JSON.stringify({origin:"Mexico City",destination:"Paris",start:"2026-12-25",end:"2026-12-24",notes:""})
  }),env);
  assert.equal(response.status,400);
  assert.match((await response.json()).error,/Return date cannot be before departure/i);
  assert.equal(db.calls.some(x=>x.sql.includes("UPDATE trips SET")),false);
});
