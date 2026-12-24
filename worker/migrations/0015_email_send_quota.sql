-- App-level hard cap for the Resend Free tier. 70/day leaves headroom below the provider's 100/day limit.
CREATE TABLE IF NOT EXISTS email_send_usage (
  send_date TEXT PRIMARY KEY,
  send_count INTEGER NOT NULL DEFAULT 0 CHECK(send_count >= 0 AND send_count <= 70),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
