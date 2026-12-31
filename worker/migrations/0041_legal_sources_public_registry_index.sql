-- Support the public legal-source registry's active-country ordered read.
-- This avoids a full-table sort whenever the edge cache expires.
CREATE INDEX IF NOT EXISTS idx_legal_sources_public_registry
ON legal_sources(active,country_code,jurisdiction,agency);
