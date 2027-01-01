import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL=process.env.RESPONSIVE_BASE_URL||"http://127.0.0.1:4173/";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[],alerts=[];
page.on("pageerror",error=>errors.push(error.message));
await page.route("**/api/flight-price-alerts**",async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method();
  if(method==="GET"&&url.pathname==="/api/flight-price-alerts"){
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,alerts})});return;
  }
  if(method==="POST"&&url.pathname==="/api/flight-price-alerts"){
    const input=request.postDataJSON();
    assert.equal(input.consent,true,"Creating an alert requires explicit consent");
    const alert={id:"123e4567-e89b-42d3-a456-426614174000",origin:input.origin,destination:input.destination,month:input.month,currency:input.currency,market:input.market,targetPriceMinor:Math.round(input.targetPrice*(input.currency==="VND"?1:100)),status:"active",expiresAt:"2027-01-24T00:00:00.000Z",lastPriceMinor:null,lastCheckedAt:null};
    alerts.push(alert);
    await route.fulfill({status:201,contentType:"application/json",body:JSON.stringify({ok:true,alert})});return;
  }
  if(method==="DELETE"){
    const id=url.pathname.split("/").pop(),item=alerts.find(x=>x.id===id);
    if(item)item.status="cancelled";
    await route.fulfill({status:item?200:404,contentType:"application/json",body:JSON.stringify({ok:!!item,cancelled:!!item})});return;
  }
  await route.fulfill({status:405,contentType:"application/json",body:JSON.stringify({ok:false})});
});
try{
  const response=await page.goto(baseURL,{waitUntil:"domcontentloaded",timeout:45000});
  assert.ok(response&&response.ok(),"Homepage must load");
  // The legacy rescue launcher is intentionally hidden by the current navigation.
  // Price alerts belong in the visible, account-owned My Trips panel.
  await page.evaluate(() => document.getElementById("myTripsButton")?.click());
  await page.locator("#fsg-my-trips.fsg-trips-open").waitFor({state:"visible"});
  await page.locator("#fsg-pa-form").waitFor({state:"visible",timeout:15000});
  assert.notEqual(await page.evaluate(() => document.activeElement?.id), "fsg-trip-destination", "opening My Trips on mobile must not force-focus the trip field or summon the keyboard");
  assert.equal(await page.locator("#fsg-pa-form").evaluate(el => Boolean(el.closest(".fsg-trips-box"))), true, "price alerts must be contained in the My Trips content card");
  await page.locator("#fsg-pa-origin").fill("mex");
  await page.locator("#fsg-pa-destination").fill("nrt");
  await page.locator("#fsg-pa-target").fill("850");
  await page.addStyleTag({content:"#fsg-my-trips{scroll-behavior:auto!important}"});
  await page.addStyleTag({content:"html,body,#fsg-my-trips{scroll-behavior:auto!important}"});
  await page.locator("#fsg-pa-consent").scrollIntoViewIfNeeded();
  const consentBox = await page.locator("#fsg-pa-consent").boundingBox();
  assert.ok(consentBox && consentBox.width <= 24 && consentBox.height >= 16 && consentBox.height <= 24, "consent checkbox must retain a native-size clickable target");
  await page.locator("#fsg-pa-consent").check();
  assert.equal(await page.locator("#fsg-pa-consent").isChecked(), true, "explicit consent checkbox must be checked before submission");
  await page.locator("#fsg-pa-form").evaluate(form=>form.requestSubmit());
  await page.locator(".fsg-pa-item").filter({hasText:"MEX"}).waitFor({state:"visible"});
  assert.equal(alerts.length,1);
  assert.equal(alerts[0].origin,"MEX");assert.equal(alerts[0].destination,"NRT");
  await page.locator(".fsg-pa-item button").click();
  await page.locator(".fsg-pa-item").getByText("Cancelled",{exact:true}).waitFor({state:"visible"});
  await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
  assert.ok((await page.locator("#fsg-pa-title").textContent()).includes("Cảnh báo giá vé máy bay"));
  assert.ok((await page.locator("#fsg-pa-create").textContent()).includes("Tạo cảnh báo giá"));
  assert.ok((await page.locator("#fsg-pa-create").textContent()).includes("Tạo cảnh báo giá"));
  for(const width of [320,360,390,768,1365]){
    await page.setViewportSize({width,height:844});
    const dims=await page.evaluate(()=>({document:document.documentElement.scrollWidth,body:document.body.scrollWidth,panel:Math.ceil(document.querySelector(".fsg-alert-panel").getBoundingClientRect().width)}));
    assert.ok(dims.document<=width&&dims.body<=width&&dims.panel<=width,"A7 alert UI must fit "+width+"px: "+JSON.stringify(dims));
  }
  assert.deepEqual(errors,[],"A7 alert UI must not produce uncaught browser errors");
  console.log("A7 browser smoke passed: create with consent, list, cancel, Vietnamese localization and responsive widths.");
}finally{await browser.close();}
