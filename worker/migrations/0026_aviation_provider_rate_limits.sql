CREATE TABLE IF NOT EXISTS aviation_provider_rate_limits (
  provider TEXT PRIMARY KEY,
  last_request_at TEXT NOT NULL
);
