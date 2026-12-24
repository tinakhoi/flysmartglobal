-- Private partner verification documents. Object bytes live in a private R2 bucket; only metadata is stored in D1.
CREATE TABLE IF NOT EXISTS partner_verification_documents (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  uploaded_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  document_type TEXT NOT NULL CHECK(document_type IN ('business_registration','operating_license','insurance_certificate','tax_registration')),
  original_filename TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK(mime_type IN ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 8388608),
  sha256 TEXT NOT NULL,
  scan_status TEXT NOT NULL CHECK(scan_status IN ('clean','rejected','quarantined')),
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','approved','rejected')),
  review_note TEXT,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_verification_docs_business ON partner_verification_documents(business_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_verification_docs_review ON partner_verification_documents(review_status,scan_status,created_at DESC);
