import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LANGUAGES, LANGUAGE_CODES, modelLanguageCode } from "../src/translation-languages.js";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
function block(start,end){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  assert.notEqual(i,-1,`missing route marker: ${start}`);
  assert.notEqual(j,-1,`missing route boundary: ${end}`);
  return source.slice(i,j);
}

test("public visa coverage is read-only, cached and fails closed when evidence service is unavailable",()=>{
  const r=block('if(path==="/api/visa/coverage"&&method==="GET")','if(path==="/api/visa/check"&&method==="POST")');
  assert.match(r,/getVisaRuleCoverage\(env\)/);
  assert.match(r,/Cache-Control":"public, max-age=300/);
  assert.match(r,/catch\{return fail\("Visa rule coverage is not available yet\.",503\);\}/);
  assert.doesNotMatch(r,/INSERT|UPDATE|DELETE/);
});

test("public visa check is rate-limited and never caches traveler-specific results",()=>{
  const r=block('if(path==="/api/visa/check"&&method==="POST")','if(path==="/api/website-translation"&&method==="GET")');
  assert.match(r,/visa-check\|/);
  assert.match(r,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND attempted_at>datetime\('now','-1 minute'\)\) < 20/);
  assert.match(r,/Number\(claim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.match(r,/checkVisaReadiness\(env,await body\(request\)\)/);
  assert.match(r,/Cache-Control":"no-store/);
  assert.ok(r.indexOf("claim?.meta?.changes")<r.indexOf("checkVisaReadiness"));
});

test("shared translation registry has unique codes and supports all 15 FLYSMARTGLOBAL locales",()=>{
  const codes=LANGUAGES.map(language=>language.code);
  assert.equal(new Set(codes).size,codes.length,"language codes must be unique");
  assert.equal(LANGUAGE_CODES.size,codes.length,"language code allowlist must match the catalogue");
  for(const code of ["en","es","vi","de","fr","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"]){
    assert.ok(LANGUAGE_CODES.has(code),`missing required FLYSMARTGLOBAL locale: ${code}`);
  }
  assert.equal(modelLanguageCode("zh-cn"),"zh");
  assert.equal(modelLanguageCode("zh-tw"),"zh");
  assert.ok(Object.isFrozen(LANGUAGES),"shared language catalogue must not be mutable at runtime");
});

test("language catalogue is served from the shared supported-language registry",()=>{
  const r=block('if(path==="/api/translate/languages"&&method==="GET")','if(path==="/api/vision/assistant"&&method==="POST")');
  assert.match(r,/const languages=LANGUAGES/);
  assert.match(r,/provider:"Cloudflare Workers AI"/);
  assert.match(r,/Cache-Control":"public, max-age=3600/);
  assert.doesNotMatch(r,/env\.DB|auth_attempts|env\.AI\.run/,"static language catalogue must not consume D1 or AI quota");
  assert.match(r,/model:"@cf\/meta\/m2m100-1\.2b"/);
  assert.match(r,/count:languages\.length/);
});

test("visual assistant validates model binding, image MIME/size, language and rate limit before inference",()=>{
  const r=block('if(path==="/api/vision/assistant"&&method==="POST")','if(path==="/api/translate"&&method==="POST")');
  assert.match(r,/!env\.AI\|\|typeof env\.AI\.run!=="function"/);
  assert.match(r,/declaredSize>4400000/);
  assert.ok(r.includes("image.match("));
  assert.ok(r.includes("jpeg|png|webp"));
  assert.match(r,/image\.length>4200000/);
  assert.match(r,/LANGUAGE_CODES\.has\(target\)/);
  assert.match(r,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND julianday\(attempted_at\)>julianday\('now','-1 minute'\)\) < 3/);
  assert.match(r,/Number\(claim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.ok(r.indexOf("claim?.meta?.changes")<r.indexOf("env.AI.run("));
  assert.match(r,/onlineOnly:true/);
  assert.match(r,/not stored by this endpoint/);
});

test("online translation validates 1-20 bounded text items and uses a bounded AI rate limit",()=>{
  const r=block('if(path==="/api/translate"&&method==="POST")','if(path==="/api/global-news"&&method==="GET")');
  assert.match(r,/LANGUAGE_CODES\.has\(target\)/);
  assert.match(r,/source==="auto"\|\|LANGUAGE_CODES\.has\(source\)/);
  assert.match(r,/texts\.length<1\|\|texts\.length>20/);
  assert.match(r,/value\.length>3000/);
  assert.match(r,/total>12000/);
  assert.match(r,/INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND julianday\(attempted_at\)>julianday\('now','-1 minute'\)\) < 12/);
  assert.match(r,/Number\(claim\?\.meta\?\.changes\|\|0\)!==1/);
  assert.ok(r.indexOf("claim?.meta?.changes")<r.indexOf("env.AI.run("));
});
