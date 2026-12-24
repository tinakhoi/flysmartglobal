PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS flight_price_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK(length(origin)=3),
  destination TEXT NOT NULL CHECK(length(destination)=3),
  travel_month TEXT NOT NULL CHECK(travel_month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]' AND substr(travel_month,6,2) BETWEEN '01' AND '12'),
  currency TEXT NOT NULL CHECK(currency IN ('USD','MXN','EUR','VND')),
  target_price_minor INTEGER NOT NULL CHECK(target_price_minor > 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  last_checked_at TEXT,
  last_price_minor INTEGER,
  last_notified_price_minor INTEGER,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_flight_price_alerts_active ON flight_price_alerts(active,travel_month);
CREATE INDEX IF NOT EXISTS idx_flight_price_alerts_user ON flight_price_alerts(user_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_flight_price_alerts_active_route ON flight_price_alerts(user_id,origin,destination,travel_month,currency) WHERE active=1;
