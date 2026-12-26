import { chromium } from "playwright";
import assert from "node:assert/strict";
const baseURL=process.env.RESPONSIVE_BASE_URL||"http://127.0.0.1:4173/";
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
const user={id:"admin-1",email:"admin@example.test",role:"admin"};
const audit=[{id:"123e4567-e89b-42d3-a456-426614174000",action:"admin.login",target_type:"user",target_id:user.id,created_at:"2026-12-26T12:00:00Z",actor_email:user.email,details_json:"{}"}];
try{
 await page.route("**/api/auth/me",r=>r.fulfill({status:401,contentType:"application/json",body:JSON.stringify({ok:false,error:"Not signed in"})}));
 await page.route("**/api/auth/login",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,user})}));
 await page.route("**/api/admin/overview*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,users:5,trips:9,affiliateEvents:4,affiliateClicks:12,clicksByProvider:[{provider:"Partner A",category:"flights",clicks:12}],confirmedCommissions:[],affiliatePayouts:[],affiliateFinanceSnapshots:[{currency:"USD",balance_minor:1200,next_payout_minor:500,synced_at:"2026-12-26"}]})}));
 await page.route("**/api/admin/users",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,users:[{id:"u-1",email:"traveler@example.test",role:"user",status:"active",created_at:"2026-12-25"}]})}));
 await page.route("**/api/admin/audit-logs*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,logs:audit})}));
 await page.route("**/api/admin/notifications",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,notifications:audit.map(x=>({...x,is_read:0})),unread:1})}));
 await page.route("**/api/admin/settings",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,settings:{default_language:"en",theme:"system",notification_digest:"daily",report_timezone:"UTC"}})}));
 const response=await page.goto(baseURL+"admin/",{waitUntil:"domcontentloaded"});assert.ok(response?.ok(),"Admin page should load");
 await page.locator('input[name="email"]').fill(user.email);await page.locator('input[name="password"]').fill("example-password-not-real");
 await page.locator('#loginForm button[type="submit"]').click();
 await page.waitForFunction(()=>!document.querySelector("#dashboard")?.hidden);
 assert.equal(await page.locator("#metricUsers").textContent(),"5");
 assert.equal(await page.locator("#metricClicks").textContent(),"12");
 await page.locator('[data-view="users"]').click();assert.equal(await page.locator("#usersTable tbody tr").count(),1);
 await page.locator("#userSearch").fill("traveler");assert.equal(await page.locator("#usersTable tbody tr").count(),1);
 await page.locator('[data-view="activity"]').click();assert.equal(await page.locator("#auditTable tbody tr").count(),1);
 await page.locator('[data-view="notifications"]').click();assert.equal(await page.locator("#notificationList .notice-item").count(),1);
 await page.locator('[data-view="settings"]').click();assert.equal(await page.locator('#settingsForm button[type="submit"]').isDisabled(),true,"Non-super-admin must not edit global settings");
 assert.deepEqual(errors,[],"Admin dashboard should not throw browser errors");
 console.log("Step 5.3 admin browser smoke passed: sign-in, dashboard data, user filtering, audit, notifications and role-gated settings.");
}finally{await page.close();await browser.close();}
