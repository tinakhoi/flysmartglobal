-- Step 5.3: admin dashboard settings and per-admin notification read state.
CREATE TABLE IF NOT EXISTS admin_system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS admin_notification_reads (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  audit_log_id TEXT NOT NULL REFERENCES audit_logs(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(user_id,audit_log_id)
);
CREATE INDEX IF NOT EXISTS idx_admin_notification_reads_user ON admin_notification_reads(user_id,read_at DESC);
