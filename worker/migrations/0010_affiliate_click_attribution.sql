-- Add privacy-minimal campaign attribution to first-party affiliate click events.
-- Country is derived from Cloudflare's coarse CF-IPCountry header; no IP is stored.
ALTER TABLE affiliate_clicks ADD COLUMN country_code TEXT;
ALTER TABLE affiliate_clicks ADD COLUMN campaign TEXT;
ALTER TABLE affiliate_clicks ADD COLUMN utm_source TEXT;
ALTER TABLE affiliate_clicks ADD COLUMN utm_medium TEXT;
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_campaign_date ON affiliate_clicks(campaign,clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_country_date ON affiliate_clicks(country_code,clicked_at DESC);
