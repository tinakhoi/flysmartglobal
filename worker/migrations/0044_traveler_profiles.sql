PRAGMA foreign_keys = ON;

-- One minimized Traveler Profile per account. No passport/document numbers or uploaded identity files.
CREATE TABLE IF NOT EXISTS traveler_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  profile_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(length(profile_json) <= 20000)
);
CREATE INDEX IF NOT EXISTS idx_traveler_profiles_updated ON traveler_profiles(updated_at);
