import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "admin-security-regression-test-secret-32chars";

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function signature(value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(signed))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}

function makeEnv(role="admin") {
  const user = {id:"admin-user",email:"admin@example.test",role,status:"active"};
  const target = {id:"target-user",email:"target@example.test",role:"user",status:"active"};
  const sessions = new Map();
  const writes = [];
  const env = {
    SITE_ORIGIN:"https://flysmartglobal.pages.dev",
    SESSION_SECRET:SECRET,
    DB:{
      prepare(sql) {
        const statement = {sql,params:[],bind(...params){this.params=params;return this;},
          async first() {
            if (sql.includes("FROM sessions s JOIN users u")) {
              const [sid,tokenHash] = this.params;
              const session=sessions.get(sid);
              if(!session||session.token_hash!==tokenHash)return null;
              return {...user,session_id:sid};
            }
            if (sql.includes("SELECT id,role FROM users WHERE id=?")) {
              return this.params[0]===target.id?{id:target.id,role:target.role}:null;
            }
            return null;
          },
          async all() { return {results:[]}; },
          async run() {
            writes.push({sql,params:this.params});
            if(sql.includes("UPDATE users SET role="))target.role=this.params[0];
            if(sql.includes("UPDATE users SET status="))target.status=this.params[0];
            if(sql.includes("DELETE FROM sessions WHERE user_id=?")) {
              for(const [id,session] of sessions)if(session.user_id===this.params[0])sessions.delete(id);
            }
            return {success:true,meta:{changes:1}};
          }
        };
        return statement;
      }
    }
  };
  return {env,user,target,sessions,writes};
}

async function signedCookie(env, sessions, userId="admin-user") {
  const sid="session-"+userId;
  const token=sid+"."+await signature(sid);
  sessions.set(sid,{user_id:userId,token_hash:await digest(token)});
  return "__Host-fsg_session="+encodeURIComponent(token);
}
function request(path,method,body,cookie) {
  return new Request("https://flysmartglobal.pages.dev"+path,{
    method,headers:{Origin:"https://flysmartglobal.pages.dev",Cookie:cookie,"Content-Type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body)
  });
}

test("ordinary administrators cannot mutate global settings, user roles or account status",async()=>{
  const {env,sessions,writes}=makeEnv("admin");
  const cookie=await signedCookie(env,sessions);
  for(const [path,body] of [
    ["/api/admin/settings",{key:"theme",value:"dark"}],
    ["/api/admin/users/role",{userId:"target-user",role:"admin"}],
    ["/api/admin/users/status",{userId:"target-user",status:"suspended"}]
  ]) {
    const response=await worker.fetch(request(path,"PUT"===path.split("/").pop()?"PUT":"POST",body,cookie),env);
    assert.equal(response.status,403,path+" must be protected by server-side Super Admin authorization");
  }
  assert.equal(writes.length,0,"unauthorized requests must not write settings, roles, status or audit records");
});

test("Super Admin setting changes are persisted and audited",async()=>{
  const {env,sessions,writes}=makeEnv("super_admin");
  const cookie=await signedCookie(env,sessions);
  const response=await worker.fetch(request("/api/admin/settings","PUT",{key:"theme",value:"dark"},cookie),env);
  assert.equal(response.status,200);
  assert.ok(writes.some(item=>item.sql.includes("INSERT INTO admin_system_settings")));
  assert.ok(writes.some(item=>item.sql.includes("INSERT INTO audit_logs")&&item.params[2]==="admin.setting.updated"));
});

test("Super Admin cannot change another Super Admin account",async()=>{
  const {env,sessions,target,writes}=makeEnv("super_admin");
  target.role="super_admin";
  const cookie=await signedCookie(env,sessions);
  const response=await worker.fetch(request("/api/admin/users/role","POST",{userId:"target-user",role:"admin"},cookie),env);
  assert.equal(response.status,400);
  assert.equal(target.role,"super_admin");
  assert.equal(writes.length,0);
});
