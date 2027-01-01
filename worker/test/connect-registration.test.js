import test from "node:test";
import assert from "node:assert/strict";
import {handleConnectRegistration} from "../src/connect-registration.js";

const SECRET="connect-registration-test-secret-with-more-than-32-characters";
function makeEnv(){
  const challenges=new Map(),drafts=new Map(),users=new Map(),profiles=new Map(),methods=[],identifiers=[],sessions=new Map(),attempts=[];
  function statement(sql,params=[]){
    return {
      sql,params,
      bind(...values){this.params=values;return this;},
      async first(){
        const p=this.params;
        if(sql.includes("COUNT(*) AS n FROM auth_attempts"))return {n:attempts.filter(x=>x.key===p[0]).length};
        if(sql.includes("SELECT user_id FROM user_profiles"))return [...profiles.values()].find(x=>x.username.toLowerCase()===String(p[0]).toLowerCase())||null;
        if(sql.includes("FROM registration_drafts d JOIN verification_challenges")){const d=drafts.get(p[0]),c=challenges.get(p[0]);return d&&c?{...d,...c,challenge_expires_at:c.expires_at}:null;}
        if(sql.includes("SELECT id FROM users WHERE email"))return [...users.values()].find(x=>x.email.toLowerCase()===String(p[0]).toLowerCase())||null;
        return null;
      },
      async run(){
        const p=this.params;
        if(sql.includes("INSERT INTO auth_attempts")&&sql.includes("UNION ALL")){
          const ipKey=p[1],emailKey=p[3],count=key=>attempts.filter(x=>x.key===key).length;
          if(count(ipKey)<5&&count(emailKey)<5){attempts.push({id:p[0],key:ipKey},{id:p[4],key:emailKey});return {success:true,meta:{changes:2}};}
          return {success:true,meta:{changes:0}};
        }else if(sql.includes("INSERT INTO auth_attempts"))attempts.push({id:p[0],key:p[1]});
        else if(sql.includes("INSERT INTO verification_challenges"))challenges.set(p[0],{id:p[0],purpose:"registration",channel:"email",destination_hash:p[1],challenge_hash:p[2],expires_at:p[3],max_attempts:p[4],failed_attempts:0,consumed_at:null});
        else if(sql.includes("INSERT INTO registration_drafts"))drafts.set(p[0],{id:p[0],email:p[1],username:p[2],display_name:p[3],password_hash:p[4],password_salt:p[5],password_iterations:p[6],expires_at:p[7]});
        else if(sql.includes("DELETE FROM verification_challenges")){challenges.delete(p[0]);drafts.delete(p[0]);}
        else if(sql.includes("DELETE FROM registration_drafts"))drafts.delete(p[0]);
        else if(sql.includes("UPDATE verification_challenges SET failed_attempts")){const c=challenges.get(p[0]);if(c&&!c.consumed_at&&c.failed_attempts<c.max_attempts){c.failed_attempts++;return {success:true,meta:{changes:1}};}return {success:true,meta:{changes:0}};}
        else if(sql.includes("UPDATE verification_challenges SET consumed_at")){const c=challenges.get(p[1]);if(c)c.consumed_at=p[0];}
        else if(sql.includes("INSERT INTO users")){users.set(p[0],{id:p[0],email:p[1],password_hash:p[2],password_salt:p[3],password_iterations:p[4],role:"user",status:"active"});}
        else if(sql.includes("INSERT INTO user_profiles"))profiles.set(p[0],{user_id:p[0],username:p[1],display_name:p[2]});
        else if(sql.includes("INSERT INTO authentication_methods"))methods.push({sql,params:p});
        else if(sql.includes("INSERT INTO connect_identifiers"))identifiers.push({id:p[0],user_id:p[1],identifier_type:sql.includes("'public_connect_id'")?"public_connect_id":"chat_id",identifier_value:p[2]});
        else if(sql.includes("INSERT INTO sessions"))sessions.set(p[0],{id:p[0],user_id:p[1],token_hash:p[2],expires_at:p[3]});
        return {success:true,meta:{changes:1}};
      }
    };
  }
  const env={SESSION_SECRET:SECRET,RESEND_API_KEY:"test-resend-key",RESEND_FROM:"FLYSMART CONNECT <alerts@flysmartglobalworld.com>",DB:{
    prepare(sql){return statement(sql);},
    async batch(items){for(const item of items)await item.run();return [];}
  }};
  return {env,challenges,drafts,users,profiles,methods,identifiers,sessions,attempts};
}
function req(path,payload){
  return new Request("https://flysmartglobal.pages.dev"+path,{method:"POST",headers:{"content-type":"application/json","CF-Connecting-IP":"203.0.113.7"},body:JSON.stringify(payload)});
}
function setupMail(){
  const original=globalThis.fetch;
  let code="",sent=0;
  globalThis.fetch=async(url,options)=>{
    assert.equal(String(url),"https://api.resend.com/emails");
    assert.match(options.headers.Authorization,/Bearer test-resend-key/);
    const payload=JSON.parse(options.body);
    code=payload.text.match(/code is (\d{6})/)[1];sent++;
    return new Response(JSON.stringify({id:"email_test"}),{status:200,headers:{"content-type":"application/json"}});
  };
  return {restore(){globalThis.fetch=original;},get code(){return code;},get sent(){return sent;}};
}
async function call(env,path,payload){return handleConnectRegistration(req(path,payload),env,{"access-control-allow-origin":"https://flysmartglobal.pages.dev"},path,"POST");}

test("Connect registration start sends a short-lived email OTP and stores no plaintext password or OTP",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const response=await call(state.env,"/api/connect/registration/start",{email:"Traveler@example.com",username:"traveler_01",displayName:"Traveler",password:"strong-password-123"});
    const data=await response.json();
    assert.equal(response.status,202);assert.equal(data.ok,true);assert.equal(mail.sent,1);
    assert.equal(state.drafts.size,1);assert.equal(state.challenges.size,1);
    const draft=[...state.drafts.values()][0],challenge=[...state.challenges.values()][0];
    assert.equal(draft.email,"traveler@example.com");
    assert.notEqual(draft.password_hash,"strong-password-123");
    assert.notEqual(challenge.challenge_hash,mail.code);
    assert.equal(challenge.max_attempts,5);
    assert.ok(Date.parse(challenge.expires_at)>Date.now());
  }finally{mail.restore();}
});

test("Connect registration rejects malformed input before sending email",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const response=await call(state.env,"/api/connect/registration/start",{email:"bad",username:"x",displayName:"",password:"short"});
    assert.equal(response.status,400);assert.equal(mail.sent,0);assert.equal(state.drafts.size,0);
  }finally{mail.restore();}
});

test("Connect registration verifies OTP once and creates separate public identifiers and secure session",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const start=await call(state.env,"/api/connect/registration/start",{email:"traveler@example.com",username:"traveler_01",displayName:"Traveler",password:"strong-password-123"});
    const startData=await start.json();
    const response=await call(state.env,"/api/connect/registration/verify",{challengeId:startData.challengeId,code:mail.code});
    const data=await response.json();
    assert.equal(response.status,201);assert.equal(data.ok,true);
    assert.equal(state.users.size,1);assert.equal(state.profiles.size,1);assert.equal(state.identifiers.length,2);
    assert.notEqual(data.user.id,data.user.publicConnectId);assert.notEqual(data.user.publicConnectId,data.user.chatId);
    assert.match(data.user.publicConnectId,/^FC-/);assert.match(data.user.chatId,/^CH-/);
    assert.equal(state.sessions.size,1);
    assert.match(response.headers.get("Set-Cookie"),/__Host-fsg_session=.*HttpOnly.*Secure/);
    assert.equal(state.challenges.get(startData.challengeId).consumed_at!==null,true);
    const repeated=await call(state.env,"/api/connect/registration/verify",{challengeId:startData.challengeId,code:mail.code});
    assert.equal(repeated.status,410);
  }finally{mail.restore();}
});

test("Connect registration increments failed attempts and rejects incorrect OTP",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const start=await call(state.env,"/api/connect/registration/start",{email:"traveler@example.com",username:"traveler_01",displayName:"Traveler",password:"strong-password-123"});
    const data=await start.json();
    const wrong=await call(state.env,"/api/connect/registration/verify",{challengeId:data.challengeId,code:"000000"});
    assert.equal(wrong.status,401);
    assert.equal(state.challenges.get(data.challengeId).failed_attempts,1);
    assert.equal(state.users.size,0);
  }finally{mail.restore();}
});


test("Connect registration atomically caps concurrent OTP verification attempts",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const start=await call(state.env,"/api/connect/registration/start",{email:"parallel-otp@example.com",username:"parallel_otp",displayName:"Parallel",password:"strong-password-123"});
    const data=await start.json();
    const responses=await Promise.all(Array.from({length:8},()=>call(state.env,"/api/connect/registration/verify",{challengeId:data.challengeId,code:"000000"})));
    assert.equal(responses.filter(r=>r.status===401).length,5);
    assert.equal(responses.filter(r=>r.status===429).length,3);
    assert.equal(state.challenges.get(data.challengeId).failed_attempts,5);
    assert.equal(state.users.size,0);
  }finally{mail.restore();}
});

test("Connect registration expires an OTP and removes its pending draft",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const start=await call(state.env,"/api/connect/registration/start",{email:"expired@example.com",username:"expired_user",displayName:"Expired",password:"strong-password-123"});
    const data=await start.json();
    const challenge=state.challenges.get(data.challengeId),draft=state.drafts.get(data.challengeId);
    challenge.expires_at=new Date(Date.now()-1000).toISOString();draft.expires_at=challenge.expires_at;
    const response=await call(state.env,"/api/connect/registration/verify",{challengeId:data.challengeId,code:mail.code});
    assert.equal(response.status,410);assert.equal(state.challenges.has(data.challengeId),false);assert.equal(state.drafts.has(data.challengeId),false);
  }finally{mail.restore();}
});

test("Connect registration locks a challenge after five incorrect codes",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const start=await call(state.env,"/api/connect/registration/start",{email:"locked@example.com",username:"locked_user",displayName:"Locked",password:"strong-password-123"});
    const data=await start.json();
    for(let i=0;i<5;i++){
      const response=await call(state.env,"/api/connect/registration/verify",{challengeId:data.challengeId,code:"000000"});
      assert.equal(response.status,401);
    }
    const locked=await call(state.env,"/api/connect/registration/verify",{challengeId:data.challengeId,code:mail.code});
    assert.equal(locked.status,429);assert.equal(state.users.size,0);
  }finally{mail.restore();}
});

test("Connect registration rate-limits repeated email verification requests",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    for(let i=0;i<5;i++){
      const response=await call(state.env,"/api/connect/registration/start",{email:"rate@example.com",username:"rate_user",displayName:"Rate",password:"strong-password-123"});
      assert.equal(response.status,202);
    }
    const limited=await call(state.env,"/api/connect/registration/start",{email:"rate@example.com",username:"rate_user",displayName:"Rate",password:"strong-password-123"});
    assert.equal(limited.status,429);assert.equal(mail.sent,5);
  }finally{mail.restore();}
});


test("Connect registration atomically enforces per-IP and per-email limits under concurrent requests",async()=>{
  const state=makeEnv(),mail=setupMail();
  try{
    const requests=Array.from({length:6},(_,i)=>call(state.env,"/api/connect/registration/start",{
      email:"concurrent-rate@example.com",username:"rate_user_"+i,displayName:"Rate",password:"strong-password-123"
    }));
    const responses=await Promise.all(requests);
    const statuses=responses.map(r=>r.status).sort((a,b)=>a-b);
    assert.deepEqual(statuses,[202,202,202,202,202,429]);
    assert.equal(mail.sent,5);
    assert.equal(state.attempts.length,10);
  }finally{mail.restore();}
});

test("registration refuses to proceed when email delivery is not configured",async()=>{const state=makeEnv();state.env.RESEND_API_KEY="";const response=await call(state.env,"/api/connect/registration/start",{email:"no-mail@example.com",username:"nomail_user",displayName:"No Mail",password:"strong-password-123"});assert.equal(response.status,503);assert.equal(state.drafts.size,0);assert.equal(state.challenges.size,0);});
