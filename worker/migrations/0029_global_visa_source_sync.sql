-- Step 5.1: cursor for incremental import of government / IGO primary-source links
-- from the 199 x 199 TravelRequirements.info reference catalogue.
-- Imported links remain needs_recheck; no legal rule is auto-verified.
CREATE TABLE IF NOT EXISTS visa_reference_sync_state (
  sync_key TEXT PRIMARY KEY,
  next_index INTEGER NOT NULL DEFAULT 0,
  total_destinations INTEGER NOT NULL DEFAULT 0,
  last_sync_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO visa_reference_sync_state (sync_key,next_index,total_destinations)
VALUES ('travelrequirements-primary-sources',0,0);
CREATE INDEX IF NOT EXISTS idx_legal_sources_global_reference_country
ON legal_sources(country_code,active,topic)
WHERE id LIKE 'global-tr-%';
