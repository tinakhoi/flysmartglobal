-- Ownership claims for public directory listings. Approval assigns only unowned listings and sends them back through partner review.
CREATE TABLE IF NOT EXISTS business_claim_requests (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  claimant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_application_id TEXT NOT NULL REFERENCES partner_applications(id) ON DELETE RESTRICT,
  evidence_url TEXT NOT NULL CHECK(length(evidence_url)<=500),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 20 AND 3000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewing','approved','rejected')),
  admin_note TEXT,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_claim_active_unique
  ON business_claim_requests(business_id) WHERE status IN ('pending','reviewing');
CREATE INDEX IF NOT EXISTS idx_business_claim_claimant_date
  ON business_claim_requests(claimant_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_business_claim_status_date
  ON business_claim_requests(status,created_at DESC);
