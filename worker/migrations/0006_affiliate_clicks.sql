-- Privacy-minimal outbound affiliate click events.
-- This table stores no IP address, user identity, booking reference or payment data.
-- The Worker separately uses a secret-keyed, pseudonymous rate-limit token in auth_attempts.
CREATE TABLE IF NOT EXISTS affiliate_clicks (
  click_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('flights','hotels','cars','transfers','tours','esim','insurance','other')),
  language TEXT NOT NULL CHECK(language IN ('en','es','vi')),
  source_path TEXT NOT NULL,
  clicked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_provider_date ON affiliate_clicks(provider,clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_category_date ON affiliate_clicks(category,clicked_at DESC);
