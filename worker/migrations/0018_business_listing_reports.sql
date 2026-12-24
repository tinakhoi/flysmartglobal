-- Public correction and safety reports for source-verified business directory listings.
CREATE TABLE IF NOT EXISTS business_listing_reports (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK(category IN ('incorrect_info','closed','duplicate','fraud','safety','other')),
  description TEXT NOT NULL CHECK(length(description) BETWEEN 10 AND 3000),
  evidence_url TEXT,
  reporter_email TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','dismissed')),
  admin_note TEXT,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_business_listing_reports_status_date
  ON business_listing_reports(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_business_listing_reports_business
  ON business_listing_reports(business_id,created_at DESC);
