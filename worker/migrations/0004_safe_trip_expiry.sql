-- Add a hard server-side expiry to consent-based Safe Trip location sharing.
-- Apply only after confirming migrations 0001-0003 are recorded in the live D1 database.
ALTER TABLE live_shares ADD COLUMN expires_at TEXT;

UPDATE live_shares
SET expires_at = strftime('%Y-%m-%dT%H:%M:%fZ', started_at, '+4 hours')
WHERE expires_at IS NULL;

UPDATE live_shares
SET active = 0,
    stopped_at = COALESCE(stopped_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
WHERE active = 1
  AND expires_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

DELETE FROM live_locations
WHERE share_id IN (SELECT id FROM live_shares WHERE active = 0);
