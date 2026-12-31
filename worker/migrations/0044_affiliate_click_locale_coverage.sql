-- Preserve the active 15 FLYSMARTGLOBAL locales in first-party affiliate click analytics.
-- Existing click history is retained; no user or booking data is added.
CREATE TABLE affiliate_clicks_v2 (
  click_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('flights','hotels','cars','transfers','tours','esim','insurance','other')),
  language TEXT NOT NULL CHECK(language IN ('en','es','vi','de','fr','zh-cn','zh-tw','ja','ko','it','pt','ru','ar','th','id')),
  source_path TEXT NOT NULL,
  clicked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO affiliate_clicks_v2(click_id,provider,category,language,source_path,clicked_at)
SELECT click_id,provider,category,language,source_path,clicked_at FROM affiliate_clicks;
DROP TABLE affiliate_clicks;
ALTER TABLE affiliate_clicks_v2 RENAME TO affiliate_clicks;
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_provider_date ON affiliate_clicks(provider,clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_category_date ON affiliate_clicks(category,clicked_at DESC);
