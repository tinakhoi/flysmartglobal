-- Attach privacy-minimal click and partner-reported event attribution to a published business/service/offer.
-- No customer identity, IP address, booking details or payment credentials are stored.
ALTER TABLE affiliate_clicks ADD COLUMN business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL;
ALTER TABLE affiliate_clicks ADD COLUMN service_id TEXT REFERENCES business_services(id) ON DELETE SET NULL;
ALTER TABLE affiliate_clicks ADD COLUMN offer_id TEXT REFERENCES marketplace_offers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_business_date ON affiliate_clicks(business_id, clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_service_date ON affiliate_clicks(service_id, clicked_at DESC);

ALTER TABLE affiliate_events ADD COLUMN business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL;
ALTER TABLE affiliate_events ADD COLUMN service_id TEXT REFERENCES business_services(id) ON DELETE SET NULL;
ALTER TABLE affiliate_events ADD COLUMN offer_id TEXT REFERENCES marketplace_offers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_affiliate_events_business_date ON affiliate_events(business_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_events_service_date ON affiliate_events(service_id, received_at DESC);
