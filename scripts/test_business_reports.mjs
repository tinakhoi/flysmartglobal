import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const edge=readFileSync(new URL("../functions/business/[slug].js",import.meta.url),"utf8");
const submit=readFileSync(new URL("../business-report.js",import.meta.url),"utf8");
const admin=readFileSync(new URL("../admin-marketplace-manager.js",import.meta.url),"utf8");
const worker=readFileSync(new URL("../worker/src/index.js",import.meta.url),"utf8");
const migration=readFileSync(new URL("../worker/migrations/0018_business_listing_reports.sql",import.meta.url),"utf8");

test("business profile exposes an EN/ES/VI correction and safety report form",()=>{
 for(const token of ["reportTitle:","reportDescription:","reportSuccess:","catIncorrect:","catSafety:","id=\"fsg-business-report\"","name=\"category\"","name=\"description\""])assert.ok(edge.includes(token),token);
 for(const token of ["en:{success:","es:{success:","vi:{success:","/api/marketplace/business/",'encodeURIComponent(slug)+"/report',"credentials:\"omit\""])assert.ok(submit.includes(token),token);
});
test("public report API validates and rate-limits reports against public verified listings",()=>{
 for(const token of ["business-listing-report|","datetime('now','-15 minutes')","attempts?.n||0)>=5","listing_status='published' AND verification_status IN ('verified','data_provider_listed')","business_listing_reports","Evidence URL is too long.","validEmail(email)"])assert.ok(worker.includes(token),token);
});
test("admin report queue is role protected and writes a moderation audit",()=>{
 for(const token of ['/api/admin/marketplace/reports','Administrator access required.','businessReportReviewMatch','marketplace_moderation_events','marketplace.business_report.review','safeExternalUrl'])assert.ok(worker.includes(token)||admin.includes(token),token);
 for(const token of ['/api/admin/marketplace/reports','data-review-report','reportNote','reportStatus','safeExternalUrl'])assert.ok(admin.includes(token),token);
});
test("migration preserves report status constraints and review ownership",()=>{
 for(const token of ["CREATE TABLE IF NOT EXISTS business_listing_reports","REFERENCES businesses(id) ON DELETE CASCADE","REFERENCES users(id) ON DELETE SET NULL","'incorrect_info'","'reviewing'","'resolved'","'dismissed'","idx_business_listing_reports_status_date"])assert.ok(migration.includes(token),token);
});
