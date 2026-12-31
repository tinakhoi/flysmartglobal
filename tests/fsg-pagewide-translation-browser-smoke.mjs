import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL=process.env.RESPONSIVE_BASE_URL||"http://127.0.0.1:4173/";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage(),requests=[];
 await page.route("**/api/translate",async route=>{
  const payload=JSON.parse(route.request().postData()||"{}");
  requests.push(payload);
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,translations:(payload.texts||[]).map(text=>({text:"translated:"+text}))})});
 });
 await page.route(baseURL,route=>route.fulfill({status:200,contentType:"text/html",body:'<!doctype html><html lang="en"><body><select id="language"><option value="en">English</option><option value="vi">Tiếng Việt</option><option value="ar">العربية</option></select><main><h1 id="heading">Hello page content</h1></main></body></html>'}));
 await page.goto(baseURL,{waitUntil:"domcontentloaded"});
 // Match the Pages Worker bootstrap: this remains the original document language
 // even after the visible document <html lang> changes to the selected locale.
 await page.evaluate(()=>{window.FSG_CONTENT_LANGUAGE="en";document.getElementById("language").addEventListener("change",event=>{document.documentElement.lang=event.target.value;},true);});
 await page.addScriptTag({url:new URL("fsg-text-translation.js",baseURL).toString()});
 await page.waitForFunction(()=>Boolean(window.FSGTextTranslation));
 await page.selectOption("#language","vi");
 await page.waitForFunction(()=>document.querySelector("#heading")?.textContent==="translated:Hello page content",{timeout:20000});
 assert.equal(requests[0]?.targetLanguage,"vi","Vietnamese must call the real translation endpoint");
 assert.equal(requests[0]?.sourceLanguage,"en","Translation must use the original page language supplied by the Pages Worker, not the currently selected target locale.");
 assert.equal(await page.locator("html").getAttribute("lang"),"vi");
 await page.evaluate(()=>{const item=document.createElement("p");item.id="dynamic";item.textContent="Dynamic search result";document.querySelector("main").append(item);});
 await page.waitForFunction(()=>document.querySelector("#dynamic")?.textContent==="translated:Dynamic search result",{timeout:20000});
 assert.ok(requests.some(item=>item.targetLanguage==="vi"&&item.texts?.includes("Dynamic search result")),"MutationObserver must translate content added after page load");
 await page.selectOption("#language","ar");
 await page.waitForFunction(()=>document.documentElement.dir==="rtl"&&document.querySelector("#heading")?.textContent==="translated:Hello page content",{timeout:25000});
 assert.ok(requests.some(item=>item.targetLanguage==="ar"),"Arabic must be sent to Workers AI");
 assert.equal(await page.locator("html").getAttribute("lang"),"ar");
 assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
 console.log("Page-wide translation smoke passed: Vietnamese content, dynamic content, Arabic text and RTL.");
}finally{await browser.close();}
