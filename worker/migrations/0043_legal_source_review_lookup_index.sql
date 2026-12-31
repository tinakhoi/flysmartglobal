-- Reduce per-source review-state lookups in the public legal registry.
CREATE INDEX IF NOT EXISTS idx_legal_source_changes_source_review
  ON legal_source_changes(source_id, review_status);
