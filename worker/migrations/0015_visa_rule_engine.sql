-- Step 5.1: versioned, evidence-backed visa / transit / carrier rule registry.
-- No seed rules are inserted: a rule must be independently verified and approved before use.
CREATE TABLE IF NOT EXISTS visa_rules (
  id TEXT PRIMARY KEY,
  rule_version INTEGER NOT NULL DEFAULT 1 CHECK(rule_version > 0),
  rule_type TEXT NOT NULL CHECK(rule_type IN ('entry','third_country_recognition','transit','airline_boarding','border_entry')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','verified','future_effective','conflicting','expired','withdrawn')),
  passport_nationality TEXT NOT NULL,
  passport_type TEXT NOT NULL DEFAULT '*',
  residence_country TEXT NOT NULL DEFAULT '*',
  destination_country TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '*',
  recognition_basis TEXT NOT NULL DEFAULT 'nationality' CHECK(recognition_basis IN ('nationality','third_country_visa','residence_permit')),
  recognized_issuer TEXT NOT NULL DEFAULT '*',
  recognized_document_type TEXT NOT NULL DEFAULT '*',
  visa_category TEXT NOT NULL DEFAULT '*',
  minimum_remaining_validity_days INTEGER,
  minimum_passport_validity_days INTEGER,
  entry_count_condition TEXT NOT NULL DEFAULT '*',
  must_be_used INTEGER CHECK(must_be_used IN (0,1)),
  transit_airport TEXT NOT NULL DEFAULT '*',
  transit_mode TEXT NOT NULL DEFAULT '*',
  airline_code TEXT NOT NULL DEFAULT '*',
  separate_ticket_allowed INTEGER CHECK(separate_ticket_allowed IN (0,1)),
  self_transfer_allowed INTEGER CHECK(self_transfer_allowed IN (0,1)),
  baggage_recheck_allowed INTEGER CHECK(baggage_recheck_allowed IN (0,1)),
  airport_change_allowed INTEGER CHECK(airport_change_allowed IN (0,1)),
  overnight_allowed INTEGER CHECK(overnight_allowed IN (0,1)),
  maximum_stay_days INTEGER,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  source_url TEXT NOT NULL,
  source_published_at TEXT,
  last_verified_at TEXT,
  reviewer_id TEXT,
  summary TEXT NOT NULL,
  conditions_json TEXT NOT NULL DEFAULT '{}',
  supersedes_rule_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(length(passport_nationality)=2 OR passport_nationality='*'),
  CHECK(length(destination_country)=2),
  CHECK(length(source_url)<=1000),
  CHECK(length(summary)<=1200),
  CHECK(effective_to IS NULL OR effective_to>=effective_from),
  CHECK(status!='verified' OR (reviewer_id IS NOT NULL AND last_verified_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_visa_rules_lookup
  ON visa_rules(status,rule_type,destination_country,passport_nationality,effective_from,effective_to);
CREATE INDEX IF NOT EXISTS idx_visa_rules_recognition
  ON visa_rules(status,rule_type,recognized_issuer,recognized_document_type,visa_category);

CREATE TABLE IF NOT EXISTS visa_rule_versions (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL REFERENCES visa_rules(id),
  rule_version INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  changed_by TEXT,
  change_reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(rule_id,rule_version)
);
CREATE INDEX IF NOT EXISTS idx_visa_rule_versions_rule
  ON visa_rule_versions(rule_id,rule_version DESC);
