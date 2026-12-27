import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const baseURL=process.env.RESPONSIVE_BASE_URL||"http://127.0.0.1:4173/";
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
const user={id:"admin-1",email:"admin@example.test",role:"admin"};let authenticated=false;
const audit=[{id:"123e4567-e89b-42d3-a456-426614174000",action:"admin.login",target_type:"user",target_id:user.id,created_at:"2026-12-26T12:00:00Z",actor_email:user.email,details_json:"{}"}];
try{
 await page.route("**/api/auth/me",r=>r.fulfill({status:authenticated?200:401,contentType:"application/json",body:JSON.stringify(authenticated?{ok:true,user}:{ok:false,error:"Not signed in"})}));
 await page.route("**/api/auth/login",r=>{authenticated=true;return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,user})});});
 await page.route("**/api/admin/reports*",r=>{const groupBy=new URL(r.request().url()).searchParams.get("groupBy")||"daily";return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,groupBy,from:"2026-12-01",to:"2026-12-26",series:[{period:"2026-12-26",users:5,trips:9,affiliateClicks:12,affiliateEvents:4}]})});});
 await page.route("**/api/admin/overview*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,users:5,trips:9,affiliateEvents:4,affiliateClicks:12,clicksByProvider:[{provider:"Partner A",category:"flights",clicks:12}],confirmedCommissions:[],affiliatePayouts:[],affiliateFinanceSnapshots:[{currency:"USD",balance_minor:1200,next_payout_minor:500,synced_at:"2026-12-26"}]})}));
 await page.route("**/api/admin/metric-details*",r=>{const metric=new URL(r.request().url()).searchParams.get("metric")||"users";const columns=metric==="trips"?["id","owner_email","origin","destination","start_date","end_date","created_at","updated_at"]:metric==="affiliateClicks"?["click_id","provider","category","language","source_path","clicked_at"]:metric==="affiliateEvents"?["id","provider","event_type","status","currency","amount_minor","click_id","received_at","occurred_at"]:["id","email","role","status","created_at","updated_at"];const rows=metric==="trips"?[{id:"trip-1",owner_email:user.email,origin:"Mexico City",destination:"Kyoto",start_date:"2027-03-10",end_date:"2027-03-13",created_at:"2026-12-26",updated_at:"2026-12-26"}]:[{id:"u-1",email:"traveler@example.test",role:"user",status:"active",created_at:"2026-12-25",updated_at:"2026-12-25"}];return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,metric,rows,columns,total:1,page:1,pageSize:25})});});
 await page.route("**/api/admin/users*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,users:[{id:"u-1",email:"traveler@example.test",role:"user",status:"active",created_at:"2026-12-25"}],total:1,page:1,pageSize:25})}));
 await page.route("**/api/admin/audit-logs*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,logs:audit,total:1,page:1,pageSize:50})}));
 await page.route("**/api/admin/notifications",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,notifications:audit.map(x=>({...x,is_read:0})),unread:1})}));
 await page.route("**/api/admin/settings",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,settings:{default_language:"en",theme:"dark",notification_digest:"daily",report_timezone:"UTC"}})}));
 await page.route("**/api/admin/legal/sources",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,sources:[{id:"mx-source-1",country_code:"MX",jurisdiction:"MX-FEDERAL",topic:"visa",agency:"INM",title:"Mexico official immigration source",url:"https://www.gob.mx/inm/",active:1,verification_status:"needs_recheck",check_interval_hours:168,last_checked_at:"2026-12-26T00:00:00Z"}]})}));
await page.route("**/api/admin/legal/sources/mx-source-1/snapshots",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,source:{id:"mx-source-1"},snapshots:[{content_hash:"abc123",fetched_at:"2026-12-26T00:00:00Z",content_text:"Official immigration source content excerpt for review."}]})}));
await page.route("**/api/admin/legal/check",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,checked:1,captured:1,changed:0,errors:0,aiSkipped:true})}));
 await page.route("**/api/admin/legal/changes",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,changes:[]})}));
 await page.route("**/api/admin/legal/source-candidates",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,configured:false,state:null,candidates:[]})}));
 await page.route("**/api/legal/coverage",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,coverage:{monitoredSources:12,countriesWithSources:8,verifiedVisaRules:2,verifiedApplicationRoutes:1,verifiedConsularOffices:1,changesAwaitingReview:0,sourcesAwaitingVerification:2,publishedUpdates:3},globalReferenceSources:{links:20,countries:10},globalReferenceSync:{totalDestinations:199,nextIndex:10,cycleFailedCount:0,lastSyncAt:"2026-12-26"},sourceCapture:{sourcesWithSnapshots:1,snapshots:1,sourcesAwaitingInitialCapture:11}})}));

 const response=await page.goto(baseURL+"admin/",{waitUntil:"domcontentloaded"});assert.ok(response?.ok(),"Admin page should load");
 await page.locator('input[name="email"]').fill(user.email);await page.locator('input[name="password"]').fill("example-password-not-real");
 await page.locator('#loginForm button[type="submit"]').click();
 await page.waitForFunction(()=>!document.querySelector("#dashboard")?.hidden);
 await page.waitForFunction(()=>{const value=document.querySelector("#notice")?.textContent||"";return value!==""&&!value.includes("Loading secure admin data");});
 const dashboardStatus=await page.locator("#notice").textContent();console.log("Admin dashboard load status:",dashboardStatus,"page errors:",errors);assert.ok(dashboardStatus.includes("Data refreshed from the production API."),"Admin dashboard API load failed: "+dashboardStatus);
 assert.equal(await page.locator("#metricUsers").textContent(),"5");
 assert.equal(await page.locator("html").getAttribute("data-theme"),"dark","Saved dark theme should be applied to the document");
 assert.equal(await page.locator("#metricClicks").textContent(),"12");
 assert.equal(await page.locator("#reportTable tbody tr").count(),1,"Daily report should render persisted D1 series");
 await page.locator("#reportGroup").selectOption("weekly");await page.locator("#loadReport").click();await page.waitForFunction(()=>document.querySelector("#reportSummary")?.textContent.includes("weekly"));
 await page.locator("#reportGroup").selectOption("monthly");await page.locator("#loadReport").click();await page.waitForFunction(()=>document.querySelector("#reportSummary")?.textContent.includes("monthly"));
 const downloadPromise=page.waitForEvent("download");await page.locator("#exportExcel").click();const workbook=await downloadPromise;assert.match(workbook.suggestedFilename(),/\.xlsx$/,"Excel export should create a modern XLSX workbook");const workbookPath=await workbook.path();assert.equal(readFileSync(workbookPath).subarray(0,4).toString("hex"),"504b0304","XLSX download must be a valid ZIP/Open XML package");
 await page.evaluate(()=>{window.print=()=>{window.__fsgPrintCalled=true}});await page.locator("#exportPdf").click();assert.equal(await page.evaluate(()=>window.__fsgPrintCalled),true,"PDF action should open the browser print/save-to-PDF dialog");assert.equal(await page.locator("#view-overview").evaluate(el=>el.classList.contains("print-active")),true);

 await page.locator('[data-detail-metric="trips"]').click();await page.waitForFunction(()=>document.querySelector("#detailSummary")?.textContent.includes("saved trips"));assert.equal(await page.locator("#metricDetailsTable tbody tr").count(),1,"KPI click should load the underlying trip detail record");
 await page.locator("#detailSearch").fill("Kyoto");await page.locator("#loadDetails").click();await page.waitForFunction(()=>document.querySelector("#metricDetailsTable tbody tr")?.textContent.includes("Kyoto"));
 await page.locator('[data-view="users"]').click();assert.equal(await page.locator("#usersTable tbody tr").count(),1);
 await page.locator("#userSearch").fill("traveler");await page.locator("#userSearch").dispatchEvent("change");await page.waitForFunction(()=>document.querySelector("#usersPageInfo")?.textContent.includes("1 users"));assert.equal(await page.locator("#usersTable tbody tr").count(),1);assert.equal(await page.locator("#usersNext").isDisabled(),true);
 await page.locator('[data-view="activity"]').click();assert.equal(await page.locator("#auditTable tbody tr").count(),1);assert.equal(await page.locator("#auditNext").isDisabled(),true);
 await page.locator('[data-view="notifications"]').click();assert.equal(await page.locator("#notificationList .notice-item").count(),1);
 await page.locator('[data-view="settings"]').click();assert.equal(await page.locator('#settingsForm button[type="submit"]').isDisabled(),true,"Non-super-admin must not edit global settings");
 await page.locator('[data-view="sources"]').click();assert.equal(await page.locator("#fsg-admin-content").count(),1);assert.equal(await page.locator("#fsg-admin-source-load").count(),1,"Official source manager should be integrated");
 await page.locator("#fsg-admin-source-load").click();await page.waitForFunction(()=>document.querySelector("#fsg-admin-coverage-summary")?.textContent.includes("Verified visa rules: 2"));
 assert.equal(await page.locator("#fsg-admin-source-capture").count(),1,"Administrator must be able to capture due official source content on demand");
 await page.locator("#fsg-admin-source-capture").click();await page.waitForFunction(()=>document.querySelector("#fsg-admin-source-status")?.textContent.includes("captured 1"));
 await page.getByRole("button",{name:"View captured source content"}).click();
 await page.waitForFunction(()=>document.querySelector("#fsg-admin-source-list")?.textContent.includes("Official immigration source content excerpt for review."));
 assert.equal(await page.locator("#fsg-admin-visa-load").count(),1,"Visa rule registry should be integrated");
 assert.equal(await page.locator("#fsg-admin-app-reload").count(),1,"Visa application routes and consular office management should be integrated");

 assert.deepEqual(errors,[],"Admin dashboard should not throw browser errors");
 console.log("Step 5.3 admin browser smoke passed: sign-in, dashboard data, user filtering, audit, notifications and role-gated settings.");
}finally{await page.close();await browser.close();}
