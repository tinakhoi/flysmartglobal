-- Extend support ticket categories with crypto without discarding existing tickets.
-- Child records are copied to temporary tables before rebuilding the parent table,
-- so ticket messages and binary attachments survive the category CHECK update.
CREATE TABLE support_ticket_messages_backup AS
SELECT id,ticket_id,sender_type,sender_user_id,message,email_status,created_at
FROM support_ticket_messages;

CREATE TABLE support_ticket_attachments_backup AS
SELECT id,ticket_id,file_name,mime_type,size_bytes,content,created_at
FROM support_ticket_attachments;

CREATE TABLE support_tickets_new (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','es','vi')),
  phone TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK(category IN ('general','booking','crypto','complaint','partnership','press','privacy')),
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

INSERT INTO support_tickets_new (
  id,ticket_number,customer_name,customer_email,country,language,phone,category,
  subject,message,details_json,status,priority,admin_email_status,customer_email_status,
  assigned_to,created_at,updated_at,resolved_at
)
SELECT
  id,ticket_number,customer_name,customer_email,country,language,phone,category,
  subject,message,details_json,status,priority,admin_email_status,customer_email_status,
  assigned_to,created_at,updated_at,resolved_at
FROM support_tickets;

DROP TABLE support_ticket_messages;
DROP TABLE support_ticket_attachments;
DROP TABLE support_tickets;

ALTER TABLE support_tickets_new RENAME TO support_tickets;

CREATE INDEX idx_support_tickets_status_date ON support_tickets(status,created_at DESC);
CREATE INDEX idx_support_tickets_email_date ON support_tickets(customer_email,created_at DESC);

CREATE TABLE support_ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK(sender_type IN ('customer','admin','system')),
  sender_user_id TEXT REFERENCES users(id),
  message TEXT NOT NULL,
  email_status TEXT NOT NULL DEFAULT 'not_sent',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO support_ticket_messages
SELECT id,ticket_id,sender_type,sender_user_id,message,email_status,created_at
FROM support_ticket_messages_backup;
CREATE INDEX idx_support_messages_ticket_date ON support_ticket_messages(ticket_id,created_at);

CREATE TABLE support_ticket_attachments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO support_ticket_attachments
SELECT id,ticket_id,file_name,mime_type,size_bytes,content,created_at
FROM support_ticket_attachments_backup;
CREATE INDEX idx_support_attachments_ticket ON support_ticket_attachments(ticket_id);

DROP TABLE support_ticket_messages_backup;
DROP TABLE support_ticket_attachments_backup;
