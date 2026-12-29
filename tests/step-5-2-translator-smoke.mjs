import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const page=read("ai-translator/index.html"),js=read("ai-translator/translator.js"),nav=read("traveler-navigation.js"),worker=read("worker/src/index.js");
for(const id of ["source","target","sourceText","translatedText","translate","listen","startCamera","stopCamera","photo","documentFile","phrases","historyList","favoriteList"])assert.ok(page.includes('id="'+id+'"'),"Missing control "+id);
for(const token of ['fetch("/api/translate"',"SpeechRecognition","TextDetector","getUserMedia","localStorage","createObjectURL","AbortSignal.timeout(8000)","function stopCamera()","track.stop()","10*1024*1024","speechLocale($(\"voiceSource\").value)"])assert.ok(js.includes(token),"Missing capability "+token);
assert.ok(page.includes("not available in this website")&&js.includes("not offline"),"Offline limits must be explicit");
assert.ok(page.includes("Online translation supports 100 M2M100 languages"),"Explain that language choices are loaded from the provider catalogue");
assert.ok(page.includes('accept=".txt,text/plain"'),"Document scope must remain plain text");
for(const label of ['aiTranslator:"AI Translator & Language Assistant"','aiTranslator:"Traductor IA y asistente de idiomas"','aiTranslator:"Trình dịch AI & Trợ lý ngôn ngữ"','aiTranslator:"/ai-translator/"'])assert.ok(nav.includes(label),"Missing navigation contract "+label);
assert.ok(worker.includes('path==="/api/translate"')&&worker.includes("env.AI.run"),"Use server-side translation API");
assert.ok(worker.includes('path==="/api/translate/languages"&&method==="GET"'),"Expose the supported Cloudflare Workers AI language list");
assert.ok(worker.includes("LANGUAGES")&&worker.includes("LANGUAGE_CODES.has(target)"),"Validate translations against all M2M100 language codes");
assert.ok(js.includes('fetch("/api/translate/languages?target=en"')&&js.includes("loadLanguages()"),"Load the expanded model language catalogue in the browser");
assert.ok(js.includes('if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)'),"Speech playback must fail gracefully when the browser has no speech synthesis");
console.log("Step 5.2 translator foundation and camera/privacy hardening checks passed.");
assert.ok(worker.includes('source_lang:sourceCode,target_lang:targetModelLanguage'),"M2M100 must receive ISO language codes");
assert.ok(worker.includes('const activeModel="@cf/meta/m2m100-1.2b"')&&!worker.includes('activeModel="@cf/zai-org/glm-4.7-flash"'),"Online text translation must use only the selected M2M100 model and must not silently fall back to a separately priced generative model");
assert.ok(worker.includes('path==="/api/website-translation"')&&worker.includes("translateWebsitePage"),"Expose the public website translation reader gateway");
assert.ok(worker.includes('path==="/api/vision/assistant"')&&worker.includes("@cf/moondream/moondream3.1-9B-A2B")&&worker.includes("fsg-vision-assistant|"),"Expose a rate-limited online visual travel assistant without a browser-exposed API key");
assert.ok(worker.includes('const TRAVEL_INTELLIGENCE_MODEL="@cf/zai-org/glm-4.7-flash"')&&worker.includes('const TRAVEL_INTELLIGENCE_FALLBACK_MODEL="@cf/google/gemma-4-26b-a4b-it"'),"Travel intelligence must use currently supported Workers AI models");
assert.ok(read("worker/src/website-translation.js").includes('source_lang:sourceModelLanguage,target_lang:targetModelLanguage'),"Website reader must use model language codes");

assert.ok(read("website-translation/index.html").includes("const transactional=href"),"Translated reader must leave transactional links on the original provider");
assert.ok(read("worker/src/website-translation.js").includes("sourceLanguageDetected"),"Website reader must disclose page-language detection/fallback");

const android=read("android/app/src/main/java/com/flysmartglobal/translator/MainActivity.kt");
const gradle=read("android/app/build.gradle.kts");
const manifest=read("android/app/src/main/AndroidManifest.xml");
assert.ok(page.includes('data-tab="conversation"')&&page.includes('id="conversationStart"')&&page.includes('id="voiceSpeaker"'),"Live conversation and speaker selector UI are required");
assert.ok(js.includes("speechSynthesis.getVoices()")&&js.includes("localService")&&js.includes("liveConversation")&&js.includes("conversationRecognition"),"Browser voice output and turn-based live conversation must be implemented");
assert.ok(js.includes('source=String(source||"auto").toLowerCase().split("-")[0]'),"Voice locale tags must be normalized to ISO language codes before Worker translation");

assert.ok(gradle.includes('com.google.mlkit:translate:17.0.3')&&gradle.includes('com.google.mlkit:genai-speech-recognition:1.0.0-beta1')&&gradle.includes('com.google.mlkit:language-id:17.0.6')&&gradle.includes('com.google.mlkit:text-recognition:16.0.1')&&gradle.includes('com.google.mlkit:text-recognition-chinese:16.0.1')&&gradle.includes('com.google.mlkit:text-recognition-devanagari:16.0.1')&&gradle.includes('com.google.mlkit:text-recognition-japanese:16.0.1')&&gradle.includes('com.google.mlkit:text-recognition-korean:16.0.1'),"Native ML Kit translation, language identification and OCR dependencies are required");
for(const token of ["downloadModelIfNeeded","isModelDownloaded","TranslateRemoteModel","translateOffline","LanguageIdentification","TextRecognition","PdfRenderer","captureImage","MediaStore.ACTION_IMAGE_CAPTURE","EXTRA_PREFER_OFFLINE","analyzeImageOnline","/api/vision/assistant","isNetworkConnectionRequired","Start live two-way offline conversation","Start live two-way online conversation","Listen & translate online"])assert.ok(android.includes(token),"Missing native offline capability: "+token);
assert.ok(manifest.includes("android.permission.RECORD_AUDIO")&&manifest.includes("android.speech.RecognitionService"),"Android microphone permission and speech service visibility are required");
assert.ok(android.includes("No text is sent to the server"),"Offline translation must run on-device without sending source text to the Worker");
console.log("Step 5.2 native Android offline ML Kit, voice, speaker, OCR and PDF capability checks passed.");
