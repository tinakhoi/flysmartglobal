-- Only records with an explicit reviewer and review timestamp may be published as human-reviewed legal updates.
-- Older seeded records without reviewer attribution are returned to draft for administrator re-review.
UPDATE legal_updates
SET review_status='draft'
WHERE review_status='published'
  AND (reviewed_by IS NULL OR trim(reviewed_by)=' ' OR reviewed_at IS NULL);

CREATE INDEX IF NOT EXISTS idx_legal_updates_reviewed_public
ON legal_updates(review_status,reviewed_by,reviewed_at,published_at);
