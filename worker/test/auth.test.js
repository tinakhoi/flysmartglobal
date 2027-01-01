import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET="a2-account-auth-test-secret-with-more-than-32-characters";
function makeEnv(){
  const users=new Map(),sessions=new Map(),attempts=[];
  const env={SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:SECRET,DB:{
    prepare(sql){
      const statement={sql,params:[],bind(...params){this.params=params;return this;},
        async first(){
          if(sql.includes("COUNT(*) AS n FROM auth_attempts"))return {n:attempts.filter(x=>x.key===this.params[0]).length};
          if(sql.includes("FROM users WHERE email=?"))return users.get(this.params[0])||null;
          if(sql.includes("FROM sessions s JOIN users u")){
            const [sid,tokenHash,expires]=this.params,session=sessions.get(sid);
            if(!session||session.token_hash!==tokenHash||!(session.expires_at>expires))return null;
            const user=[...users.values()].find(x=>x.id===session.user_id);
            return user?{...user,session_id:sid}:null;
          }
          return null;
        },
        async run(){
          if(sql.includes("INSERT INTO sessions")){
            const [id,user_id,token_hash,expires_at]=this.params;sessions.set(id,{id,user_id,token_hash,expires_at});
          }else if(sql.includes("DELETE FROM sessions"))sessions.delete(this.params[0]);
          else if(sql.includes("INSERT INTO auth_attempts"))attempts.push({id:this.params[0],key:this.params[1]});
          return {success:true,meta:{changes:1}};
        }
      };return statement;
    }
  }};
  return {env,users,sessions,attempts};
}
function req(path,method="GET",body,cookie,origin="https://flysmartglobal.pages.dev"){
  const headers={Origin:origin};if(body!==undefined)headers["Content-Type"]="application/json";if(cookie)headers.Cookie=cookie;
  return new Request("https://flysmartglobal.pages.dev"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
}
async function json(response){return response.json();}
function cookieFrom(response){const value=response.headers.get("Set-Cookie");assert.ok(value,"session cookie must be set");return value.split(";")[0];}
async function seedUser(users,email="person@example.com",password="correct-horse-123"){
  const salt=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
  const hash=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((salt.length+3)%4)),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},key,256)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  users.set(email,{id:"user_test",email,password_hash:hash,password_salt:salt,password_iterations:100000,role:"user",status:"active"});
}

test("legacy registration endpoint is disabled so unverified email cannot create an account",async()=>{
  const {env,users}=makeEnv();
  const response=await worker.fetch(req("/api/auth/register","POST",{email:"person@example.com",password:"correct-horse-123"}),env);
  assert.equal(response.status,410);assert.equal((await json(response)).ok,false);assert.equal(users.size,0);
});

test("login rejects wrong password and issues a secure session for verified account credentials",async()=>{
  const {env,users,sessions}=makeEnv();await seedUser(users);
  const wrong=await worker.fetch(req("/api/auth/login","POST",{email:"person@example.com",password:"incorrect-password"}),env);
  assert.equal(wrong.status,401);assert.equal(sessions.size,0);
  const login=await worker.fetch(req("/api/auth/login","POST",{email:"PERSON@example.com",password:"correct-horse-123"}),env);
  assert.equal(login.status,200);assert.equal((await json(login)).user.email,"person@example.com");assert.equal(sessions.size,1);
  assert.match(login.headers.get("Set-Cookie"),/HttpOnly/);assert.match(login.headers.get("Set-Cookie"),/Secure/);
});

test("session introspection returns signed-in user and logout revokes the session",async()=>{
  const {env,users,sessions}=makeEnv();await seedUser(users);
  const login=await worker.fetch(req("/api/auth/login","POST",{email:"person@example.com",password:"correct-horse-123"}),env);
  const cookie=cookieFrom(login);
  const me=await worker.fetch(req("/api/auth/me","GET",undefined,cookie),env);
  assert.equal(me.status,200);assert.equal((await json(me)).user.email,"person@example.com");assert.equal(sessions.size,1);
  const logout=await worker.fetch(req("/api/auth/logout","POST",{},cookie),env);
  assert.equal(logout.status,200);assert.match(logout.headers.get("Set-Cookie"),/Max-Age=0/);assert.equal(sessions.size,0);
  const after=await worker.fetch(req("/api/auth/me","GET",undefined,cookie),env);assert.equal((await json(after)).user,null);
});

test("authentication rejects unapproved origins and unauthenticated sessions stay anonymous",async()=>{
  const {env}=makeEnv();
  const blocked=await worker.fetch(req("/api/auth/login","POST",{email:"person@example.com",password:"correct-horse-123"},undefined,"https://attacker.example"),env);
  assert.equal(blocked.status,403);
  const me=await worker.fetch(req("/api/auth/me"),env);assert.equal(me.status,200);assert.equal((await json(me)).user,null);
});
