import { LANGUAGE_CODES, normalizeLanguageCode, modelLanguageCode } from "./translation-languages.js";
import OpenCC from "opencc-js";
const MODEL="@cf/meta/m2m100-1.2b";
const TRADITIONAL_CHINESE=OpenCC.Converter({from:"cn",to:"tw"});
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}})}
export function safePublicHttps(value){
  let u;try{u=new URL(value)}catch{return null}
  if(u.protocol!=="https:"||u.username||u.password||!u.hostname||u.port&&u.port!=="443")return null;
  const h=u.hostname.toLowerCase().replace(/^\[|\]$/g,"");
  if(h.includes(":")||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)||h==="localhost"||h.endsWith(".")||h.endsWith(".localhost")||h.endsWith(".local")||h==="metadata.google.internal"||h==="169.254.169.254")return null;
  if(/^127\.|^10\.|^192\.168\.|^0\.|^169\.254\./.test(h)||/^172\.(1[6-9]|2\d|3[01])\./.test(h)||h==="::1"||h.startsWith("fc")||h.startsWith("fd")||h.startsWith("fe80"))return null;
  u.hash="";return u;
}
export function extractReadableBlocks(html){
  const out=[],seen=new Set();let title="";
  const languageMatch=html.match(/<html[^>]*\blang\s*=\s*["']([a-z]{2,3}(?:-[a-z0-9]{2,8})*)["']/i);
  const detectedLanguage=languageMatch?.[1]||"";
  const language=normalizeLanguageCode(detectedLanguage)||"en";
  const push=(type,value,href="")=>{const text=String(value||"").replace(/\s+/g," ").trim();if(!text||text.length<2||text.length>5000)return;const key=type+"|"+text+"|"+href;if(seen.has(key))return;seen.add(key);out.push({type,text,href})};
  const re=/<title[^>]*>([\s\S]*?)<\/title>|<(h1|h2|h3|p|li|blockquote|figcaption|a)[^>]*>([\s\S]*?)<\/\2>/gi;let m;
  while((m=re.exec(html))&&out.length<20){
    if(m[1]){title=m[1].replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim();continue}
    const tag=m[2].toLowerCase(),raw=m[3],plain=raw.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;/g,"'").replace(/&quot;/g,'"');
    const href=tag==="a"?(m[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)||[])[1]||"":"";push(tag==="a"?"link":"text",plain,href);
  }
  return {title,sourceLanguage:LANGUAGE_CODES.has(language)?language:"en",sourceLanguageDetected:!!detectedLanguage&&!!normalizeLanguageCode(detectedLanguage),blocks:out};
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
  const reqUrl=new URL(request.url);
  const original=reqUrl.searchParams.get("url")||"";
  const target=normalizeLanguageCode(reqUrl.searchParams.get("lang")||"en");
  if(!target)return json({ok:false,error:"Unsupported M2M100 language."},400);
  const requested=safePublicHttps(original);
  if(!requested)return json({ok:false,error:"Only public HTTPS websites can be opened in the translation reader."},400);

  // Cache complete public pages before rate limiting or invoking Workers AI.
  // URLs with query parameters are deliberately excluded because they may
  // contain signed/private tokens or user-specific affiliate/session state.
  let pageCache=null,cacheKey=null;
  if(!requested.search&&globalThis.caches?.default){
    try{
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("fsg-website-reader-v1|"+requested.toString()+"|"+target));
      const hash=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
      cacheKey=new Request(new URL("/__fsg-website-translation-cache/"+hash,request.url).toString());
      pageCache=globalThis.caches.default;
      const hit=await pageCache.match(cacheKey);
      if(hit){
        const cached=await hit.json();
        if(cached&&cached.ok===true&&Array.isArray(cached.blocks)){
          return json({...cached,cacheHit:true},200);
        }
      }
    }catch(error){
      console.warn("Website translation cache read failed:",String(error?.message||error).slice(0,120));
      pageCache=null;cacheKey=null;
    }
  }
  if(!env.AI||typeof env.AI.run!=="function")return json({ok:false,error:"Cloudflare Workers AI is not available."},503);
  if(!env.DB||!env.SESSION_SECRET)return json({ok:false,error:"Website reader security services are not configured."},503);
  const ip=String(request.headers.get("CF-Connecting-IP")||"unknown");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("website-reader|"+ip));
  const rateKey="website-reader|"+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
  await env.DB.prepare("DELETE FROM auth_attempts WHERE attempt_key=? AND julianday(attempted_at)<julianday('now','-1 day')").bind(rateKey).run();
  // Reserve the page slot atomically. SELECT-then-INSERT can race when several
  // reader tabs open together and exceed the intended per-IP request ceiling.
  const reservation=await env.DB.prepare(
    "INSERT INTO auth_attempts(id,attempt_key) SELECT ?,? WHERE (SELECT COUNT(*) FROM auth_attempts WHERE attempt_key=? AND julianday(attempted_at)>julianday('now','-1 minute')) < 3"
  ).bind(crypto.randomUUID(),rateKey,rateKey).run();
  if(Number(reservation?.meta?.changes||0)!==1){
    return json({ok:false,error:"Website reader rate limit reached. Please wait before opening another page.",retryAfterSeconds:60,limit:3,windowSeconds:60},429);
  }
  const targetModelLanguage=modelLanguageCode(target);
  let current=requested;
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
    const html=await readHtmlLimited(response,900000);const extracted=extractReadableBlocks(html);
    if(!extracted.blocks.length)return json({ok:false,error:"No readable page text was found. The source may require JavaScript or sign-in."},422);
    const sourceLanguage=extracted.sourceLanguage||"en";
    const sourceModelLanguage=modelLanguageCode(sourceLanguage);
    let translatedTitle=extracted.title;
    if(extracted.title&&target!==sourceLanguage){
      const titleResult=await env.AI.run(MODEL,{text:extracted.title.slice(0,300),source_lang:sourceModelLanguage,target_lang:targetModelLanguage});
      translatedTitle=String(titleResult?.translated_text||"").trim();
      if(!translatedTitle)return json({ok:false,error:"The translation model did not return a readable page title."},502);
      if(target==="zh-tw")translatedTitle=TRADITIONAL_CHINESE(translatedTitle);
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
        if(target==="zh-tw")translated=TRADITIONAL_CHINESE(translated);
      }
      let href="";
      if(item.type==="link"&&item.href){try{href=new URL(item.href,current).toString();if(!safePublicHttps(href))href="";}catch{}}
      blocks.push({type:item.type,text:translated,href});
    }
    const result={ok:true,provider:"Cloudflare Workers AI",model:MODEL,language:target,sourceUrl:current.toString(),title:translatedTitle,sourceLanguage,sourceLanguageDetected:extracted.sourceLanguageDetected,blocks,checkedAt:new Date().toISOString(),cacheHit:false,limitations:["Readable public HTML text only","Interactive forms, sign-in, checkout and payment remain on the original website","Source language uses a supported M2M100 page lang attribute; otherwise English is assumed"]};
    // Cache only if both the requested and final redirect URL are query-free.
    // A one-hour TTL keeps public articles reusable without treating the reader
    // as a permanent archive of changing external content.
    if(pageCache&&cacheKey&&!current.search){
      try{
        await pageCache.put(cacheKey,new Response(JSON.stringify(result),{
          headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=3600"}
        }));
      }catch(error){console.warn("Website translation cache write failed:",String(error?.message||error).slice(0,120));}
    }
    return json(result);
  }catch(error){if(error?.status===413)return json({ok:false,error:"The source page exceeds the 900 KB reader limit."},413);console.error("Website translation reader failed:",String(error?.message||error).slice(0,200));return json({ok:false,error:"Website translation is temporarily unavailable. Open the original page to continue."},502)}
}
