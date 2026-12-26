-- Persist public global-search requests and their original provider results.
CREATE TABLE IF NOT EXISTS global_search_queries (
  id TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  country_code TEXT,
  passport_country_code TEXT,
  traveler_profile TEXT,
  topic TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  provider TEXT NOT NULL DEFAULT 'Brave Search',
  status TEXT NOT NULL CHECK(status IN ('pending','success','provider_error','not_configured','empty')),
  result_count INTEGER NOT NULL DEFAULT 0,
  requester_hash TEXT,
  searched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_global_search_queries_date ON global_search_queries(searched_at DESC);
CREATE TABLE IF NOT EXISTS global_search_results (
  id TEXT PRIMARY KEY,
  query_id TEXT NOT NULL REFERENCES global_search_queries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  domain TEXT NOT NULL,
  snippet TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  provider TEXT NOT NULL,
  is_official_verified INTEGER NOT NULL DEFAULT 0 CHECK(is_official_verified IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(query_id,url)
);
CREATE INDEX IF NOT EXISTS idx_global_search_results_query ON global_search_results(query_id);
