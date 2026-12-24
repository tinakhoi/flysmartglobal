import { sendFreeEmail } from "./email.js";
const CATEGORIES=new Set(["general","booking","crypto","complaint","partnership","press","privacy"]);
const TYPES=new Set(["application/pdf","image/jpeg","image/png","image/webp","text/plain"]);
const DETAIL_LIMITS={bookingReference:100,provider:120,serviceType:80,bookingDate:10,travelDate:10,bookingIssue:4000,complaintType:100,partnerName:150,complaintBookingReference:100,desiredResolution:500,complaintDescription:4000,companyName:180,businessWebsite:300,businessCountry:80,businessCategory:100,contactPerson:120,businessEmail:254,partnershipProposal:4000};
const j=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const bad=(error,status=400)=>j({ok:false,error},status);
const id=()=>crypto.randomUUID();
const enc=new TextEncoder();
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(value)))).map(x=>x.toString(16).padStart(2,"0")).join("");
const emailOk=s=>typeof s==="string"&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const clean=(s,n)=>String(s??"").trim().slice(0,n);
function validDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const [year,month,day]=value.split("-").map(Number);
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;
}
function containsSensitivePaymentData(value){
  const text=String(value||"");
  return /(password|passcode|\bCVV\b|security code|card number|credit card|debit card|bank account number|bank password)/i.test(text)
    || /(?:^|\D)(?:\d[ -]?){13,19}(?:$|\D)/.test(text);
}
async function send(env,to,subject,text){
  return sendFreeEmail(env,{from:env.FSG_SUPPORT_FROM_EMAIL,to,subject:clean(subject,180),text});
}
function admin(user){return !!user&&["admin","super_admin"].includes(user.role);}
async function rateLimited(env,request){
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const key=await hash("fsg-support-v1|"+ip);
  // Reuse the shared attempts table, but periodically remove expired hashes to bound storage.
  await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at<datetime('now','-1 day')").run();
  const row=await env.DB.prepare("SELECT COUNT(*) n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 hour')").bind(key).first();
  if(Number(row?.n||0)>=8)return true;
  await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(id(),key).run();
  return false;
}
async function emailRateLimited(env,email){
  const key=await hash("fsg-support-email-v1|"+email.trim().toLowerCase());
  const row=await env.DB.prepare("SELECT COUNT(*) n FROM auth_attempts WHERE attempt_key=? AND attempted_at>datetime('now','-1 hour')").bind(key).first();
  if(Number(row?.n||0)>=3)return true;
  await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(id(),key).run();
  return false;
}
function safeDetails(input){
  const out={};
  if(!input||typeof input!=="object"||Array.isArray(input))return out;
  for(const [key,limit] of Object.entries(DETAIL_LIMITS)){
    if(input[key]===undefined||input[key]===null)continue;
    const value=clean(input[key],limit);
    if(value)out[key]=value;
  }
  if(out.businessWebsite){try{const u=new URL(out.businessWebsite);if(!["http:","https:"].includes(u.protocol))delete out.businessWebsite;}catch{delete out.businessWebsite;}}
  if(out.businessEmail&&!emailOk(out.businessEmail))delete out.businessEmail;
  for(const k of ["bookingDate","travelDate"])if(out[k]&&!validDate(out[k]))delete out[k];
  return out;
}
function decodeAttachment(input){
  if(!input)return null;
  if(!input||typeof input!=="object"||!TYPES.has(input.type)||typeof input.data!=="string"||typeof input.name!=="string")throw new Error("Unsupported attachment. Use PDF, JPG, PNG, WEBP or TXT.");
  const base=input.data.replace(/^data:[^,]+;base64,/,"");
  if(!base||base.length>2_800_000||!/^[A-Za-z0-9+/]*={0,2}$/.test(base))throw new Error("Attachment exceeds the 2 MB limit or is invalid.");
  let raw;try{raw=atob(base);}catch{throw new Error("Attachment could not be read.");}
  if(raw.length>2*1024*1024)throw new Error("Attachment exceeds the 2 MB limit.");
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const starts=(a)=>a.every((v,i)=>bytes[i]===v);
  const valid=input.type==="application/pdf"?starts([37,80,68,70,45]):
    input.type==="image/jpeg"?starts([255,216,255]):
    input.type==="image/png"?starts([137,80,78,71,13,10,26,10]):
    input.type==="image/webp"?bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP":
    input.type==="text/plain"&&!bytes.includes(0);
  if(!valid)throw new Error("The attachment content does not match its file type.");
  return {name:clean(input.name,180).replace(/[\\/\r\n\u0000-\u001f]/g,"_"),type:input.type,bytes};
}
async function createTicket(request,env){
  const length=Number(request.headers.get("content-length")||0);
  if(length>4_500_000)return bad("Request is too large. Maximum attachment size is 2 MB.",413);
  if(await rateLimited(env,request))return bad("Too many requests. Please try again later.",429);
  let raw,b;try{raw=await request.text();if(enc.encode(raw).length>4_500_000)return bad("Request is too large.",413);b=JSON.parse(raw);}catch{return bad("Invalid request.");}
  if(!b||typeof b!=="object"||Array.isArray(b))return bad("Invalid request.");
  if(clean(b.website,200))return j({ok:true},202);
  const name=clean(b.fullName,120),email=clean(b.email,254),category=clean(b.category,30),subject=clean(b.subject,180),message=clean(b.message,8000),language=clean(b.language,2)||"en";
  if(!name||!emailOk(email)||!CATEGORIES.has(category)||!subject||!message||!["en","es","vi"].includes(language))return bad("Please complete all required fields with a valid email address.");
  if(b.consent!==true)return bad("Privacy consent is required.");
  if(containsSensitivePaymentData(message)||containsSensitivePaymentData(JSON.stringify(b.details||{})))return bad("Do not send passwords, card details or banking credentials. Remove sensitive information and try again.");
  if(await emailRateLimited(env,email))return bad("Too many requests for this email address. Please try again later.",429);
  const details=safeDetails(b.details);
  let file;try{file=decodeAttachment(b.attachment);}catch(e){return bad(e.message,413);}
  let seq;try{seq=await env.DB.prepare("UPDATE support_ticket_sequence SET next_value=next_value+1 WHERE id=1 RETURNING next_value").first();}catch{return bad("Ticket service is unavailable.",503);}
  if(!seq)return bad("Ticket service is unavailable.",503);
  const ticketId=id(),ticketNumber="FSM-"+new Date().getUTCFullYear()+"-"+String(seq.next_value).padStart(6,"0");
  const statements=[
    env.DB.prepare("INSERT INTO support_tickets(id,ticket_number,customer_name,customer_email,country,language,phone,category,subject,message,details_json) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(ticketId,ticketNumber,name,email,clean(b.country,80),language,clean(b.phone,40),category,subject,message,JSON.stringify(details)),
    env.DB.prepare("INSERT INTO support_ticket_messages(id,ticket_id,sender_type,message) VALUES(?,?, 'customer', ?)").bind(id(),ticketId,message)
  ];
  if(file)statements.push(env.DB.prepare("INSERT INTO support_ticket_attachments(id,ticket_id,file_name,mime_type,size_bytes,content) VALUES(?,?,?,?,?,?)").bind(id(),ticketId,file.name,file.type,file.bytes.length,file.bytes));
  try{await env.DB.batch(statements);}catch{return bad("We could not save your request. Please try again.",503);}
  const summary="Ticket: "+ticketNumber+"\nCustomer: "+name+" <"+email+">\nCategory: "+category+"\nSubject: "+subject+"\nCountry: "+clean(b.country,80)+"\nPhone: "+clean(b.phone,40)+"\n\nMessage:\n"+message+"\n\nAdditional details:\n"+JSON.stringify(details,null,2);
  const adminStatus=env.FSG_SUPPORT_ADMIN_EMAIL?await send(env,env.FSG_SUPPORT_ADMIN_EMAIL,"New FLYSMARTGLOBAL support ticket "+ticketNumber,summary):"not_configured";
  const customerStatus=await send(env,email,"We've Received Your Request – FLYSMARTGLOBAL ["+ticketNumber+"]","Dear "+name+",\n\nThank you for contacting FLYSMARTGLOBAL.\nWe have successfully received your inquiry.\n\nYour support reference number is: "+ticketNumber+"\nInquiry Category: "+category+"\nSubject: "+subject+"\n\nOur team will review your request and respond as soon as possible.\n\nPlease keep this Ticket ID for future correspondence. Do not reply with passwords, card details or banking credentials.\n\nFLYSMARTGLOBAL Support Team");
  try{await env.DB.prepare("UPDATE support_tickets SET admin_email_status=?,customer_email_status=? WHERE id=?").bind(adminStatus,customerStatus,ticketId).run();}catch{}
  return j({ok:true,ticketId:ticketNumber,message:"Thank you for contacting FLYSMARTGLOBAL. Your request has been received successfully. Our team will review your inquiry and get back to you.",emailStatus:customerStatus,adminNotificationStatus:adminStatus},201);
}
export async function handleSupportRequest(request,env,user,headers={}){
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/",method=request.method;
  if(path==="/api/support/tickets"&&method==="POST")return createTicket(request,env);
  if(path==="/api/admin/support/tickets"&&method==="GET"){
    if(!admin(user))return bad("Administrator access required.",403);
    const status=url.searchParams.get("status")||"all";
    if(!["all","open","in_progress","waiting_customer","resolved","closed","spam"].includes(status))return bad("Invalid status filter.");
    const rows=await env.DB.prepare("SELECT id,ticket_number,customer_name,customer_email,country,language,category,subject,status,priority,admin_email_status,customer_email_status,created_at,updated_at FROM support_tickets WHERE (?='all' OR status=?) ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,created_at DESC LIMIT 300").bind(status,status).all();
    return j({ok:true,tickets:rows.results},200,headers);
  }
  const match=path.match(/^\/api\/admin\/support\/tickets\/([0-9a-f-]{36})(?:\/(reply|attachments\/([0-9a-f-]{36})))?$/i);
  if(!match)return null;
  if(!admin(user))return bad("Administrator access required.",403);
  const ticket=await env.DB.prepare("SELECT * FROM support_tickets WHERE id=?").bind(match[1]).first();
  if(!ticket)return bad("Ticket not found.",404);
  if(method==="GET"&&!match[2]){
    const [messages,attachments]=await Promise.all([
      env.DB.prepare("SELECT id,sender_type,message,created_at,email_status FROM support_ticket_messages WHERE ticket_id=? ORDER BY created_at").bind(ticket.id).all(),
      env.DB.prepare("SELECT id,file_name,mime_type,size_bytes,created_at FROM support_ticket_attachments WHERE ticket_id=? ORDER BY created_at").bind(ticket.id).all()
    ]);
    return j({ok:true,ticket,messages:messages.results,attachments:attachments.results},200,headers);
  }
  if(method==="PATCH"&&!match[2]){
    const length=Number(request.headers.get("content-length")||0);
    if(length>12000)return bad("Request is too large.",413);
    let b;try{b=await request.json();}catch{return bad("Invalid request.");}
    if(!b||typeof b!=="object"||Array.isArray(b))return bad("Invalid request.");
    if(!["open","in_progress","waiting_customer","resolved","closed","spam"].includes(b.status)||!["low","normal","high","urgent"].includes(b.priority||ticket.priority))return bad("Invalid ticket status or priority.");
    await env.DB.prepare("UPDATE support_tickets SET status=?,priority=?,assigned_to=?,resolved_at=CASE WHEN ?='resolved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(b.status,b.priority||ticket.priority,user.id,b.status,ticket.id).run();
    return j({ok:true},200,headers);
  }
  if(method==="POST"&&match[2]==="reply"){
    const length=Number(request.headers.get("content-length")||0);
    if(length>12000)return bad("Request is too large.",413);
    let b;try{b=await request.json();}catch{return bad("Invalid request.");}
    if(!b||typeof b!=="object"||Array.isArray(b))return bad("Invalid request.");
    const message=clean(b.message,8000);if(!message)return bad("Reply message is required.");
    if(containsSensitivePaymentData(message))return bad("Do not include passwords, card details or banking credentials in support replies.");
    const messageId=id();
    // Persist the conversation before attempting email so a provider outage never loses the admin reply.
    try{
      await env.DB.prepare("INSERT INTO support_ticket_messages(id,ticket_id,sender_type,sender_user_id,message,email_status) VALUES(?,?,'admin',?,?, 'pending')").bind(messageId,ticket.id,user.id,message).run();
    }catch{return bad("Could not save the reply. Please try again.",503);}
    const status=await send(env,ticket.customer_email,"FLYSMARTGLOBAL Support – "+ticket.ticket_number,message+"\n\nReference: "+ticket.ticket_number);
    try{
      await env.DB.batch([
        env.DB.prepare("UPDATE support_ticket_messages SET email_status=? WHERE id=? AND ticket_id=?").bind(status,messageId,ticket.id),
        env.DB.prepare("UPDATE support_tickets SET status='waiting_customer',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(ticket.id)
      ]);
    }catch{return bad("Reply was saved, but its email status could not be updated. Check the ticket conversation before retrying.",503);}
    return j({ok:true,emailStatus:status},200,headers);
  }
  if(method==="GET"&&match[2]?.startsWith("attachments/")){
    const f=await env.DB.prepare("SELECT file_name,mime_type,content FROM support_ticket_attachments WHERE id=? AND ticket_id=?").bind(match[3],ticket.id).first();
    if(!f)return bad("Attachment not found.",404);
    return new Response(f.content,{status:200,headers:{"Content-Type":f.mime_type,"Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(f.file_name),"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  return bad("Method not allowed.",405);
}
