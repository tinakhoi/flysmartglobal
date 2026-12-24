-- Account security: single-use email verification and password reset tokens.
ALTER TABLE users ADD COLUMN email_verified_at TEXT;

-- Preserve access for accounts created before email verification was introduced.
UPDATE users SET email_verified_at=created_at WHERE email_verified_at IS NULL;

CREATE TABLE IF NOT EXISTS account_action_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','reset_password')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_account_action_tokens_user_purpose
  ON account_action_tokens(user_id,purpose,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_action_tokens_expiry
  ON account_action_tokens(expires_at);
