import { LANGUAGE_CODES, modelLanguageCode } from "./translation-languages.js";
const MODEL="@cf/meta/m2m100-1.2b";
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}})}
export function safePublicHttps(value){
  let u;try{u=new URL(value)}catch{return null}
  if(u.protocol!=="https:"||u.username||u.password||!u.hostname||u.port&&u.port!=="443")return null;
  const h=u.hostname.toLowerCase().replace(/^\[|\]$/g,"");
  if(h.includes(":")||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)||h==="localhost"||h.endsWith(".")||h.endsWith(".localhost")||h.endsWith(".local")||h==="metadata.google.internal"||h==="169.254.169.254")return null;
  if(/^127\.|^10\.|^192\.168\.|^0\.|^169\.254\./.test(h)||/^172\.(1[6-9]|2\d|3[01])\./.test(h)||h==="::1"||h.startsWith("fc")||h.startsWith("fd")||h.startsWith("fe80"))return null;
  u.hash="";return u;
}
function normalizePageLanguage(value){
  const raw=String(value||"").split(",")[0].split(";")[0].trim().toLowerCase().replace(/_/g,"-");
  if(!raw)return "";
  if(["zh-hans","zh-sg"].includes(raw))return "zh-cn";
  if(["zh-hant","zh-hk","zh-mo"].includes(raw))return "zh-tw";
  if(LANGUAGE_CODES.has(raw))return raw;
  const base=raw.split("-")[0];
  return LANGUAGE_CODES.has(base)?base:"";
}
function metaPageLanguage(html){
  const tags=html.match(/<meta\\b[^>]*>/gi)||[];
  for(const tag of tags){
    const attr=name=>{const match=tag.match(new RegExp("\\\\b"+name+"\\\\s*=\\\\s*(?:\\"([^\\"]*)\\"|'([^']*)'|([^\\\\s>]+))","i"));return match?.[1]||match?.[2]||match?.[3]||"";};
    const key=(attr("http-equiv")||attr("name")||attr("property")).toLowerCase();
    if(["content-language","language","og:locale"].includes(key))return attr("content");
  }
  return "";
}
export function extractReadableBlocks(html,contentLanguage=""){
  const out=[],seen=new Set();let title="";
  const languageMatch=html.match(/<html\\b[^>]*\\blang\\s*=\\s*(?:"([^"]+)"|'([^']+)'|([^\\s>]+))/i);
  const declaredLanguage=languageMatch?.[1]||languageMatch?.[2]||languageMatch?.[3]||contentLanguage||metaPageLanguage(html);
  const detectedLanguage=normalizePageLanguage(declaredLanguage);
  const language=detectedLanguage||"en";
  const push=(type,value,href="")=>{const text=String(value||"").replace(/\\s+/g," ").trim();if(!text||text.length<2||text.length>5000)return;const key=type+"|"+text+"|"+href;if(seen.has(key))return;seen.add(key);out.push({type,text,href})};
  const re=/<title[^>]*>([\s\S]*?)<\/title>|<(h1|h2|h3|p|li|blockquote|figcaption|a)[^>]*>([\s\S]*?)<\/\2>/gi;let m;
  while((m=re.exec(html))&&out.length<20){
    if(m[1]){title=m[1].replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim();continue}
    const tag=m[2].toLowerCase(),raw=m[3],plain=raw.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;/g,"'").replace(/&quot;/g,'"');
    const href=tag==="a"?(m[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)||[])[1]||"":"";push(tag==="a"?"link":"text",plain,href);
  }
  return {title,sourceLanguage:language,sourceLanguageDetected:Boolean(detectedLanguage),blocks:out};
}
async function readHtmlLimited(response,limit){
  const declared=Number(response.headers.get("content-length")||0);
  if(declared>limit){const error=new Error("Source page exceeds reader size limit.");error.status=413;throw error;}
  if(!response.body)return "";
  const reader=response.body.getReader(),chunks=[];let total=0;
  while(true){
    const part=await reader.read();if(part.done)break;
    total+=part.value.byteLength;
    if(total>limit){try{await reader.cancel();}catch{}const error=new Error("Source page exceeds reader size limit.");error.status=413;throw error;}
    chunks.push(part.value);
  }
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return new TextDecoder().decode(bytes);
}
export async function translateWebsitePage(request,env){
  if(!env.AI||typeof env.AI.run!=="function")return json({ok:false,error:"Cloudflare Workers AI is not available."},503);
  if(!env.DB||!env.SESSION_SECRET)return json({ok:false,error:"Website reader security services are not configured."},503);
  const ip=String(request.headers.get("CF-Connecting-IP")||"unknown");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("website-reader|"+ip));
  const rateKey="website-reader|"+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
  const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=? AND julianday(attempted_at)>julianday('now','-1 minute')").bind(rateKey).first();
  if(Number(recent?.n||0)>=3)return json({ok:false,error:"Website reader rate limit reached. Please wait before opening another page."},429);
  await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(crypto.randomUUID(),rateKey).run();
  const reqUrl=new URL(request.url),original=reqUrl.searchParams.get("url")||"",target=(reqUrl.searchParams.get("lang")||"en").toLowerCase();
  if(!LANGUAGE_CODES.has(target))return json({ok:false,error:"Unsupported M2M100 language."},400);
  const targetModelLanguage=modelLanguageCode(target);
  let current=safePublicHttps(original);if(!current)return json({ok:false,error:"Only public HTTPS websites can be opened in the translation reader."},400);
  let response=null;
  try{
    for(let hop=0;hop<4;hop++){
      response=await fetch(current.toString(),{redirect:"manual",headers:{Accept:"text/html,application/xhtml+xml","User-Agent":"FLYSMARTGLOBAL-Reader/1.0"},signal:AbortSignal.timeout(12000)});
      if([301,302,303,307,308].includes(response.status)){
        const location=response.headers.get("Location");if(!location)return json({ok:false,error:"The source website returned an invalid redirect."},502);
        current=safePublicHttps(new URL(location,current).toString());if(!current)return json({ok:false,error:"The source website redirected to a blocked or non-HTTPS address."},400);continue;
      }
      break;
    }
    if(!response||!response.ok)return json({ok:false,error:"The source website could not be retrieved."},502);
    const type=response.headers.get("content-type")||"";if(!/text\/html|application\/xhtml\+xml/i.test(type))return json({ok:false,error:"This source is not a readable HTML page. Open the original website for interactive or document content."},415);
    const html=await readHtmlLimited(response,900000);const extracted=extractReadableBlocks(html,response.headers.get("content-language")||"");
    if(!extracted.blocks.length)return json({ok:false,error:"No readable page text was found. The source may require JavaScript or sign-in."},422);
    const sourceLanguage=extracted.sourceLanguage||"en";
    const sourceModelLanguage=modelLanguageCode(sourceLanguage);
    let translatedTitle=extracted.title;
    if(extracted.title&&target!==sourceLanguage){
      const titleResult=await env.AI.run(MODEL,{text:extracted.title.slice(0,300),source_lang:sourceModelLanguage,target_lang:targetModelLanguage});
      translatedTitle=String(titleResult?.translated_text||"").trim();
      if(!translatedTitle)return json({ok:false,error:"The translation model did not return a readable page title."},502);
    }
    const blocks=[];
    const totalText=extracted.blocks.reduce((sum,item)=>sum+item.text.length,0);
    if(totalText>15000)return json({ok:false,error:"This page contains too much readable text for one translation request. Open a shorter article or the original website."},413);
    for(let i=0;i<extracted.blocks.length;i++){
      const item=extracted.blocks[i];let translated=item.text;
      if(target!==sourceLanguage){
        const result=await env.AI.run(MODEL,{text:item.text.slice(0,1800),source_lang:sourceModelLanguage,target_lang:targetModelLanguage});
        translated=String(result?.translated_text||result?.translation||"").trim();
        if(!translated)return json({ok:false,error:"The translation model did not return readable text."},502);
      }
      let href="";
      if(item.type==="link"&&item.href){try{href=new URL(item.href,current).toString();if(!safePublicHttps(href))href="";}catch{}}
      blocks.push({type:item.type,text:translated,href});
    }
    return json({ok:true,provider:"Cloudflare Workers AI",model:MODEL,language:target,sourceUrl:current.toString(),title:translatedTitle,sourceLanguage,sourceLanguageDetected:extracted.sourceLanguageDetected,blocks,checkedAt:new Date().toISOString(),limitations:["Readable public HTML text only","Interactive forms, sign-in, checkout and payment remain on the original website","Source language uses a supported M2M100 page lang attribute; otherwise English is assumed"]});
  }catch(error){if(error?.status===413)return json({ok:false,error:"The source page exceeds the 900 KB reader limit."},413);console.error("Website translation reader failed:",String(error?.message||error).slice(0,200));return json({ok:false,error:"Website translation is temporarily unavailable. Open the original page to continue."},502)}
}
