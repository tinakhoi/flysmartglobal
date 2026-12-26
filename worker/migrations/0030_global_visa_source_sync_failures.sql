-- Track failures across the entire global reference-source import rotation.
-- This prevents a partial batch failure from being forgotten when the final batch succeeds.
ALTER TABLE visa_reference_sync_state
ADD COLUMN cycle_failed_count INTEGER NOT NULL DEFAULT 0;
