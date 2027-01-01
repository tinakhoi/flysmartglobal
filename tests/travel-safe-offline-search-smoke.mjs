import { chromium } from "playwright";
import assert from "node:assert/strict";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));

try {
  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  assert.ok(response?.ok(), "Homepage must load");
  await page.waitForFunction(() => !!window.FSGTravelSafeOffline && !!window.FSGTravelSafeOfflineUI);
  await page.evaluate(async () => {
    const places = [
      { id:"mx-hospital-1",name:"Hospital General de México",names:["Hospital General","General Hospital"],category:"hospital",latitude:19.4136,longitude:-99.1533,country_code:"MX",country:"Mexico",city:"Mexico City",address:"Dr. Balmis 148",source_id:"test-official-directory",source_url:"https://example.invalid/source",license_id:"test-fixture-only",verification_status:"source_reported" },
      { id:"mx-market-1",name:"Mercado de Medellín",names:["Medellin Market","Mercado Medellin"],category:"food_market",latitude:19.4064,longitude:-99.1587,country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"test-open-data",source_url:"https://example.invalid/market",license_id:"test-fixture-only",verification_status:"unverified" },
      { id:"mx-grocery-1",name:"Supermercado Central",category:"supermarket",latitude:19.42,longitude:-99.14,country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"test-open-data",source_url:"https://example.invalid/grocery",license_id:"test-fixture-only",verification_status:"unverified" }
    ];
    await window.FSGTravelSafeOffline.installPack({
      manifest:{schema_version:1,id:"fixture-mx-cdmx",version:"1.0.0",scope:"destination",country_code:"MX",region:"Mexico City",source_registry_version:"fixture-1",license_registry_version:"fixture-1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",attributions:["Synthetic test fixtures only; never production data."]},
      places
    });
  });
  const result = await page.evaluate(async () => ({
    hospital: await window.FSGTravelSafeOffline.search("hospital general",{category:"hospital"}),
    alias: await window.FSGTravelSafeOffline.search("medellin market"),
    supermarket: await window.FSGTravelSafeOffline.search("supermercado",{category:"supermarket"}),
    coverage: await window.FSGTravelSafeOffline.coverage()
  }));
  assert.equal(result.hospital.length,1,"Local search must find installed hospital record");
  assert.equal(result.alias.length,1,"Local search must match alternate names");
  assert.equal(result.supermarket.length,1,"Supermarket must be a first-class category");
  assert.equal(result.coverage.place_count,3);
  assert.deepEqual(result.coverage.countries,["MX"]);
  const rejected = await page.evaluate(async () => {
    try {
      await window.FSGTravelSafeOffline.installPack({manifest:{schema_version:1,id:"bad",version:"1",scope:"destination"},places:[{id:"bad"}]});
      return false;
    } catch { return true; }
  });
  assert.equal(rejected,true,"Untraceable or incomplete package must be rejected");
  const oldVersion = await page.evaluate(async () => window.FSGTravelSafeOffline.listPacks());
  await page.evaluate(async () => window.FSGTravelSafeOffline.installPack({
    manifest:{schema_version:1,id:"fixture-mx-cdmx",version:"1.1.0",scope:"destination",country_code:"MX",region:"Mexico City",source_registry_version:"fixture-1",license_registry_version:"fixture-1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T01:00:00Z",language:"en",attributions:["Synthetic test fixtures only; never production data."]},
    places:[{id:"mx-hospital-2",name:"Hospital de Prueba",category:"hospital",latitude:19.4,longitude:-99.1,country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"fixture",source_url:"https://example.invalid",license_id:"fixture",verification_status:"source_reported"}]
  }));
  const replaced = await page.evaluate(async () => ({packs:await window.FSGTravelSafeOffline.listPacks(),places:await window.FSGTravelSafeOffline.search("Hospital de Prueba")}));
  assert.equal(oldVersion.length,1);
  assert.equal(replaced.packs[0].version,"1.1.0");
  assert.equal(replaced.places.length,1,"Pack update must replace old records, not duplicate them");
  await page.evaluate(async () => window.FSGTravelSafeOffline.removePack("fixture-mx-cdmx"));
  const afterDelete = await page.evaluate(async () => window.FSGTravelSafeOffline.coverage());
  assert.equal(afterDelete.place_count,0,"Deleting a pack must remove its local place records");
  assert.deepEqual(errors,[],"No browser runtime errors");
  console.log("Step 5.0 offline search smoke passed: install, local alias/category search, coverage, validation, atomic replacement and delete.");
} finally {
  await browser.close();
}
