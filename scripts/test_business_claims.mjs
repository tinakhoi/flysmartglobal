import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const edge=readFileSync(new URL("../functions/business/[slug].js",import.meta.url),"utf8");
const client=readFileSync(new URL("../business-claim.js",import.meta.url),"utf8");
const worker=readFileSync(new URL("../worker/src/index.js",import.meta.url),"utf8");
const partner=readFileSync(new URL("../partner-portal.js",import.meta.url),"utf8");
const admin=readFileSync(new URL("../admin-marketplace-manager.js",import.meta.url),"utf8");
const migration=readFileSync(new URL("../worker/migrations/0019_business_claim_requests.sql",import.meta.url),"utf8");

test("public business profile shows claim UI only for claimable listings",()=>{
 for(const token of ["claimTitle:","claimIntro:","Number(b.claimable)===1","id=\"fsg-business-claim\"","name=\"evidenceUrl\"","name=\"message\"","business-claim.js"])assert.ok(edge.includes(token),token);
});
test("claim client requires an active session and submits no identity documents",()=>{
 for(const token of ["/api/auth/me","/api/marketplace/business/","/claim","credentials:\"same-origin\"","evidenceUrl","message"])assert.ok(client.includes(token),token);
 assert.doesNotMatch(client,/type=["']file|passport|government ID/);
});
test("claim API requires verified-session partner eligibility and public HTTPS evidence",()=>{
 for(const token of ["Authentication required.","partner_applications WHERE applicant_user_id=? AND status='approved'","evidence.protocol!==\"https:\"","datetime('now','-1 day')","created_by_user_id","business_claim_requests"])assert.ok(worker.includes(token),token);
});
test("admin review and partner dashboard expose claim states safely",()=>{
 for(const token of ["/api/admin/marketplace/claims","businessClaimReviewMatch","claim_approved","listing_status='pending'","verification_status='pending_review'"])assert.ok(worker.includes(token),token);
 for(const token of ["data.claims","w.claims","safeExternalUrl","claimEvidence"])assert.ok(partner.includes(token),token);
 for(const token of ["/api/admin/marketplace/claims","data-review-claim","claimStatus","safeExternalUrl"])assert.ok(admin.includes(token),token);
});
test("claim schema prevents multiple active claims and retains reviewer audit ownership",()=>{
 for(const token of ["CREATE TABLE IF NOT EXISTS business_claim_requests","REFERENCES businesses(id) ON DELETE CASCADE","REFERENCES users(id) ON DELETE CASCADE","REFERENCES partner_applications(id) ON DELETE RESTRICT","idx_business_claim_active_unique","status IN ('pending','reviewing')","REFERENCES users(id) ON DELETE SET NULL"])assert.ok(migration.includes(token),token);
});
