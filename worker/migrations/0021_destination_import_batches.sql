-- Track destination import batches and retain safe rollback provenance.
CREATE TABLE IF NOT EXISTS destination_import_batches (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  source_url TEXT NOT NULL,
  license TEXT NOT NULL,
  attribution_text TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  country_codes_json TEXT NOT NULL DEFAULT '[]',
  manifest_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'applied' CHECK(status IN ('applied','rollback_blocked','rolled_back')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  rolled_back_at TEXT
);
ALTER TABLE destinations ADD COLUMN import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL;
ALTER TABLE destination_translations ADD COLUMN import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_destinations_import_batch ON destinations(import_batch_id,status);
CREATE INDEX IF NOT EXISTS idx_destination_translations_import_batch ON destination_translations(import_batch_id,destination_id);
