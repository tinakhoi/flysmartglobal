-- AI-assisted legal-change analysis with immutable source snapshots.
-- AI output is advisory only; publication remains behind administrator review.
CREATE TABLE IF NOT EXISTS legal_source_snapshots (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES legal_sources(id),
  content_hash TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  content_text TEXT NOT NULL,
  UNIQUE(source_id,content_hash)
);
CREATE INDEX IF NOT EXISTS idx_legal_snapshots_latest ON legal_source_snapshots(source_id,fetched_at DESC);

ALTER TABLE legal_source_changes ADD COLUMN ai_status TEXT NOT NULL DEFAULT 'not_run'
  CHECK(ai_status IN ('not_run','analyzed','unavailable','failed','queued_limit','missing_baseline'));
ALTER TABLE legal_source_changes ADD COLUMN ai_model TEXT;
ALTER TABLE legal_source_changes ADD COLUMN ai_analyzed_at TEXT;
ALTER TABLE legal_source_changes ADD COLUMN ai_analysis_json TEXT;
