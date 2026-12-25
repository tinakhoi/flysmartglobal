-- A7: opt-in, account-owned flight price alerts.
CREATE TABLE IF NOT EXISTS flight_price_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK(length(origin)=3 AND origin=upper(origin)),
  destination TEXT NOT NULL CHECK(length(destination)=3 AND destination=upper(destination)),
  travel_month TEXT NOT NULL CHECK(travel_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  currency TEXT NOT NULL CHECK(currency IN ('USD','MXN','EUR','VND')),
  market TEXT NOT NULL CHECK(market IN ('US','MX','ES','VN')),
  target_price_minor INTEGER NOT NULL CHECK(target_price_minor > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','triggered','cancelled','expired')),
  consent_at TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  unsubscribe_token_hash TEXT NOT NULL UNIQUE,
  last_checked_at TEXT,
  last_price_minor INTEGER,
  last_price_date TEXT,
  last_notified_at TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(origin <> destination)
);
CREATE INDEX IF NOT EXISTS idx_flight_price_alerts_due
  ON flight_price_alerts(status, expires_at, last_checked_at);
CREATE INDEX IF NOT EXISTS idx_flight_price_alerts_user
  ON flight_price_alerts(user_id, status, created_at DESC);
