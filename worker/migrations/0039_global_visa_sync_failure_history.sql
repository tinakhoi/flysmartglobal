-- Durable, country-level diagnostics for global visa reference source synchronization.
-- These records describe ingestion failures only; they are not legal-rule verification results.
CREATE TABLE IF NOT EXISTS visa_reference_sync_failures (
  id TEXT PRIMARY KEY,
  sync_key TEXT NOT NULL,
  country_code TEXT NOT NULL,
  source_url TEXT NOT NULL,
  http_status INTEGER,
  error_code TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  resolved_at TEXT,
  UNIQUE(sync_key, country_code, source_url)
);

CREATE INDEX IF NOT EXISTS idx_visa_reference_sync_failures_open
  ON visa_reference_sync_failures(sync_key, resolved_at, last_seen_at);

CREATE INDEX IF NOT EXISTS idx_visa_reference_sync_failures_country
  ON visa_reference_sync_failures(country_code, last_seen_at);
