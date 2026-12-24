-- Central registry for partner-issued affiliate tracking URLs.
-- Links remain pending until an administrator verifies the actual partner-issued URL.
CREATE TABLE IF NOT EXISTS affiliate_links (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('flights','hotels','cars','transfers','tours','esim','insurance','other')),
  destination_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','paused')),
  verification_note TEXT,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  verified_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_affiliate_links_status ON affiliate_links(status, updated_at DESC);
ALTER TABLE affiliate_clicks ADD COLUMN link_slug TEXT;
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_link_date ON affiliate_clicks(link_slug, clicked_at DESC);
