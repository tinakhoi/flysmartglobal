-- Global source discovery retry and scheduling observability.
ALTER TABLE legal_source_discovery_state ADD COLUMN consecutive_failures INTEGER NOT NULL DEFAULT 0;
ALTER TABLE legal_source_discovery_state ADD COLUMN next_attempt_at TEXT;
ALTER TABLE legal_source_discovery_state ADD COLUMN last_success_at TEXT;
