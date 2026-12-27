import { LANGUAGE_CODES } from "./translation-languages.js";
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
export function extractReadableBlocks(html){
  const source=String(html||"");
  const languageMatch=source.match(/<html[^>]*\blang\s*=\s*["']([a-z]{2})/i),language=(languageMatch?.[1]||"en").toLowerCase();
  const decode=value=>String(value||"").replace(/&#(x[0-9a-f]+|[0-9]+);/gi,(_,n)=>{const cp=n[0].toLowerCase()==="x"?parseInt(n.slice(1),16):parseInt(n,10);return Number.isFinite(cp)&&cp<=0x10ffff?String.fromCodePoint(cp):" "}).replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'");
  const titleMatch=source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let region=(source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)||source.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)||source.match(/<[^>]+role=["']main["'][^>]*>([\s\S]*?)<\/[^>]+>/i)||[])[1]||source;
  region=region.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|dialog|template)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<!--([\s\S]*?)-->/g," ").replace(/<(input|button|select|textarea)\b[^>]*>/gi," ");
  const blocks=[],seen=new Set();
  const re=/<(h1|h2|h3|h4|p|li|blockquote|figcaption|a|td|th)[^>]*>([\s\S]*?)<\/\1>/gi;let match;
  while((match=re.exec(region))&&blocks.length<120){
    const tag=match[1].toLowerCase(),raw=match[2];
    const text=decode(raw.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
    if(!text||text.length<2||text.length>5000)continue;
    const type=tag==="a"?"link":"text",href=type==="link"?(match[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)||[])[1]||"":"";
    const key=type+"|"+text+"|"+href;if(seen.has(key))continue;seen.add(key);
    blocks.push({type,text,href});
  }
  return {title:decode(titleMatch?.[1]?.replace(/<[^>]+>/g," ")||"").trim(),sourceLanguage:LANGUAGE_CODES.has(language)?language:"en",sourceLanguageDetected:LANGUAGE_CODES.has(language),blocks};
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
  if(Number(recent?.n||0)>=12)return json({ok:false,error:"Website reader rate limit reached. Please wait before opening another page."},429);
  await env.DB.prepare("INSERT INTO auth_attempts(id,attempt_key) VALUES(?,?)").bind(crypto.randomUUID(),rateKey).run();
  const reqUrl=new URL(request.url),original=reqUrl.searchParams.get("url")||"",target=(reqUrl.searchParams.get("lang")||"en").toLowerCase();
  if(!LANGUAGE_CODES.has(target))return json({ok:false,error:"Unsupported M2M100 language."},400);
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
    if(!response)return json({ok:false,error:"The source website did not return a response.",errorCode:"SOURCE_NO_RESPONSE"},502);
    if(!response.ok){
      const sourceStatus=response.status;
      if(sourceStatus===401||sourceStatus===403)return json({ok:false,error:"The source website denied automated access (HTTP "+sourceStatus+"). FLYSMARTGLOBAL cannot bypass the website's access controls. Open the original page directly; translation of this page is unavailable.",errorCode:"SOURCE_ACCESS_DENIED",sourceStatus},502);
      if(sourceStatus===429)return json({ok:false,error:"The source website is rate-limiting automated requests (HTTP 429). Wait and open the original page directly.",errorCode:"SOURCE_RATE_LIMITED",sourceStatus},502);
      return json({ok:false,error:"The source website returned HTTP "+sourceStatus+" and could not be retrieved.",errorCode:"SOURCE_HTTP_ERROR",sourceStatus},502);
    }
    const type=response.headers.get("content-type")||"";if(!/text\/html|application\/xhtml\+xml/i.test(type))return json({ok:false,error:"This source is not a readable HTML page. Open the original website for interactive or document content."},415);
    const html=await readHtmlLimited(response,900000);const extracted=extractReadableBlocks(html);
    if(!extracted.blocks.length)return json({ok:false,error:"No readable page text was found. The source may require JavaScript or sign-in."},422);
    const sourceLanguage=extracted.sourceLanguage||"en";
    let translatedTitle=extracted.title;
    if(extracted.title&&target!==sourceLanguage){
      const titleResult=await env.AI.run(MODEL,{text:extracted.title.slice(0,300),source_lang:sourceLanguage,target_lang:target});
      translatedTitle=String(titleResult?.translated_text||"").trim();
      if(!translatedTitle)return json({ok:false,error:"The translation model did not return a readable page title."},502);
    }
    const blocks=[];
    const totalText=extracted.blocks.reduce((sum,item)=>sum+item.text.length,0);
    if(totalText>15000)return json({ok:false,error:"This page contains too much readable text for one translation request. Open a shorter article or the original website."},413);
    for(let offset=0;offset<extracted.blocks.length;offset+=4){
      const group=extracted.blocks.slice(offset,offset+4);
      const translatedGroup=target===sourceLanguage?group.map(item=>item.text):await Promise.all(group.map(async item=>{
        const result=await env.AI.run(MODEL,{text:item.text.slice(0,1800),source_lang:sourceLanguage,target_lang:target});
        const translated=String(result?.translated_text||result?.translation||"").trim();
        if(!translated)throw new Error("Translation model returned empty text.");
        return translated;
      }));
      for(let index=0;index<group.length;index++){
        const item=group[index];let href="";
        if(item.type==="link"&&item.href){try{href=new URL(item.href,current).toString();if(!safePublicHttps(href))href="";}catch{}}
        blocks.push({type:item.type,text:translatedGroup[index],href});
      }
    }
    return json({ok:true,provider:"Cloudflare Workers AI",model:MODEL,language:target,sourceUrl:current.toString(),title:translatedTitle,sourceLanguage,sourceLanguageDetected:extracted.sourceLanguageDetected,blocks,checkedAt:new Date().toISOString(),limitations:["Readable public HTML text only","Interactive forms, sign-in, checkout and payment remain on the original website","Source language uses a supported M2M100 page lang attribute; otherwise English is assumed"]});
  }catch(error){if(error?.status===413)return json({ok:false,error:"The source page exceeds the 900 KB reader limit."},413);console.error("Website translation reader failed:",String(error?.message||error).slice(0,200));return json({ok:false,error:"Website translation is temporarily unavailable. Open the original page to continue."},502)}
}
