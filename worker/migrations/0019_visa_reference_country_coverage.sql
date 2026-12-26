-- Step 5.1: canonical country inventory for a truthful global source-coverage matrix.
-- This table records countries from the licensed reference catalogue only; it does not verify any legal source or rule.
CREATE TABLE IF NOT EXISTS visa_reference_countries (
  country_code TEXT PRIMARY KEY CHECK(length(country_code)=2),
  country_name TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'TravelRequirements.info CC BY 4.0'
);
CREATE INDEX IF NOT EXISTS idx_visa_reference_countries_name
  ON visa_reference_countries(country_name);
