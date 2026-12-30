import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.STEP55_BASE_URL || "http://127.0.0.1:4173/step55-prototype/";
const browser = await chromium.launch({ headless: true });
const failures = [];
try {
  for (const viewport of [
    {name:"small-phone",width:320,height:740},
    {name:"phone",width:390,height:844},
    {name:"tablet",width:768,height:1024},
    {name:"desktop",width:1365,height:900}
  ]) {
    const page = await browser.newPage({viewport});
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const response = await page.goto(baseURL,{waitUntil:"domcontentloaded",timeout:45000});
    assert.ok(response && response.ok(),"Step 5.5 prototype must return HTTP 200");
    assert.equal(await page.title(),"FLYSMARTGLOBAL — Step 5.5 Homepage Prototype");
    assert.equal(await page.locator(".service-card").count(),12,"Explore directory must expose all 12 service cards");
    assert.equal(await page.locator("#rides a[href*='uber.com']").count(),2,"Uber ride actions must link to official Uber destinations");
    assert.ok(await page.locator(".hero-photo img[alt]").count()===1,"Hero image must have descriptive alt text");
    const navCount=await page.locator(".mobile-nav a").count();
    assert.equal(navCount,5,"Mobile navigation must contain exactly five items");
    const navVisible=await page.locator(".mobile-nav").isVisible();
    assert.equal(navVisible,viewport.width<=680,"Five-item bottom navigation must only display on mobile");
    const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,assistant:!!document.querySelector("#assistantButton"),main:!!document.querySelector("main")}));
    assert.ok(layout.width<=layout.viewport+1,viewport.name+" must not have horizontal overflow");
    await page.locator("#assistantButton").click();
    assert.equal(await page.locator("#assistantPanel").evaluate(el=>el.classList.contains("open")),true,"AI assistant panel must open");
    assert.equal(await page.locator("#assistantButton").getAttribute("aria-expanded"),"true");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#assistantPanel").evaluate(el=>el.classList.contains("open")),false,"Escape must close assistant");
    if(pageErrors.length)failures.push(viewport.name+": "+pageErrors.join(" | "));
    console.log(JSON.stringify({viewport:viewport.name,layout,navVisible,navCount,pageErrors}));
    await page.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures,[],failures.join("\n"));
