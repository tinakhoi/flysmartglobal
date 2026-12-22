
CREATE TABLE IF NOT EXISTS trusted_contacts (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(owner_id <> contact_user_id),
  UNIQUE(owner_id, contact_user_id)
);
CREATE INDEX IF NOT EXISTS idx_contacts_owner_status ON trusted_contacts(owner_id,status);
CREATE INDEX IF NOT EXISTS idx_contacts_target_status ON trusted_contacts(contact_user_id,status);

CREATE TABLE IF NOT EXISTS live_shares (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  stopped_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_live_shares_owner_active ON live_shares(owner_id,active);

CREATE TABLE IF NOT EXISTS live_locations (
  share_id TEXT PRIMARY KEY REFERENCES live_shares(id) ON DELETE CASCADE,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  accuracy REAL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
