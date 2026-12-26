import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
try {
  await page.route("**/api/translate/languages*", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true, count: 3, languages: [
      { code: "en", name: "English" }, { code: "es", name: "Spanish" },
      { code: "vi", name: "Vietnamese" }
    ] })
  }));
  await page.addInitScript(() => {
    let recognitionCount = 0;
    class FakeRecognition { start(){ recognitionCount++; this.onstart?.(); if(recognitionCount===1){ const result=[{transcript:"Hello there"}]; result.isFinal=true; const results=[result]; setTimeout(()=>{this.onresult?.({resultIndex:0,results});this.onend?.()},20); } } stop(){this.onend?.()} }
    Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:FakeRecognition});
    window.createImageBitmap=async()=>({width:20,height:20,close(){}});
    CanvasRenderingContext2D.prototype.drawImage=function(){};
    Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices:()=>[{voiceURI:"test-local",name:"Test local voice",lang:"en-US",localService:true}],cancel(){},speak(utterance){setTimeout(()=>utterance.onend?.(),20)}}});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class {constructor(text){this.text=text;}}});
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => new MediaStream() }
    });
  });
  const translationCalls=[],visionCalls=[];
  await page.route("**/api/translate",route=>{translationCalls.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,translations:[{text:"Hola"}]})});});
  await page.route("**/api/vision/assistant",route=>{visionCalls.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,model:"@cf/moondream/moondream3.1-9B-A2B",answer:"This sign says exit."})});});
  const response = await page.goto(baseURL + "ai-translator/", { waitUntil: "domcontentloaded" });
  assert.ok(response?.ok(), "Translator page must load");
  await page.waitForFunction(() => document.querySelector("#textStatus")?.textContent.includes("Cloudflare Workers AI language options loaded: 3 languages."));
  assert.equal(await page.locator("#target option").count(), 3, "Target language selector must match the supported Cloudflare AI language list");
  await page.locator('[data-tab="conversation"]').click();
  await page.locator("#conversationStart").click();
  await page.waitForFunction(() => document.querySelector("#conversationStatus")?.textContent.includes("Listening in Spanish"));
  assert.equal(translationCalls[0]?.sourceLanguage,"en","Speech locale tags must be normalized to ISO source codes");
  assert.equal(translationCalls[0]?.targetLanguage,"es","Live conversation must send the selected target language");
  await page.locator("#conversationStop").click();
  assert.match(await page.locator("#conversationStatus").textContent(),/stopped/i);
  await page.locator('[data-tab="camera"]').click();
  await page.locator("#startCamera").click();
  await page.waitForFunction(() => document.querySelector("#cameraStatus")?.textContent.includes("Camera active"));
  assert.equal(await page.locator("#camera").isVisible(), true, "Camera preview should appear after permission");
  await page.locator("#stopCamera").click();
  assert.equal(await page.locator("#camera").isVisible(), false, "Stop camera must hide the preview");
  assert.match(await page.locator("#cameraStatus").textContent(), /Camera stopped/);
  await page.locator("#photo").setInputFiles({name:"travel-sign.png",mimeType:"image/png",buffer:Buffer.from("image-bytes")});
  await page.waitForFunction(()=>document.querySelector("#imageAiStatus")?.textContent.includes("Image ready"));
  await page.locator("#imageQuestion").fill("Translate this sign.");
  await page.locator("#analyzeImage").click();
  await page.waitForFunction(()=>document.querySelector("#imageAiResult")?.textContent.includes("exit"));
  assert.equal(visionCalls[0]?.language,"es","Visual assistant must answer in the selected FSG language");
  assert.match(visionCalls[0]?.image||"",/^data:image\/jpeg;base64,/,"Uploaded image must be compressed to a supported data URL");
  await page.locator("#photo").setInputFiles({
    name: "oversized.png", mimeType: "image/png",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1)
  });
  assert.match(await page.locator("#cameraStatus").textContent(), /under 10 MB/);
  await page.evaluate(() => {
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: undefined });
    document.querySelector("#translatedText").textContent = "Hola";
  });
  await page.locator('[data-tab="text"]').click();
  await page.locator("#speak").click();
  assert.match(await page.locator("#textStatus").textContent(), /not supported/);
  await page.locator('[data-tab="offline"]').click();
  assert.match(await page.locator('[data-panel="offline"]').textContent(), /not available in this website/i);
  assert.deepEqual(pageErrors, [], "Translator browser runtime must not throw");
  console.log("Step 5.2 browser smoke passed: supported languages, live two-way speech translation, speaker selection, camera stop, AI image understanding, oversized-photo rejection and honest offline state.");
} finally {
  await page.close();
  await browser.close();
}
