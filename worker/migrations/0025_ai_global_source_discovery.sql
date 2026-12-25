-- Step 5.1: AI-assisted worldwide official-source discovery candidates.
-- Search results remain untrusted and cannot enter the monitored source registry without human approval.
CREATE TABLE IF NOT EXISTS legal_source_discovery_candidates (
  id TEXT PRIMARY KEY,
  region TEXT NOT NULL,
  query_text TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  snippet TEXT NOT NULL DEFAULT '',
  discovered_at TEXT NOT NULL,
  ai_status TEXT NOT NULL DEFAULT 'not_run' CHECK(ai_status IN ('not_run','analyzed','unavailable','failed')),
  ai_model TEXT,
  ai_analysis_json TEXT,
  review_status TEXT NOT NULL DEFAULT 'needs_review' CHECK(review_status IN ('needs_review','approved','dismissed')),
  reviewed_by TEXT,
  reviewed_at TEXT,
  source_id TEXT REFERENCES legal_sources(id),
  verification_source_url TEXT
);
CREATE INDEX IF NOT EXISTS idx_legal_source_candidates_review
  ON legal_source_discovery_candidates(review_status,discovered_at DESC);

CREATE TABLE IF NOT EXISTS legal_source_discovery_state (
  id TEXT PRIMARY KEY,
  last_region_index INTEGER NOT NULL DEFAULT -1,
  last_run_at TEXT,
  last_http_status INTEGER,
  last_error TEXT
);
INSERT OR IGNORE INTO legal_source_discovery_state(id,last_region_index)
VALUES('global-official-visa-search',-1);
