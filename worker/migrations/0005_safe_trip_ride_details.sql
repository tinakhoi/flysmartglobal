-- Add traveler-entered rideshare context to consent-based Safe Trip sessions.
-- Apply after migrations 0001-0004 have been applied to the target D1 database.
ALTER TABLE live_shares ADD COLUMN share_minutes INTEGER NOT NULL DEFAULT 240;
ALTER TABLE live_shares ADD COLUMN ride_company TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN vehicle_plate TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN vehicle_color TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN vehicle_model TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN driver_name TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN pickup TEXT NOT NULL DEFAULT '';
ALTER TABLE live_shares ADD COLUMN destination TEXT NOT NULL DEFAULT '';
