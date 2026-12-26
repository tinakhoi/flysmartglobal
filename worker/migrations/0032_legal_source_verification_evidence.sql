-- Step 5.1: auditable evidence for human verification of official legal sources.
ALTER TABLE legal_sources ADD COLUMN verification_evidence_url TEXT;
ALTER TABLE legal_sources ADD COLUMN verification_evidence_note TEXT;
ALTER TABLE legal_sources ADD COLUMN verification_checked_at TEXT;
ALTER TABLE legal_sources ADD COLUMN verification_checked_by TEXT;

-- Legacy "verified" flags without recorded evidence must be reviewed again.
UPDATE legal_sources
SET verification_status='needs_recheck', last_verified_at=NULL
WHERE verification_status='verified'
  AND (verification_evidence_url IS NULL OR trim(verification_evidence_url)=''
    OR verification_evidence_note IS NULL OR length(trim(verification_evidence_note))<20
    OR verification_checked_at IS NULL OR verification_checked_by IS NULL OR trim(verification_checked_by)='');


-- Legacy rules, application routes, offices and published updates must not
-- remain trusted when their source lacks the new independent evidence record.
UPDATE visa_rules
SET status='draft', reviewer_id=NULL, last_verified_at=NULL, updated_at=datetime('now')
WHERE status='verified'
  AND NOT EXISTS (
    SELECT 1 FROM legal_sources s
    WHERE s.url=visa_rules.source_url
      AND s.country_code=visa_rules.destination_country
      AND s.active=1 AND s.verification_status='verified'
      AND s.verification_evidence_url IS NOT NULL
      AND trim(s.verification_evidence_url)<>''
      AND s.verification_evidence_note IS NOT NULL
      AND length(trim(s.verification_evidence_note))>=20
      AND s.verification_checked_at IS NOT NULL
      AND s.verification_checked_by IS NOT NULL
      AND trim(s.verification_checked_by)<>''
  );

UPDATE visa_application_routes
SET status='draft', reviewer_id=NULL, last_verified_at=NULL, updated_at=datetime('now')
WHERE status='verified'
  AND NOT EXISTS (
    SELECT 1 FROM legal_sources s
    WHERE s.url=visa_application_routes.source_url
      AND s.country_code=visa_application_routes.destination_country
      AND s.active=1 AND s.verification_status='verified'
      AND s.verification_evidence_url IS NOT NULL
      AND trim(s.verification_evidence_url)<>''
      AND s.verification_evidence_note IS NOT NULL
      AND length(trim(s.verification_evidence_note))>=20
      AND s.verification_checked_at IS NOT NULL
      AND s.verification_checked_by IS NOT NULL
      AND trim(s.verification_checked_by)<>''
  );

UPDATE visa_application_offices
SET status='draft', reviewer_id=NULL, last_verified_at=NULL, updated_at=datetime('now')
WHERE status='verified'
  AND NOT EXISTS (
    SELECT 1 FROM legal_sources s
    WHERE s.url=visa_application_offices.source_url
      AND s.country_code=visa_application_offices.destination_country
      AND s.active=1 AND s.verification_status='verified'
      AND s.verification_evidence_url IS NOT NULL
      AND trim(s.verification_evidence_url)<>''
      AND s.verification_evidence_note IS NOT NULL
      AND length(trim(s.verification_evidence_note))>=20
      AND s.verification_checked_at IS NOT NULL
      AND s.verification_checked_by IS NOT NULL
      AND trim(s.verification_checked_by)<>''
  );

UPDATE legal_updates
SET review_status='draft', reviewed_by=NULL, reviewed_at=NULL
WHERE review_status='published'
  AND NOT EXISTS (
    SELECT 1 FROM legal_sources s
    WHERE s.url=legal_updates.source_url
      AND s.country_code=legal_updates.country_code
      AND s.active=1 AND s.verification_status='verified'
      AND s.verification_evidence_url IS NOT NULL
      AND trim(s.verification_evidence_url)<>''
      AND s.verification_evidence_note IS NOT NULL
      AND length(trim(s.verification_evidence_note))>=20
      AND s.verification_checked_at IS NOT NULL
      AND s.verification_checked_by IS NOT NULL
      AND trim(s.verification_checked_by)<>''
  );
