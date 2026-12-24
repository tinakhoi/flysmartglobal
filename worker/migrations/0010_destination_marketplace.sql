-- FLYSMARTGLOBAL Destination Travel Marketplace — initial schema foundation.
-- This migration is intentionally additive. It is not applied to production by this commit.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS destinations (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES destinations(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK(kind IN ('country','region','city','neighborhood','airport','poi_area')),
  country_code TEXT NOT NULL,
  slug TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  source_name TEXT,
  source_url TEXT,
  source_checked_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(parent_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_destinations_country_kind_status
  ON destinations(country_code, kind, status);
CREATE INDEX IF NOT EXISTS idx_destinations_parent ON destinations(parent_id);
CREATE INDEX IF NOT EXISTS idx_destinations_geo
  ON destinations(latitude, longitude);

CREATE TABLE IF NOT EXISTS destination_translations (
  destination_id TEXT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK(language IN ('en','es','vi')),
  name TEXT NOT NULL,
  intro TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  content_json TEXT NOT NULL DEFAULT '{}',
  reviewed_at TEXT,
  PRIMARY KEY(destination_id, language)
);

CREATE TABLE IF NOT EXISTS service_categories (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES service_categories(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  icon_key TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS service_category_translations (
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK(language IN ('en','es','vi')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(category_id, language)
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  public_slug TEXT NOT NULL UNIQUE,
  legal_name TEXT,
  country_code TEXT NOT NULL,
  primary_destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL CHECK(source_type IN ('partner','data_provider','editorial')),
  source_name TEXT,
  source_url TEXT,
  source_checked_at TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK(verification_status IN ('unverified','pending_review','verified','data_provider_listed','rejected','expired')),
  listing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(listing_status IN ('draft','pending','published','suspended','removed')),
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_businesses_country_status
  ON businesses(country_code, listing_status, verification_status);
CREATE INDEX IF NOT EXISTS idx_businesses_destination_status
  ON businesses(primary_destination_id, listing_status);

CREATE TABLE IF NOT EXISTS business_translations (
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK(language IN ('en','es','vi')),
  display_name TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(business_id, language)
);

CREATE TABLE IF NOT EXISTS business_locations (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  address_line TEXT NOT NULL DEFAULT '',
  locality TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  postal_code TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  service_area_json TEXT NOT NULL DEFAULT '[]',
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
  source_url TEXT,
  source_checked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_business_locations_destination
  ON business_locations(destination_id, business_id);
CREATE INDEX IF NOT EXISTS idx_business_locations_geo
  ON business_locations(latitude, longitude);

CREATE TABLE IF NOT EXISTS business_contacts (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  contact_type TEXT NOT NULL CHECK(contact_type IN ('phone','email','website','whatsapp','booking_url','social')),
  contact_value TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  source_url TEXT,
  source_checked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_business_contacts_public
  ON business_contacts(business_id, is_public);

CREATE TABLE IF NOT EXISTS business_services (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','published','suspended')),
  price_amount_minor INTEGER,
  price_currency TEXT,
  price_source_url TEXT,
  price_checked_at TEXT,
  booking_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(price_amount_minor IS NULL OR price_amount_minor >= 0),
  CHECK(price_currency IS NULL OR length(price_currency)=3)
);
CREATE INDEX IF NOT EXISTS idx_business_services_category_destination
  ON business_services(category_id, destination_id, status);
CREATE INDEX IF NOT EXISTS idx_business_services_business
  ON business_services(business_id, status);

CREATE TABLE IF NOT EXISTS business_service_translations (
  service_id TEXT NOT NULL REFERENCES business_services(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK(language IN ('en','es','vi')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(service_id, language)
);

CREATE TABLE IF NOT EXISTS business_hours (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  timezone TEXT,
  hours_json TEXT NOT NULL,
  source_url TEXT,
  source_checked_at TEXT
);

CREATE TABLE IF NOT EXISTS business_media (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK(media_type IN ('logo','image','video')),
  asset_url TEXT NOT NULL,
  alt_en TEXT NOT NULL DEFAULT '',
  alt_es TEXT NOT NULL DEFAULT '',
  alt_vi TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected'))
);

CREATE TABLE IF NOT EXISTS marketplace_offers (
  id TEXT PRIMARY KEY,
  business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL,
  service_id TEXT REFERENCES business_services(id) ON DELETE SET NULL,
  destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  category_id TEXT REFERENCES service_categories(id) ON DELETE SET NULL,
  provider_name TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_es TEXT,
  title_vi TEXT,
  description_en TEXT NOT NULL DEFAULT '',
  description_es TEXT,
  description_vi TEXT,
  offer_url TEXT NOT NULL,
  terms_text TEXT NOT NULL DEFAULT '',
  discount_percent REAL,
  price_amount_minor INTEGER,
  price_currency TEXT,
  evidence_url TEXT NOT NULL,
  evidence_checked_at TEXT NOT NULL,
  valid_from TEXT,
  valid_until TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('draft','pending','published','suspended','expired')),
  sponsored INTEGER NOT NULL DEFAULT 0 CHECK(sponsored IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 100)),
  CHECK(price_amount_minor IS NULL OR price_amount_minor >= 0),
  CHECK(price_currency IS NULL OR length(price_currency)=3),
  CHECK(valid_from IS NULL OR valid_until IS NULL OR valid_from <= valid_until)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_offers_destination_dates
  ON marketplace_offers(destination_id, status, valid_from, valid_until);
CREATE INDEX IF NOT EXISTS idx_marketplace_offers_category_status
  ON marketplace_offers(category_id, status);

CREATE TABLE IF NOT EXISTS marketplace_affiliate_links (
  id TEXT PRIMARY KEY,
  business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL,
  service_id TEXT REFERENCES business_services(id) ON DELETE SET NULL,
  provider_name TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  tracking_provider TEXT,
  disclosure_required INTEGER NOT NULL DEFAULT 1 CHECK(disclosure_required IN (0,1)),
  status TEXT NOT NULL DEFAULT 'inactive' CHECK(status IN ('inactive','active','paused')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS partner_applications (
  id TEXT PRIMARY KEY,
  applicant_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  city TEXT NOT NULL,
  category_id TEXT REFERENCES service_categories(id) ON DELETE SET NULL,
  contact_person TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  website_url TEXT,
  application_json TEXT NOT NULL DEFAULT '{}',
  document_reference_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','in_review','approved','rejected','withdrawn')),
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  review_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_applications_status_date
  ON partner_applications(status, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_moderation_events (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('business','service','offer','partner_application','media')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_marketplace_moderation_entity
  ON marketplace_moderation_events(entity_type, entity_id, created_at DESC);
