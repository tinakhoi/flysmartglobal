-- Step 5.0: governed source and licence registry for FLYSMART TRAVEL SAFE.
CREATE TABLE IF NOT EXISTS travel_safe_licenses (
  id TEXT PRIMARY KEY,
  license_key TEXT NOT NULL UNIQUE,
  license_name TEXT NOT NULL,
  version TEXT,
  terms_url TEXT NOT NULL,
  rights_json TEXT NOT NULL DEFAULT '{}',
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected','needs_review')),
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS travel_safe_sources (
  id TEXT PRIMARY KEY,
  source_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  homepage_url TEXT NOT NULL,
  data_type TEXT NOT NULL,
  country_scope TEXT NOT NULL DEFAULT 'global',
  license_id TEXT REFERENCES travel_safe_licenses(id) ON DELETE RESTRICT,
  source_status TEXT NOT NULL DEFAULT 'candidate' CHECK (source_status IN ('candidate','approved','suspended','rejected')),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('verified','source_reported','unverified','outdated','conflicting')),
  last_checked_at TEXT,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_travel_safe_sources_status ON travel_safe_sources(source_status, data_type);
CREATE INDEX IF NOT EXISTS idx_travel_safe_licenses_status ON travel_safe_licenses(review_status, license_key);
CREATE TABLE IF NOT EXISTS travel_safe_registry_audit (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('source','license')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  evidence_url TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_travel_safe_registry_audit_entity ON travel_safe_registry_audit(entity_type,entity_id,created_at DESC);
