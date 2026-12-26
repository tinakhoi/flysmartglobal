-- Link a FlightByte subscription to an authenticated traveler's saved trip.
CREATE TABLE IF NOT EXISTS flightbyte_trip_watches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  carrier TEXT NOT NULL,
  flight_number TEXT NOT NULL,
  flight_date TEXT NOT NULL,
  origin TEXT,
  destination TEXT,
  subscription_id TEXT UNIQUE,
  flight_key TEXT,
  status TEXT NOT NULL DEFAULT 'creating',
  provider_status TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_error TEXT,
  last_snapshot_json TEXT,
  last_event_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flightbyte_trip_watches_user_trip
  ON flightbyte_trip_watches(user_id, trip_id, created_at);
CREATE INDEX IF NOT EXISTS idx_flightbyte_trip_watches_subscription
  ON flightbyte_trip_watches(subscription_id);

-- In-app traveler notifications. event_id is unique so provider retries never duplicate alerts.
CREATE TABLE IF NOT EXISTS flightbyte_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  watch_id TEXT NOT NULL REFERENCES flightbyte_trip_watches(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_flightbyte_notifications_user
  ON flightbyte_notifications(user_id, read_at, created_at);
