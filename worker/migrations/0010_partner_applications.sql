-- Server-side partner applications with explicit consent and admin-only review.
CREATE TABLE IF NOT EXISTS partner_applications (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  country TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK(business_type IN ('Hotel','Airline','Tours','Car Rental','Airport Transfer','Travel Agency','Other')),
  website_url TEXT,
  message TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','es','vi')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewing','approved','declined')),
  admin_notes TEXT NOT NULL DEFAULT '',
  consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_partner_applications_status_created
  ON partner_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_applications_email_created
  ON partner_applications(email, created_at DESC);
