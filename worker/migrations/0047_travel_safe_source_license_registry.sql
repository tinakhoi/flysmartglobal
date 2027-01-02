-- Step 5.0: governed source and licence registry for FLYSMART TRAVEL SAFE.
-- Appended after the integrated branch's existing 0041-0046 migrations to avoid
-- colliding with the Step 5.1 legal and encrypted Traveler Profile migrations.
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
  source_status TEXT NOT NULL DEFAULT 'candidate' CHECK (source_status IN ('candidate','approved','suspended','rejected','needs_review')),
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

-- Seed candidates only. They are not approved for production publication.
INSERT OR IGNORE INTO travel_safe_licenses
(id,license_key,license_name,version,terms_url,rights_json,review_status,review_note)
VALUES
('tsl-osm-odbl','odbl-1.0','Open Data Commons Open Database License','1.0','https://opendatacommons.org/licenses/odbl/1-0/','{"commercial_use":true,"storage_allowed":true,"modification_allowed":true,"redistribution_allowed":true,"attribution_required":true,"share_alike_required":true}', 'pending','Candidate record; attribution and share-alike compliance workflow must be implemented and reviewed before approval.'),
('tsl-geonames-cc-by-unspecified','cc-by-unspecified','Creative Commons Attribution (version unspecified)','unspecified','https://www.geonames.org/about.html','{"commercial_use":true,"storage_allowed":null,"modification_allowed":null,"redistribution_allowed":null,"attribution_required":true,"share_alike_required":null}', 'pending','GeoNames states Creative Commons Attribution; exact version and dataset-specific redistribution rights require review.');
INSERT OR IGNORE INTO travel_safe_sources
(id,source_key,name,homepage_url,data_type,country_scope,license_id,source_status,verification_status,review_note)
VALUES
('tss-openstreetmap','openstreetmap','OpenStreetMap planet and extracts','https://www.openstreetmap.org/','geospatial_poi','global','tsl-osm-odbl','candidate','source_reported','Candidate source only. Do not use public standard map tiles as an offline tile dataset. ODbL attribution and share-alike obligations need implementation review.'),
('tss-geonames','geonames','GeoNames geographical database','https://www.geonames.org/','populated_places','global','tsl-geonames-cc-by-unspecified','candidate','source_reported','Candidate source only. Confirm exact licence version and dataset-specific terms before redistribution.');
