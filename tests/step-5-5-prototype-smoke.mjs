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

  // Also exercise the actual homepage; a prototype-only PASS is not sufficient.
  const siteOrigin = new URL(baseURL).origin;
  for (const viewport of [
    {name:"live-small-phone",width:320,height:740},
    {name:"live-phone",width:390,height:844},
    {name:"live-tablet",width:768,height:1024},
    {name:"live-desktop",width:1365,height:900}
  ]) {
    const page = await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const response = await page.goto(siteOrigin + "/", {waitUntil:"domcontentloaded",timeout:60000});
    assert.ok(response && response.ok(),"Live homepage must return HTTP 200");
    await page.waitForSelector("#fsg-traveler-nav .fsg-traveler-nav__mobile-dock",{state:"attached",timeout:30000});
    const dock = page.locator("#fsg-traveler-nav .fsg-traveler-nav__mobile-dock");
    const items = dock.locator(":scope > .fsg-traveler-nav__item");
    assert.equal(await items.count(),5,"Live mobile dock must expose exactly five core destinations");
    assert.equal(await dock.isVisible(),viewport.width<=760,
      viewport.name+" mobile dock visibility must match the responsive breakpoint");
    const labels = await items.locator("span:last-child").allTextContents();
    assert.deepEqual(labels.map(value=>value.trim()),["Explore","Flights","My Trips","Safe Trip","Account"],
      "Live mobile dock order and labels must match the five approved destinations");
    assert.equal(await items.nth(0).getAttribute("href"),"#fsg-destination-discovery");
    assert.equal(await items.nth(1).getAttribute("href"),"#flights");
    assert.equal(await items.nth(2).getAttribute("data-nav-action"),"trips");
    assert.equal(await items.nth(3).getAttribute("data-nav-action"),"safeTrip");
    assert.equal(await items.nth(4).getAttribute("data-nav-action"),"account");
    const assistantButton=page.locator("#fsg-ai-button");
    const assistantPanel=page.locator("#fsg-ai-panel");
    assert.equal(await assistantButton.getAttribute("aria-controls"),"fsg-ai-panel");
    assert.equal(await assistantButton.getAttribute("aria-expanded"),"false");
    await assistantButton.focus();
    await page.keyboard.press("Enter");
    assert.equal(await assistantPanel.isVisible(),true,"Live AI assistant must open from keyboard");
    assert.equal(await assistantButton.getAttribute("aria-expanded"),"true");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"fsg-ai-input",
      "Opening the live AI assistant must move focus to its input");
    await page.keyboard.press("Escape");
    assert.equal(await assistantPanel.isVisible(),false,"Escape must close the live AI assistant");
    assert.equal(await assistantButton.getAttribute("aria-expanded"),"false");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"fsg-ai-button",
      "Closing the live AI assistant must restore focus to its trigger");
    const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth}));
    assert.ok(layout.width<=layout.viewport+1,viewport.name+" live homepage must not have horizontal overflow");
    assert.deepEqual(pageErrors,[],viewport.name+" live homepage must not emit uncaught page errors");
    console.log(JSON.stringify({viewport:viewport.name,liveHomepage:true,layout,navItems:labels,pageErrors}));
    await page.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures,[],failures.join("\n"));
