-- Scheduled global travel and immigration news discovery state.
CREATE TABLE IF NOT EXISTS global_news_discovery_state (
  id TEXT PRIMARY KEY,
  last_run_at TEXT,
  last_success_at TEXT,
  next_attempt_at TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  last_http_status INTEGER,
  last_error TEXT,
  last_result_count INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO global_news_discovery_state(id) VALUES('global-travel-news');
