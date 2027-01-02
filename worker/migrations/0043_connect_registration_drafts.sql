-- Step 5.0.2 Phase 1: short-lived registration drafts.
-- Password material is hashed before storage; OTP values are never stored in plaintext.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS registration_drafts (
  id TEXT PRIMARY KEY REFERENCES verification_challenges(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  username TEXT NOT NULL COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_iterations INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_registration_drafts_email ON registration_drafts(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_registration_drafts_expiry ON registration_drafts(expires_at);
