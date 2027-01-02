import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const baseURL = process.env.RESPONSIVE_BASE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));

try {
  const response = await page.goto(baseURL, { waitUntil: "domcontentloaded", timeout: 45000 });
  assert.ok(response?.ok(), "Homepage must load");
  await page.waitForFunction(() => !!window.FSGTravelSafeOffline && !!window.FSGTravelSafeOfflineUI && !!window.FSGTravelSafePackDownloads);
  await page.evaluate(async () => {
    const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const publicBytes = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
    const publicKey = btoa(Array.from(publicBytes, byte => String.fromCharCode(byte)).join(""));
    window.FSG_TRAVEL_SAFE_TRUSTED_KEYS = { "ci-ephemeral-test-key": publicKey };
    window.__fsgTravelSafeTestPrivateKey = pair.privateKey;
    const originalInstallPack = window.FSGTravelSafeOffline.installPack.bind(window.FSGTravelSafeOffline);
    window.__fsgTravelSafeOriginalInstallPack = originalInstallPack;
    window.FSGTravelSafeOffline.installPack = async pack => {
      const unsignedManifest = { ...pack.manifest };
      delete unsignedManifest.signature;
      const signature = await crypto.subtle.sign(
        { name: "Ed25519" }, window.__fsgTravelSafeTestPrivateKey,
        new TextEncoder().encode(JSON.stringify(unsignedManifest))
      );
      const value = btoa(Array.from(new Uint8Array(signature), byte => String.fromCharCode(byte)).join(""));
      return originalInstallPack({
        ...pack,
        manifest: { ...unsignedManifest, signature: { algorithm: "Ed25519", key_id: "ci-ephemeral-test-key", value } }
      });
    };
  });
  const unsignedPackRejected = await page.evaluate(async () => {
    const places = [];
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(places)));
    const places_sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const pack = { manifest: {
      schema_version: 1, id: "unsigned-test", version: "1", scope: "global",
      source_registry_version: "test", license_registry_version: "test",
      created_at: "2026-12-31T00:00:00Z", updated_at: "2026-12-31T00:00:00Z",
      language: "en", places_sha256, attributions: ["CI fixture"]
    }, places };
    try { await window.__fsgTravelSafeOriginalInstallPack(pack); return false; }
    catch (error) { return error.message.includes("Ed25519 publisher signature"); }
  });
  assert.equal(unsignedPackRejected, true, "Unsigned packs must be rejected even when their SHA-256 checksum is valid.");
  const signatureForgeryChecks = await page.evaluate(async () => {
    const places = [];
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(places)));
    const places_sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const manifest = {
      schema_version: 1, id: "signature-hardening-test", version: "1", scope: "global",
      source_registry_version: "test", license_registry_version: "test",
      created_at: "2026-12-31T00:00:00Z", updated_at: "2026-12-31T00:00:00Z",
      language: "en", places_sha256, attributions: ["CI fixture"]
    };
    const sign = async (keyId, value) => {
      const signature = await crypto.subtle.sign(
        { name: "Ed25519" }, window.__fsgTravelSafeTestPrivateKey,
        new TextEncoder().encode(JSON.stringify(value))
      );
      return {
        ...value,
        signature: {
          algorithm: "Ed25519",
          key_id: keyId,
          value: btoa(Array.from(new Uint8Array(signature), byte => String.fromCharCode(byte)).join(""))
        }
      };
    };
    const signedManifest = await sign("ci-ephemeral-test-key", manifest);
    let tamperedManifestRejected = false;
    try {
      await window.__fsgTravelSafeOriginalInstallPack({
        manifest: { ...signedManifest, version: "2" }, places
      });
    } catch (error) {
      tamperedManifestRejected = error.message.includes("signature verification failed");
    }
    const untrustedManifest = await sign("untrusted-ci-key", manifest);
    let untrustedKeyRejected = false;
    try {
      await window.__fsgTravelSafeOriginalInstallPack({ manifest: untrustedManifest, places });
    } catch (error) {
      untrustedKeyRejected = error.message.includes("publisher key is not trusted");
    }
    return { tamperedManifestRejected, untrustedKeyRejected };
  });
  assert.equal(signatureForgeryChecks.tamperedManifestRejected, true,
    "A manifest modified after signing must be rejected.");
  assert.equal(signatureForgeryChecks.untrustedKeyRejected, true,
    "A valid signature from a key absent from the trusted-key registry must be rejected.");
  const catalogue = await page.evaluate(() => window.FSGTravelSafePackDownloads.loadCatalog());
  assert.deepEqual(catalogue.packs,[],"No unreviewed or synthetic data may appear in the public pack catalogue.");
  await page.route("**/travel-safe/packs/test-catalog.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({schema_version:1,packs:[{id:"duplicate",version:"1",url:"/travel-safe/packs/a.json",sha256:"a".repeat(64),size_bytes:10},{id:"duplicate",version:"2",url:"/travel-safe/packs/b.json",sha256:"b".repeat(64),size_bytes:10}]})}));
  const duplicateCatalogueRejected=await page.evaluate(async()=>{try{await window.FSGTravelSafePackDownloads.loadCatalog("/travel-safe/packs/test-catalog.json");return false;}catch(error){return error.message.includes("duplicate package ID");}});
  assert.equal(duplicateCatalogueRejected,true,"Catalogue must reject duplicate package IDs before download.");
  await page.route("**/travel-safe/packs/test-catalog.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({schema_version:1,packs:[{id:"bad-version",version:" ",url:"/travel-safe/packs/a.json",sha256:"a".repeat(64),size_bytes:10}]})}));
  const blankVersionRejected=await page.evaluate(async()=>{try{await window.FSGTravelSafePackDownloads.loadCatalog("/travel-safe/packs/test-catalog.json");return false;}catch(error){return error.message.includes("incomplete");}});
  assert.equal(blankVersionRejected,true,"Catalogue must reject blank package versions.");
  await page.route("**/travel-safe/packs/redirect-catalog.json",route=>route.fulfill({status:302,headers:{location:"https://example.com/untrusted-catalog.json"}}));
  const crossOriginRedirectRejected=await page.evaluate(async()=>{try{await window.FSGTravelSafePackDownloads.loadCatalog("/travel-safe/packs/redirect-catalog.json");return false;}catch{return true;}});
  assert.equal(crossOriginRedirectRejected,true,"Catalogue fetch must reject redirects instead of following an untrusted origin.");
  const credentialedCatalogRejected=await page.evaluate(async()=>{try{await window.FSGTravelSafePackDownloads.loadCatalog("http://user:pass@"+location.host+"/travel-safe/packs/catalog.json");return false;}catch{return true;}});
  assert.equal(credentialedCatalogRejected,true,"Catalogue URL must reject embedded credentials.");
  await page.route("**/travel-safe/packs/credentialed-catalog.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({schema_version:1,packs:[{id:"credentialed",version:"1",url:"http://user:pass@"+new URL(baseURL).host+"/travel-safe/packs/a.json",sha256:"a".repeat(64),size_bytes:10}]})}));
  const credentialedEntryRejected=await page.evaluate(async()=>{try{await window.FSGTravelSafePackDownloads.loadCatalog("/travel-safe/packs/credentialed-catalog.json");return false;}catch(error){return error.message.includes("trusted same-origin");}});
  assert.equal(credentialedEntryRejected,true,"Catalogue must reject pack URLs containing embedded credentials.");
  await page.unroute("**/travel-safe/packs/redirect-catalog.json");
  await page.evaluate(async () => {
    const checksum = async value => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value)))), byte => byte.toString(16).padStart(2, "0")).join("");
    const places = [
      { id:"mx-hospital-1",name:"Hospital General de México",names:["Hospital General","General Hospital"],category:"hospital",latitude:19.4136,longitude:-99.1533,country_code:"MX",country:"Mexico",city:"Mexico City",address:"Dr. Balmis 148",source_id:"test-official-directory",source_url:"https://example.invalid/source",license_id:"test-fixture-only",verification_status:"source_reported" },
      { id:"mx-market-1",name:"Mercado de Medellín",names:["Medellin Market","Mercado Medellin"],category:"food_market",latitude:19.4064,longitude:-99.1587,country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"test-open-data",source_url:"https://example.invalid/market",license_id:"test-fixture-only",verification_status:"unverified" },
      { id:"mx-grocery-1",name:"Supermercado Central",category:"supermarket",latitude:19.42,longitude:-99.14,country_code:"MX",country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"test-open-data",source_url:"https://example.invalid/grocery",license_id:"test-fixture-only",verification_status:"unverified" }
    ];
    await window.FSGTravelSafeOffline.installPack({
      manifest:{schema_version:1,id:"fixture-mx-cdmx",version:"1.0.0",scope:"destination",country_code:"MX",region:"Mexico City",source_registry_version:"fixture-1",license_registry_version:"fixture-1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",places_sha256:await checksum(places),attributions:["Synthetic test fixtures only; never production data."]},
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
  const checksumRejected = await page.evaluate(async () => {
    const places=[{id:"tampered",name:"Tampered",category:"hospital",latitude:0,longitude:0,source_id:"fixture",source_url:"https://example.invalid",license_id:"fixture",verification_status:"source_reported"}];
    try { await window.FSGTravelSafeOffline.installPack({manifest:{schema_version:1,id:"tampered",version:"1",scope:"destination",source_registry_version:"1",license_registry_version:"1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",places_sha256:"0".repeat(64),attributions:["fixture"]},places}); return false; }
    catch { return true; }
  });
  assert.equal(checksumRejected,true,"Checksum mismatch must reject a corrupted pack before install");
  const rejected = await page.evaluate(async () => {
    try {
      await window.FSGTravelSafeOffline.installPack({manifest:{schema_version:1,id:"bad",version:"1",scope:"destination"},places:[{id:"bad"}]});
      return false;
    } catch { return true; }
  });
  assert.equal(rejected,true,"Untraceable or incomplete package must be rejected");
  const destinationScopeRejected = await page.evaluate(async () => {
    const places=[{id:"scope-place",name:"Scope Place",category:"hospital",latitude:19.4,longitude:-99.1,country_code:"MX",source_id:"fixture",source_url:"https://example.invalid",license_id:"fixture",verification_status:"source_reported"}];
    const checksum=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value)))),byte=>byte.toString(16).padStart(2,"0")).join("");
    const base={schema_version:1,id:"scope-test",version:"1",scope:"destination",source_registry_version:"1",license_registry_version:"1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",places_sha256:await checksum(places),attributions:["fixture"]};
    let missingCountry=false, mismatchedCountry=false;
    try { await window.FSGTravelSafeOffline.installPack({manifest:base,places}); } catch { missingCountry=true; }
    try { await window.FSGTravelSafeOffline.installPack({manifest:{...base,country_code:"US"},places}); } catch { mismatchedCountry=true; }
    return {missingCountry,mismatchedCountry};
  });
  assert.equal(destinationScopeRejected.missingCountry,true,"Destination packs without a declared country must be rejected");
  assert.equal(destinationScopeRejected.mismatchedCountry,true,"Destination packs containing places outside their declared country must be rejected");
  const oldVersion = await page.evaluate(async () => window.FSGTravelSafeOffline.listPacks());
  await page.evaluate(async () => {
    const places=[{id:"mx-hospital-2",name:"Hospital de Prueba",category:"hospital",latitude:19.4,longitude:-99.1,country_code:"MX",country:"Mexico",city:"Mexico City",source_id:"fixture",source_url:"https://example.invalid",license_id:"fixture",verification_status:"source_reported"}];
    const places_sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(places)))),byte=>byte.toString(16).padStart(2,"0")).join("");
    await window.FSGTravelSafeOffline.installPack({
      manifest:{schema_version:1,id:"fixture-mx-cdmx",version:"1.1.0",scope:"destination",country_code:"MX",region:"Mexico City",source_registry_version:"fixture-1",license_registry_version:"fixture-1",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T01:00:00Z",language:"en",places_sha256,attributions:["Synthetic test fixtures only; never production data."]},
      places
    });
  });
  const replaced = await page.evaluate(async () => ({packs:await window.FSGTravelSafeOffline.listPacks(),places:await window.FSGTravelSafeOffline.search("Hospital de Prueba")}));
  assert.equal(oldVersion.length,1);
  assert.equal(replaced.packs[0].version,"1.1.0");
  assert.equal(replaced.places.length,1,"Pack update must replace old records, not duplicate them");
  await page.evaluate(async () => window.FSGTravelSafeOffline.removePack("fixture-mx-cdmx"));
  const afterDelete = await page.evaluate(async () => window.FSGTravelSafeOffline.coverage());
  assert.equal(afterDelete.place_count,0,"Deleting a pack must remove its local place records");
  const downloadFixture = await page.evaluate(async () => {
    const places=[{id:"download-hospital",name:"Downloaded Hospital",category:"hospital",latitude:19.4,longitude:-99.1,country_code:"MX",source_id:"fixture",source_url:"https://example.invalid/place",license_id:"fixture",verification_status:"source_reported"}];
    const places_sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(places)))),byte=>byte.toString(16).padStart(2,"0")).join("");
    return JSON.stringify({manifest:{schema_version:1,id:"fixture-download",version:"1.0.0",scope:"destination",country_code:"MX",source_registry_version:"fixture",license_registry_version:"fixture",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",places_sha256,attributions:["Synthetic test fixture only"]},places});
  });
  const fileHash=createHash("sha256").update(downloadFixture).digest("hex");
  await page.route("**/travel-safe/packs/fixture-download.json",route=>route.fulfill({status:200,contentType:"application/json",body:downloadFixture}));
  const downloaded=await page.evaluate(async ({sha256,size_bytes})=>window.FSGTravelSafePackDownloads.download({
    id:"fixture-download",version:"1.0.0",scope:"destination",country_code:"MX",
    url:"/travel-safe/packs/fixture-download.json",sha256,size_bytes
  }),{sha256:fileHash,size_bytes:Buffer.byteLength(downloadFixture)});
  assert.equal(downloaded.installed,true,"Verified downloaded package must install");
  const downloadedSearch=await page.evaluate(()=>window.FSGTravelSafeOffline.search("Downloaded Hospital"));
  assert.equal(downloadedSearch.length,1,"Downloaded POI must be searchable offline");
  const resumeFixture = await page.evaluate(async () => {
    const places=[{id:"resume-hospital",name:"Resumed Hospital",category:"hospital",latitude:19.41,longitude:-99.12,country_code:"MX",source_id:"fixture",source_url:"https://example.invalid/resume",license_id:"fixture",verification_status:"source_reported"}];
    const places_sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(places)))),byte=>byte.toString(16).padStart(2,"0")).join("");
    return JSON.stringify({manifest:{schema_version:1,id:"fixture-resume",version:"1.0.0",scope:"destination",country_code:"MX",source_registry_version:"fixture",license_registry_version:"fixture",created_at:"2026-12-31T00:00:00Z",updated_at:"2026-12-31T00:00:00Z",language:"en",places_sha256,attributions:["Synthetic resume fixture"]},places});
  });
  const resumeHash=createHash("sha256").update(resumeFixture).digest("hex");
  const resumeSize=Buffer.byteLength(resumeFixture);
  const splitAt=Math.floor(resumeSize/2);
  let resumeRequests=0;
  await page.route("**/travel-safe/packs/fixture-resume.json",route=>{
    resumeRequests++;
    if(resumeRequests===1) return route.fulfill({status:200,headers:{etag:'"fixture-v1"',"content-type":"application/json"},body:resumeFixture.slice(0,splitAt)});
    assert.equal(route.request().headers().range,"bytes="+splitAt+"-","Resume request must use the saved byte offset");
    return route.fulfill({status:206,headers:{etag:'"fixture-v1',"content-range":`bytes ${splitAt}-${resumeSize-1}/${resumeSize}`,"content-type":"application/json"},body:resumeFixture.slice(splitAt)});
  });
  const resumeEntry={id:"fixture-resume",version:"1.0.0",url:"/travel-safe/packs/fixture-resume.json",sha256:resumeHash,size_bytes:resumeSize};
  const interrupted=await page.evaluate(async entry=>{
    try {await window.FSGTravelSafePackDownloads.download(entry);return false;}
    catch(error){return error.message.includes("incomplete");}
  },resumeEntry);
  assert.equal(interrupted,true,"Interrupted transfer must retain a resumable partial package");
  const partial=await page.evaluate(()=>window.FSGTravelSafePackDownloads.getDownloadStatus("fixture-resume"));
  assert.equal(partial.downloaded_bytes,splitAt);
  const resumed=await page.evaluate(async entry=>window.FSGTravelSafePackDownloads.download(entry),resumeEntry);
  assert.equal(resumed.installed,true,"Range-resumed package must verify and install");
  assert.equal(resumeRequests,2,"Resume must fetch only the remaining byte range");
  const resumedSearch=await page.evaluate(()=>window.FSGTravelSafeOffline.search("Resumed Hospital"));
  assert.equal(resumedSearch.length,1,"Resumed package place must be searchable offline");
  await page.evaluate(async()=>window.FSGTravelSafeOffline.removePack("fixture-resume"));
  let malformedRequests=0;
  await page.route("**/travel-safe/packs/fixture-malformed-range.json",route=>{
    malformedRequests++;
    if(malformedRequests===1) return route.fulfill({status:200,headers:{etag:'"fixture-v1"',"content-type":"application/json"},body:resumeFixture.slice(0,splitAt)});
    return route.fulfill({status:206,headers:{etag:'"fixture-v1',"content-range":`bytes ${splitAt+1}-${resumeSize-1}/${resumeSize}`,"content-type":"application/json"},body:resumeFixture.slice(splitAt)});
  });
  const malformedEntry={...resumeEntry,id:"fixture-malformed-range",url:"/travel-safe/packs/fixture-malformed-range.json"};
  const malformedInterrupted=await page.evaluate(async entry=>{
    try {await window.FSGTravelSafePackDownloads.download(entry);return false;}
    catch(error){return error.message.includes("incomplete");}
  },malformedEntry);
  assert.equal(malformedInterrupted,true,"Malformed-range fixture must first persist a partial download");
  const malformedRejected=await page.evaluate(async entry=>{
    try {await window.FSGTravelSafePackDownloads.download(entry);return false;}
    catch(error){return error.message.includes("invalid byte range");}
  },malformedEntry);
  assert.equal(malformedRejected,true,"Resume must reject a Content-Range whose start does not match the saved offset");
  const malformedPartial=await page.evaluate(()=>window.FSGTravelSafePackDownloads.getDownloadStatus("fixture-malformed-range"));
  assert.equal(malformedPartial.downloaded_bytes,splitAt,"Rejected range must preserve the valid partial bytes for a later retry");
  await page.evaluate(async()=>window.FSGTravelSafePackDownloads.cancel("fixture-malformed-range",{deletePartial:true}));
  let expiredRangeRequests=0;
  await page.route("**/travel-safe/packs/fixture-expired-range.json",route=>{
    expiredRangeRequests++;
    if(expiredRangeRequests===1) return route.fulfill({status:200,headers:{etag:'"fixture-v1"',"content-type":"application/json"},body:resumeFixture.slice(0,splitAt)});
    return route.fulfill({status:416,headers:{"content-range":`bytes */${resumeSize}`}});
  });
  const expiredEntry={...resumeEntry,id:"fixture-expired-range",url:"/travel-safe/packs/fixture-expired-range.json"};
  await page.evaluate(async entry=>{try{await window.FSGTravelSafePackDownloads.download(entry);}catch(error){if(!error.message.includes("incomplete"))throw error;}},expiredEntry);
  await page.evaluate(async entry=>{try{await window.FSGTravelSafePackDownloads.download(entry);}catch(error){if(!error.message.includes("range is no longer available"))throw error;}},expiredEntry);
  const expiredState=await page.evaluate(()=>window.FSGTravelSafePackDownloads.getDownloadStatus("fixture-expired-range"));
  assert.equal(expiredState,undefined,"An expired HTTP byte range must clear unusable partial state");
  const mismatch=await page.evaluate(async ({size_bytes})=>{
    try {
      await window.FSGTravelSafePackDownloads.download({id:"fixture-bad-download",version:"1.0.0",url:"/travel-safe/packs/fixture-download.json",sha256:"0".repeat(64),size_bytes});
      return false;
    } catch { return true; }
  },{size_bytes:Buffer.byteLength(downloadFixture)});
  assert.equal(mismatch,true,"Pack file checksum mismatch must prevent installation");
  const badDownloadState=await page.evaluate(()=>window.FSGTravelSafePackDownloads.getDownloadStatus("fixture-bad-download"));
  assert.equal(badDownloadState,undefined,"A complete package with a bad checksum must be discarded so it can be retried from byte zero");
  await page.evaluate(async()=>window.FSGTravelSafeOffline.removePack("fixture-download"));
  assert.deepEqual(errors,[],"No browser runtime errors");
  console.log("Step 5.0 offline search smoke passed: local search, package integrity, atomic replacement, resumable download storage, download verification and delete.");
} finally {
  await browser.close();
}
