-- A8: reconciled Travelpayouts payout history and current finance snapshots.
CREATE TABLE IF NOT EXISTS affiliate_payouts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  payment_uuid TEXT NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN ('USD','EUR','RUB')),
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
  paid_at TEXT NOT NULL,
  payment_info_id TEXT,
  comment TEXT NOT NULL DEFAULT '',
  raw_json TEXT NOT NULL DEFAULT '{}',
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(provider,payment_uuid)
);
CREATE INDEX IF NOT EXISTS idx_affiliate_payouts_paid_at ON affiliate_payouts(paid_at DESC);

CREATE TABLE IF NOT EXISTS affiliate_finance_snapshots (
  currency TEXT PRIMARY KEY CHECK(currency IN ('USD','EUR','RUB')),
  balance_minor INTEGER,
  next_payout_minor INTEGER,
  synced_at TEXT NOT NULL
);
