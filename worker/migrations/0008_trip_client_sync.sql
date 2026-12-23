-- Idempotent account sync identity for locally-created trip records.
-- Existing trip rows remain valid; client_id is populated as travelers sync.
ALTER TABLE trips ADD COLUMN client_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_user_client
  ON trips(user_id, client_id)
  WHERE client_id IS NOT NULL;
