-- Store verified FlightByte deliveries idempotently before acknowledging the provider.
CREATE TABLE IF NOT EXISTS flightbyte_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  flight_key TEXT,
  metadata_json TEXT,
  payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL,
  processed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_flightbyte_webhook_subscription
  ON flightbyte_webhook_events(subscription_id, received_at);
CREATE INDEX IF NOT EXISTS idx_flightbyte_webhook_unprocessed
  ON flightbyte_webhook_events(processed_at, received_at);
