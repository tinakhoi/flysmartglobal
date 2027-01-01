-- AI use is a separate, revocable consent from permission to store a traveler profile.
-- Existing profiles remain private to their owner until they explicitly opt in.
ALTER TABLE traveler_profiles ADD COLUMN ai_share_consent_at TEXT;
