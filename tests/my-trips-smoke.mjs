import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
const remoteTrips = [
  { id: "cloud-1", client_id: "cloud-client-1", origin: "Tokyo", destination: "Osaka", start: "2027-01-10", end: "2027-01-12", notes: "Account-only trip", created_at: "2026-12-24T00:00:00Z" }
];
const deletedRemoteIds = [];
let createCount = 0;

await page.addInitScript(() => {
  if (!localStorage.getItem("fsg_my_trips_v1")) localStorage.setItem("fsg_my_trips_v1", JSON.stringify([{
    id: "local-trip-1",
    origin: "Mexico City",
    destination: "Kyoto",
    start: "2027-02-01",
    end: "2027-02-08",
    notes: "<img src=x onerror=alert(1)>",
    createdAt: "2026-12-24T00:00:00Z"
  }]));
});
await page.route("**/api/auth/me", route => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ ok: true, user: { id: "user-1", email: "traveler@example.com", role: "user" } })
}));
await page.route("**/api/visa/reports", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,reports:[]})}));
await page.route("**/api/visa/alerts", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,alerts:[]})}));

await page.route("**/api/trips", async route => {
  if (route.request().method() === "GET") {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, trips: remoteTrips }) });
    return;
  }
  if (route.request().method() === "POST") {
    const payload = route.request().postDataJSON();
    const existing = remoteTrips.find(item => item.client_id === payload.clientId);
    if (existing) {
      Object.assign(existing, payload);
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, id: existing.id, updated: true }) });
      return;
    }
    createCount++;
    const id = "cloud-local-" + createCount;
    remoteTrips.push({ ...payload, id, client_id: payload.clientId, created_at: "2026-12-24T00:00:00Z" });
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, id }) });
    return;
  }
  await route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ ok: false }) });
});
await page.route("**/api/trips/**", async route => {
  const id = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop());
  if (route.request().method() === "PUT") {
    const trip = remoteTrips.find(item => item.id === id);
    if (!trip) {
      await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ ok: false }) });
      return;
    }
    Object.assign(trip, route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, trip }) });
    return;
  }
  if (route.request().method() === "DELETE") {
    deletedRemoteIds.push(id);
    const index = remoteTrips.findIndex(item => item.id === id);
    if (index >= 0) remoteTrips.splice(index, 1);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, changed: index >= 0 }) });
    return;
  }
  await route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ ok: false }) });
});

page.on("dialog", dialog => dialog.accept());
try {
  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  assert.ok(response && response.ok(), "Homepage must load");
  await page.evaluate(() => document.getElementById("myTripsButton")?.click());
  await page.locator("#fsg-my-trips").waitFor({ state: "visible" });
  await page.locator("#fsg-trip-sync").waitFor({ state: "visible" });
  await page.locator("#fsg-trip-visa-panel").waitFor({state:"visible"});
  await page.waitForFunction(()=>document.querySelector("#fsg-trip-visa-reports")?.textContent.includes("No visa readiness reports"));
  await page.waitForFunction(()=>document.querySelector("#fsg-trip-visa-alerts")?.textContent.includes("No new official immigration alerts"));


  const localCard = page.locator(".fsg-trip-card").filter({ hasText: "Kyoto" });
  await localCard.waitFor({ state: "visible" });
  assert.equal(await localCard.locator("img").count(), 0, "Trip notes must be rendered as text, never executable HTML");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.getElementById("myTripsButton")?.click());
  await page.locator(".fsg-trip-card").filter({ hasText: "Kyoto" }).waitFor({ state: "visible" });
  assert.equal(await page.locator(".fsg-trip-card").count(), 1, "Local trips must survive a page reload");

  // Invalid date order must not create or overwrite a trip.
  await page.locator("#fsg-trip-destination").fill("Invalid date trip");
  await page.locator("#fsg-trip-start").fill("2027-02-10");
  await page.locator("#fsg-trip-end").fill("2027-02-09");
  await page.locator("#fsg-trip-form").evaluate(form => form.requestSubmit());
  await page.locator("#fsg-trip-status").filter({ hasText: /return date is not before|ngày trở về không trước|regreso no sea anterior/i }).waitFor({ state: "visible" });
  assert.equal(await page.locator(".fsg-trip-card").count(), 1, "Invalid dates must not be saved");

  // Sync merges account-only trips and uploads local trips exactly once.
  await page.locator("#fsg-trip-sync").click();
  await page.locator(".fsg-trip-card").filter({ hasText: "Osaka" }).waitFor({ state: "visible" });
  assert.equal(createCount, 1, "A local trip must be uploaded once");
  assert.equal(await page.locator(".fsg-trip-card").count(), 2, "Local and account-only trips must be merged");

  // Removing locally must not issue a remote DELETE; the account copy is restored by the next sync.
  const syncedLocal = page.locator(".fsg-trip-card").filter({ hasText: "Kyoto" });
  await syncedLocal.getByRole("button", { name: "Remove on this device" }).click();
  assert.equal(deletedRemoteIds.length, 0, "Removing a local copy must not delete the account copy");
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem("fsg_my_trips_v1") || "[]").some(item => item.destination === "Kyoto"), null, { timeout: 5000 });
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("fsg_my_trips_v1"))).some(item => item.destination === "Kyoto"), false);
  await page.locator("#fsg-trip-sync").click();
  await page.locator(".fsg-trip-card").filter({ hasText: "Kyoto" }).waitFor({ state: "visible" });
  assert.equal(await page.locator(".fsg-trip-card").count(), 2, "The next sync must restore the retained account copy");
  assert.equal(createCount, 1, "Repeated sync must not create a duplicate account trip");

  // Account deletion is a separate, explicit action.
  const accountCopy = page.locator(".fsg-trip-card").filter({ hasText: "Kyoto" });
  const deleteResponse = page.waitForResponse(response => response.request().method() === "DELETE" && response.url().includes("/api/trips/cloud-local-1"));
  await accountCopy.getByRole("button", { name: "Delete from account and this device" }).click();
  const deleted = await deleteResponse;
  assert.equal(deleted.status(), 200, "Explicit account deletion must receive a successful API response");
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem("fsg_my_trips_v1") || "[]").some(item => item.destination === "Kyoto"), null, { timeout: 5000 });
  assert.deepEqual(deletedRemoteIds, ["cloud-local-1"]);
  assert.equal(remoteTrips.some(item => item.id === "cloud-local-1"), false);
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("fsg_my_trips_v1"))).some(item => item.destination === "Kyoto"), false);

  await page.waitForFunction(()=>typeof window.FSGSetLanguage==="function");
await page.evaluate(()=>window.FSGSetLanguage("vi",{navigate:false}));
  await page.locator("#fsg-trip-sync").waitFor({ state: "visible" });
  assert.equal(await page.locator("#fsg-trip-sync").textContent(), "Đồng bộ tài khoản");
  assert.equal(await page.locator(".fsg-trip-card").count(), 1, "Only the remaining account trip should stay visible");
  for (const width of [320, 360, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 844 });
    const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, body: document.body.scrollWidth, modal: Math.ceil(document.querySelector("#fsg-my-trips .fsg-trips-box").getBoundingClientRect().width) }));
    assert.ok(dimensions.document <= width && dimensions.body <= width && dimensions.modal <= width, `My Trips must fit ${width}px without horizontal overflow: ${JSON.stringify(dimensions)}`);
  }
  assert.deepEqual(pageErrors, [], "My Trips must not produce uncaught browser errors");
  console.log("My Trips browser smoke passed: local persistence, date validation, safe text rendering, merge/idempotent sync, local-only removal, explicit account deletion and Vietnamese labels.");
} finally {
  await browser.close();
}
