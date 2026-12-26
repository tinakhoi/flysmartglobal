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
    OR verification_evidence_note IS NULL OR length(trim(verification_evidence_note))<20);
