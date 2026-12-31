-- Preserve the last attempted and completed source-sync cycle separately.
-- A failed rotation resets the active counter for the next pass, but its outcome
-- remains observable and cannot be mistaken for a successful synchronization.
ALTER TABLE visa_reference_sync_state
ADD COLUMN last_attempt_at TEXT;

ALTER TABLE visa_reference_sync_state
ADD COLUMN last_cycle_completed_at TEXT;

ALTER TABLE visa_reference_sync_state
ADD COLUMN last_cycle_failed_count INTEGER NOT NULL DEFAULT 0;
