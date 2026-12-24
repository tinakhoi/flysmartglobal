PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS support_ticket_sequence (
  id INTEGER PRIMARY KEY CHECK(id=1),
  next_value INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO support_ticket_sequence(id,next_value) VALUES(1,0);
CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','es','vi')),
  phone TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK(category IN ('general','booking','complaint','partnership','press','privacy')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting_customer','resolved','closed','spam')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  admin_email_status TEXT NOT NULL DEFAULT 'not_configured',
  customer_email_status TEXT NOT NULL DEFAULT 'not_configured',
  assigned_to TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status_date ON support_tickets(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_email_date ON support_tickets(customer_email,created_at DESC);
CREATE TABLE IF NOT EXISTS support_ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK(sender_type IN ('customer','admin','system')),
  sender_user_id TEXT REFERENCES users(id),
  message TEXT NOT NULL,
  email_status TEXT NOT NULL DEFAULT 'not_sent',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_date ON support_ticket_messages(ticket_id,created_at);
CREATE TABLE IF NOT EXISTS support_ticket_attachments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket ON support_ticket_attachments(ticket_id);
