-- Step 5.1: keep the legal coverage aggregates on narrow partial indexes.
-- These indexes do not change verification semantics; they reduce scans for
-- the exact active/published/verified subsets queried by /api/legal/coverage.
CREATE INDEX IF NOT EXISTS idx_legal_sources_coverage_active_topic_country
  ON legal_sources(topic,country_code)
  WHERE active=1;

CREATE INDEX IF NOT EXISTS idx_legal_sources_coverage_pending
  ON legal_sources(topic)
  WHERE active=1 AND verification_status!='verified';

CREATE INDEX IF NOT EXISTS idx_legal_updates_coverage_published
  ON legal_updates(reviewed_at)
  WHERE review_status='published'
    AND reviewed_by IS NOT NULL
    AND trim(reviewed_by)!=''
    AND reviewed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_visa_rules_coverage_verified
  ON visa_rules(destination_country,source_url)
  WHERE status='verified'
    AND last_verified_at IS NOT NULL
    AND reviewer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_visa_application_routes_coverage_verified
  ON visa_application_routes(destination_country,source_url)
  WHERE status='verified'
    AND last_verified_at IS NOT NULL
    AND reviewer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_visa_application_offices_coverage_verified
  ON visa_application_offices(destination_country,source_url)
  WHERE status='verified'
    AND last_verified_at IS NOT NULL
    AND reviewer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_legal_sources_global_reference
  ON legal_sources(country_code,id)
  WHERE active=1
    AND (id LIKE 'global-tr-%' OR id LIKE 'global-pp-%');

CREATE INDEX IF NOT EXISTS idx_legal_source_snapshots_source
  ON legal_source_snapshots(source_id);
