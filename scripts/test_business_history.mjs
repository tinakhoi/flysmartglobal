import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const migration=readFileSync(new URL("../worker/migrations/0020_business_listing_history.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../worker/src/index.js",import.meta.url),"utf8");
const edge=readFileSync(new URL("../functions/business/[slug].js",import.meta.url),"utf8");

test("listing history triggers record only generic public change types",()=>{
 for(const token of ["CREATE TABLE IF NOT EXISTS business_listing_history","trg_business_history_status","trg_business_history_translation_update","trg_business_history_location_update","trg_business_history_service_update","trg_business_history_contact_insert","trg_business_history_hours_update","trg_business_history_media_update","trg_business_history_offer_update","visibility IN ('public','internal')"])assert.ok(migration.includes(token),token);
 assert.doesNotMatch(migration,/email|phone_number|admin_note|description_text/);
});
test("public business API reads only public listing history",()=>{
 assert.match(worker,/business_listing_history WHERE business_id=\? AND visibility='public' ORDER BY created_at DESC LIMIT 20/);
 assert.match(worker,/history:history\.results/);
});
test("public profile localizes history events without exposing actor or private details",()=>{
 for(const token of ['history:"Listing history"','history:"Historial del anuncio"','history:"Lịch sử danh sách"','source_refreshed:','profile_updated:','location_updated:','section(t.history'])assert.ok(edge.includes(token),token);
 assert.doesNotMatch(edge,/actor_user_id|admin_note/);
});
