-- Partner self-service dashboard: bind one managed business profile to an approved application.
ALTER TABLE businesses ADD COLUMN partner_application_id TEXT REFERENCES partner_applications(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_partner_application_unique
  ON businesses(partner_application_id) WHERE partner_application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_businesses_created_by
  ON businesses(created_by_user_id, created_at DESC);
