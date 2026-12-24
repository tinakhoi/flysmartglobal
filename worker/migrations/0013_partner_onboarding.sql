PRAGMA foreign_keys = ON;

-- FLYSMARTGLOBAL Partner Hub foundation. All money is stored in integer minor units.
CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  website_url TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('hotel','esim','tour','transport','car_rental','insurance','other')),
  tier TEXT NOT NULL DEFAULT 'C' CHECK(tier IN ('A','B','C')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','additional_verification','approved','rejected','suspended')),
  payout_currency TEXT NOT NULL DEFAULT 'USD',
  postback_secret_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(owner_user_id)
);
CREATE INDEX IF NOT EXISTS idx_partners_status ON partners(status,tier);

CREATE TABLE IF NOT EXISTS partner_members (
  partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'owner' CHECK(member_role IN ('owner','manager','analyst')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(partner_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_partner_members_user ON partner_members(user_id);

CREATE TABLE IF NOT EXISTS partner_listings (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  category TEXT NOT NULL CHECK(category IN ('hotel','esim','tour','transport','car_rental','insurance','other')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  destination_country TEXT NOT NULL DEFAULT '',
  destination_name TEXT NOT NULL DEFAULT '',
  target_url TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  price_minor INTEGER,
  price_type TEXT NOT NULL DEFAULT 'indicative' CHECK(price_type IN ('verified','indicative')),
  availability_json TEXT NOT NULL DEFAULT '{}',
  attributes_json TEXT NOT NULL DEFAULT '{}',
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('draft','pending','approved','rejected','paused')),
  sponsored INTEGER NOT NULL DEFAULT 0 CHECK(sponsored IN (0,1)),
  effective_from TEXT,
  effective_to TEXT,
  last_price_checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_listings_search ON partner_listings(status,category,destination_country);
CREATE INDEX IF NOT EXISTS idx_partner_listings_partner ON partner_listings(partner_id,status);

CREATE TABLE IF NOT EXISTS partner_clicks (
  click_id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  listing_id TEXT NOT NULL REFERENCES partner_listings(id),
  source TEXT NOT NULL DEFAULT '',
  campaign TEXT NOT NULL DEFAULT '',
  sub_id TEXT NOT NULL DEFAULT '',
  clicked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  click_status TEXT NOT NULL DEFAULT 'recorded' CHECK(click_status IN ('recorded','suspected_fraud','blocked'))
);
CREATE INDEX IF NOT EXISTS idx_partner_clicks_partner_date ON partner_clicks(partner_id,clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_clicks_listing_date ON partner_clicks(listing_id,clicked_at DESC);

CREATE TABLE IF NOT EXISTS partner_conversions (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  listing_id TEXT NOT NULL REFERENCES partner_listings(id),
  click_id TEXT NOT NULL REFERENCES partner_clicks(click_id),
  transaction_id TEXT NOT NULL,
  order_value_minor INTEGER NOT NULL,
  order_currency TEXT NOT NULL,
  commission_minor INTEGER NOT NULL DEFAULT 0,
  commission_currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','on_hold','approved','payable','paid','cancelled','refunded','disputed','unverified')),
  occurred_at TEXT,
  reported_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  source_type TEXT NOT NULL DEFAULT 'postback' CHECK(source_type IN ('postback','report_import','manual')),
  UNIQUE(partner_id,transaction_id)
);
CREATE INDEX IF NOT EXISTS idx_partner_conversions_partner_date ON partner_conversions(partner_id,reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_conversions_status ON partner_conversions(status);

CREATE TABLE IF NOT EXISTS partner_conversion_events (
  id TEXT PRIMARY KEY,
  conversion_id TEXT NOT NULL REFERENCES partner_conversions(id),
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_conversion_events_conversion ON partner_conversion_events(conversion_id,created_at);

CREATE TABLE IF NOT EXISTS partner_commission_rules (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  listing_id TEXT REFERENCES partner_listings(id),
  rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
  attribution_window_days INTEGER NOT NULL DEFAULT 30 CHECK(attribution_window_days BETWEEN 1 AND 180),
  currency TEXT NOT NULL DEFAULT 'USD',
  effective_from TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  effective_to TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_commission_rules ON partner_commission_rules(partner_id,effective_from);

CREATE TABLE IF NOT EXISTS partner_commission_ledger (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  conversion_id TEXT NOT NULL REFERENCES partner_conversions(id),
  entry_type TEXT NOT NULL CHECK(entry_type IN ('accrual','adjustment','release','reversal','payment')),
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_commission_ledger_partner ON partner_commission_ledger(partner_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_commission_single_reversal ON partner_commission_ledger(conversion_id) WHERE entry_type='reversal';
CREATE TRIGGER IF NOT EXISTS trg_partner_ledger_no_update BEFORE UPDATE ON partner_commission_ledger BEGIN SELECT RAISE(ABORT,'Commission ledger is append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_partner_ledger_no_delete BEFORE DELETE ON partner_commission_ledger BEGIN SELECT RAISE(ABORT,'Commission ledger is append-only'); END;

CREATE TABLE IF NOT EXISTS partner_statements (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  currency TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  commission_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','issued','acknowledged','disputed','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(partner_id,period_start,period_end,currency)
);

CREATE TABLE IF NOT EXISTS partner_payments (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  statement_id TEXT REFERENCES partner_statements(id),
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  payment_reference TEXT NOT NULL DEFAULT '',
  received_at TEXT,
  proof_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'recorded' CHECK(status IN ('recorded','confirmed','rejected')),
  confirmed_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS partner_disputes (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id),
  conversion_id TEXT REFERENCES partner_conversions(id),
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','rejected')),
  resolution TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS partner_api_nonces (
  partner_id TEXT NOT NULL REFERENCES partners(id),
  nonce TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(partner_id,nonce)
);
CREATE INDEX IF NOT EXISTS idx_partner_api_nonces_date ON partner_api_nonces(created_at);

CREATE TABLE IF NOT EXISTS partner_audit_logs (
  id TEXT PRIMARY KEY,
  partner_id TEXT REFERENCES partners(id),
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_audit_partner_date ON partner_audit_logs(partner_id,created_at DESC);

-- Partner onboarding evidence and review state.
ALTER TABLE partners ADD COLUMN agreement_version TEXT;
ALTER TABLE partners ADD COLUMN agreement_accepted_at TEXT;
ALTER TABLE partners ADD COLUMN email_verified_at TEXT;
ALTER TABLE partners ADD COLUMN review_score INTEGER;
ALTER TABLE partners ADD COLUMN review_flags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE partners ADD COLUMN review_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE partners ADD COLUMN reviewed_by TEXT REFERENCES users(id);
ALTER TABLE partners ADD COLUMN reviewed_at TEXT;
CREATE INDEX IF NOT EXISTS idx_partners_email_verification ON partners(email_verified_at,status);

CREATE TABLE IF NOT EXISTS partner_email_verification_tokens (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_partner_email_tokens_partner ON partner_email_verification_tokens(partner_id,expires_at);
