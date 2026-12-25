-- Step 5.1: explicit opt-in saved visa-readiness summaries and in-app official-update alerts.
-- Store only the minimum fields needed to associate a reviewed update with a saved trip.
CREATE TABLE IF NOT EXISTS visa_readiness_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  passport_nationality TEXT NOT NULL,
  passport_type TEXT NOT NULL,
  destination_country TEXT NOT NULL,
  purpose TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  result_summary_json TEXT NOT NULL,
  alerts_enabled INTEGER NOT NULL DEFAULT 0 CHECK(alerts_enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(length(passport_nationality)=2),
  CHECK(length(destination_country)=2)
);
CREATE INDEX IF NOT EXISTS idx_visa_reports_destination
  ON visa_readiness_reports(destination_country,departure_date,alerts_enabled);
CREATE INDEX IF NOT EXISTS idx_visa_reports_user
  ON visa_readiness_reports(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS visa_change_alerts (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES visa_readiness_reports(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  source_change_id TEXT NOT NULL REFERENCES legal_source_changes(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL,
  topic TEXT NOT NULL,
  source_url TEXT NOT NULL,
  message TEXT NOT NULL,
  message_es TEXT NOT NULL,
  message_vi TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at TEXT,
  UNIQUE(report_id,source_change_id)
);
CREATE INDEX IF NOT EXISTS idx_visa_alerts_user
  ON visa_change_alerts(user_id,read_at,created_at DESC);
