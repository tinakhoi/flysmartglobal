-- Public, privacy-minimal change history for business listing freshness and transparency.
CREATE TABLE IF NOT EXISTS business_listing_history (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('listing_created','status_changed','source_refreshed','profile_updated','location_updated','service_updated','contact_updated','hours_updated','media_updated','offer_updated')),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','internal')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_business_listing_history_public_date
  ON business_listing_history(business_id,visibility,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_business_history_insert
AFTER INSERT ON businesses
BEGIN
  INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.id,'listing_created');
END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_status
AFTER UPDATE OF listing_status,verification_status,source_checked_at ON businesses
WHEN OLD.listing_status IS NOT NEW.listing_status OR OLD.verification_status IS NOT NEW.verification_status OR OLD.source_checked_at IS NOT NEW.source_checked_at
BEGIN
  INSERT INTO business_listing_history(id,business_id,event_type)
  VALUES(lower(hex(randomblob(16))),NEW.id,CASE WHEN OLD.source_checked_at IS NOT NEW.source_checked_at THEN 'source_refreshed' ELSE 'status_changed' END);
END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_translation_insert
AFTER INSERT ON business_translations
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'profile_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_translation_update
AFTER UPDATE ON business_translations
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'profile_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_location_insert
AFTER INSERT ON business_locations
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'location_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_location_update
AFTER UPDATE ON business_locations
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'location_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_service_insert
AFTER INSERT ON business_services
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'service_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_service_update
AFTER UPDATE ON business_services
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'service_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_contact_insert
AFTER INSERT ON business_contacts WHEN NEW.is_public=1
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'contact_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_contact_update
AFTER UPDATE ON business_contacts WHEN OLD.is_public=1 OR NEW.is_public=1
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'contact_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_hours_insert
AFTER INSERT ON business_hours
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'hours_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_hours_update
AFTER UPDATE ON business_hours
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'hours_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_media_insert
AFTER INSERT ON business_media WHEN NEW.status='approved'
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'media_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_media_update
AFTER UPDATE ON business_media WHEN OLD.status='approved' OR NEW.status='approved'
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'media_updated'); END;

CREATE TRIGGER IF NOT EXISTS trg_business_history_offer_insert
AFTER INSERT ON marketplace_offers WHEN NEW.status='published'
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'offer_updated'); END;
CREATE TRIGGER IF NOT EXISTS trg_business_history_offer_update
AFTER UPDATE ON marketplace_offers WHEN OLD.status='published' OR NEW.status='published'
BEGIN INSERT INTO business_listing_history(id,business_id,event_type) VALUES(lower(hex(randomblob(16))),NEW.business_id,'offer_updated'); END;
