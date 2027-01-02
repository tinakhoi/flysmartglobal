const OTP_TTL_SECONDS = 10 * 60;
const OTP_MAX_ATTEMPTS = 5;
const PASSWORD_ITERATIONS = 100000;
const SESSION_SECONDS = 60 * 60 * 24 * 14;
const COOKIE = "__Host-fsg_session";
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const fail = (message,status=400) => json({ok:false,error:message},status);
const randomId = () => crypto.randomUUID();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
async function sha(value){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function derive(password,salt){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:unb64(salt),iterations:PASSWORD_ITERATIONS,hash:"SHA-256"},key,256));
}
function safeEqual(left,right){
  if(typeof left!=="string"||typeof right!=="string"||left.length!==right.length)return false;
  let diff=0;
  for(let i=0;i<left.length;i++)diff|=left.charCodeAt(i)^right.charCodeAt(i);
  return diff===0;
}
async function sign(payload,secret){
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return b64(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload)));
}
function setCookie(token,maxAge){return COOKIE+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;}
function validEmail(value){return typeof value==="string"&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
function validUsername(value){return typeof value==="string"&&/^[a-zA-Z0-9._]{3,24}$/.test(value);}
function randomPublicCode(prefix){
  const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes=crypto.getRandomValues(new Uint8Array(12));
  let value="";
  for(const byte of bytes)value+=alphabet[byte%alphabet.length];
  return prefix+"-"+value;
}
async function sendVerificationEmail(env,email,code){
  if(!env.RESEND_API_KEY||!env.RESEND_FROM)return false;
  const response=await fetch("https://api.resend.com/emails",{
    method:"POST",
    headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({
      from:env.RESEND_FROM,
      to:[email],
      subject:"Your FLYSMART CONNECT verification code",
      text:"Your FLYSMART CONNECT verification code is "+code+". It expires in 10 minutes. If you did not request this, you can ignore this email.",
      html:"<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:auto\"><h2>Verify your FLYSMART CONNECT account</h2><p>Your verification code is:</p><p style=\"font-size:30px;font-weight:700;letter-spacing:8px\">"+code+"</p><p>This code expires in 10 minutes. FLYSMART will never ask you to share this code.</p><p>If you did not request this, ignore this email.</p></div>"
    })
  });
  return response.ok;
}
async function rateLimited(env,request,emailHash){
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const ipKey=await sha("connect-registration-ip|"+ip);
  const emailKey=await sha("connect-registration-email|"+emailHash);
  // Check both counters and insert both claims in one SQLite statement. Separate
  // SELECT/INSERT calls let concurrent requests race past the five-per-15m caps.
  const result=await env.DB.prepare(
    "INSERT INTO auth_attempts(id,attempt_key) "+
    "SELECT ?,? WHERE (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes'))<5 "+
    "AND (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes'))<5 "+
    "UNION ALL "+
    "SELECT ?,? WHERE (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes'))<5 "+
    "AND (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-15 minutes'))<5"
  ).bind(randomId(),ipKey,ipKey,emailKey,randomId(),emailKey,ipKey,emailKey).run();
  return Number(result?.meta?.changes||0)!==2;
}
async function startRegistration(request,env){
  const b=await request.json().catch(()=>null);
  const email=typeof b?.email==="string"?b.email.trim().toLowerCase():"";
  const username=typeof b?.username==="string"?b.username.trim().toLowerCase():"";
  const displayName=typeof b?.displayName==="string"?b.displayName.trim():"";
  const password=b?.password;
  if(!validEmail(email)||!validUsername(username)||typeof displayName!=="string"||displayName.length<1||displayName.length>60||typeof password!=="string"||password.length<12||password.length>128){
    return fail("Enter a valid email, username (3–24 letters/numbers/._), display name (1–60 characters), and password (12–128 characters).",400);
  }
  if(!env.RESEND_API_KEY||!env.RESEND_FROM)return fail("Email verification is not configured. Registration is temporarily unavailable.",503);
  await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
  await env.DB.prepare("DELETE FROM verification_challenges WHERE expires_at<=? OR (consumed_at IS NOT NULL AND consumed_at<datetime('now','-1 day'))").bind(new Date().toISOString()).run();
  const emailHash=await sha(email);
  if(await rateLimited(env,request,emailHash))return fail("Too many verification requests. Try again later.",429);
  const existingUsername=await env.DB.prepare("SELECT user_id FROM user_profiles WHERE username=? COLLATE NOCASE").bind(username).first();
  if(existingUsername)return fail("That username is unavailable. Choose another.",409);
  const challengeId=randomId();
  // Avoid modulo bias when generating a six-digit verification code.
  const otpSpace=0x100000000, otpLimit=Math.floor(otpSpace/1000000)*1000000;
  let otpRandom;
  do{otpRandom=crypto.getRandomValues(new Uint32Array(1))[0];}while(otpRandom>=otpLimit);
  const code=String(otpRandom%1000000).padStart(6,"0");
  const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash=await derive(password,salt);
  const expiresAt=new Date(Date.now()+OTP_TTL_SECONDS*1000).toISOString();
  await env.DB.prepare("INSERT INTO verification_challenges(id,purpose,channel,destination_hash,challenge_hash,expires_at,max_attempts) VALUES(?,'registration','email',?,?,?,?)")
    .bind(challengeId,emailHash,await sign(challengeId+"|"+code,env.SESSION_SECRET),expiresAt,OTP_MAX_ATTEMPTS).run();
  try{
    await env.DB.prepare("INSERT INTO registration_drafts(id,email,username,display_name,password_hash,password_salt,password_iterations,expires_at) VALUES(?,?,?,?,?,?,?,?)")
      .bind(challengeId,email,username,displayName,passwordHash,salt,PASSWORD_ITERATIONS,expiresAt).run();
  }catch{
    await env.DB.prepare("DELETE FROM verification_challenges WHERE id=?").bind(challengeId).run();
    return fail("Unable to start registration. Please try again.",503);
  }
  let sent=false;
  try{sent=await sendVerificationEmail(env,email,code);}catch{sent=false;}
  if(!sent){
    await env.DB.prepare("DELETE FROM verification_challenges WHERE id=?").bind(challengeId).run();
    return fail("We could not deliver the verification email. Check the address or try again later.",502);
  }
  return json({ok:true,challengeId,expiresInSeconds:OTP_TTL_SECONDS,message:"A verification code has been sent to your email."},202);
}
async function verifyRegistration(request,env,headers){
  const b=await request.json().catch(()=>null);
  const challengeId=typeof b?.challengeId==="string"?b.challengeId:"";
  const code=typeof b?.code==="string"?b.code.trim():"";
  if(!/^[0-9a-f-]{36}$/i.test(challengeId)||!/^[0-9]{6}$/.test(code))return fail("Enter the verification code.",400);
  const draft=await env.DB.prepare("SELECT d.id,d.email,d.username,d.display_name,d.password_hash,d.password_salt,d.password_iterations,d.expires_at,c.challenge_hash,c.failed_attempts,c.max_attempts,c.consumed_at,c.expires_at AS challenge_expires_at FROM registration_drafts d JOIN verification_challenges c ON c.id=d.id WHERE d.id=? AND c.purpose='registration' AND c.channel='email'").bind(challengeId).first();
  if(!draft||draft.consumed_at)return fail("This verification request is invalid or has already been used.",410);
  const expiry=Math.min(Date.parse(draft.expires_at),Date.parse(draft.challenge_expires_at));
  if(!Number.isFinite(expiry)||expiry<=Date.now()){
    await env.DB.prepare("DELETE FROM verification_challenges WHERE id=?").bind(challengeId).run();
    return fail("The verification code has expired. Start registration again.",410);
  }
  // Reserve one verification attempt atomically before checking the code.
  // This prevents concurrent requests from racing past the per-challenge limit.
  const attempt=await env.DB.prepare("UPDATE verification_challenges SET failed_attempts=failed_attempts+1 WHERE id=? AND consumed_at IS NULL AND failed_attempts<max_attempts").bind(challengeId).run();
  if(Number(attempt?.meta?.changes||0)!==1)return fail("Too many verification attempts. Start registration again.",429);
  if(!safeEqual(await sign(challengeId+"|"+code,env.SESSION_SECRET),draft.challenge_hash)){
    return fail("The verification code is incorrect.",401);
  }
  const duplicate=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(draft.email).first();
  if(duplicate){
    await env.DB.prepare("DELETE FROM verification_challenges WHERE id=?").bind(challengeId).run();
    return fail("An account with this email already exists. Please sign in.",409);
  }
  const userId=randomId();
  const publicConnectId=randomPublicCode("FC");
  const chatId=randomPublicCode("CH");
  const emailMethodId=randomId();
  const passwordMethodId=randomId();
  const sessionId=randomId();
  const token=sessionId+"."+await sign(sessionId,env.SESSION_SECRET);
  const expiresAt=new Date(Date.now()+SESSION_SECONDS*1000).toISOString();
  try{
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users(id,email,password_hash,password_salt,password_iterations) VALUES(?,?,?,?,?)").bind(userId,draft.email,draft.password_hash,draft.password_salt,draft.password_iterations),
      env.DB.prepare("INSERT INTO user_profiles(user_id,username,display_name) VALUES(?,?,?)").bind(userId,draft.username,draft.display_name),
      env.DB.prepare("INSERT INTO authentication_methods(id,user_id,method_type,identifier_normalized,verified_at) VALUES(?,?,'email',?,?)").bind(emailMethodId,userId,draft.email,new Date().toISOString()),
      env.DB.prepare("INSERT INTO authentication_methods(id,user_id,method_type,credential_hash,credential_algorithm,credential_parameters_json) VALUES(?,?,'password',?,'PBKDF2-HMAC-SHA256',?)").bind(passwordMethodId,userId,draft.password_hash,JSON.stringify({iterations:draft.password_iterations,salt:draft.password_salt})),
      env.DB.prepare("INSERT INTO connect_identifiers(id,user_id,identifier_type,identifier_value) VALUES(?,?,'public_connect_id',?)").bind(randomId(),userId,publicConnectId),
      env.DB.prepare("INSERT INTO connect_identifiers(id,user_id,identifier_type,identifier_value) VALUES(?,?,'chat_id',?)").bind(randomId(),userId,chatId),
      env.DB.prepare("UPDATE verification_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL").bind(new Date().toISOString(),challengeId),
      env.DB.prepare("DELETE FROM registration_drafts WHERE id=?").bind(challengeId),
      env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(sessionId,userId,await sha(token),expiresAt)
    ]);
  }catch{
    return fail("Unable to complete account creation. Please try again.",409);
  }
  return json({ok:true,user:{id:userId,email:draft.email,username:draft.username,displayName:draft.display_name,publicConnectId,chatId},message:"Your email is verified and your account is ready."},201,{...headers,"Set-Cookie":setCookie(token,SESSION_SECONDS)});
}
export async function handleConnectRegistration(request,env,headers,path,method){
  if(path==="/api/connect/registration/start"&&method==="POST")return startRegistration(request,env);
  if(path==="/api/connect/registration/verify"&&method==="POST")return verifyRegistration(request,env,headers);
  return null;
}
