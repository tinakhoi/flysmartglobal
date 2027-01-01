-- Minimal traveler context, encrypted by the Worker before persistence.
-- Keep one profile per account; deleting the user cascades this row.
CREATE TABLE IF NOT EXISTS traveler_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  encrypted_profile TEXT NOT NULL,
  iv TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
