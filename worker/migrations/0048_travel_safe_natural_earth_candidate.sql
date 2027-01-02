-- Step 5.0: add Natural Earth as a third-party source/licence candidate.
-- The exact terms page snapshot is recorded, but the record remains pending
-- human review until the downloaded layer, upstream provenance and attribution
-- obligations are confirmed for the precise data artefact.
INSERT OR IGNORE INTO travel_safe_licenses
(id,license_key,license_name,version,terms_url,rights_json,review_status,review_note)
VALUES
('tsl-natural-earth-public-domain','natural-earth-public-domain','Natural Earth Public Domain Terms','terms-snapshot-2027-01-02','https://www.naturalearthdata.com/about/terms-of-use/','{"commercial_use":true,"storage_allowed":true,"modification_allowed":true,"redistribution_allowed":true,"attribution_required":false,"share_alike_required":false}', 'pending','Candidate record only. Confirm exact downloaded layer/version, preserve terms snapshot and screen upstream thematic provenance before any approval or pack publication.');

INSERT OR IGNORE INTO travel_safe_sources
(id,source_key,name,homepage_url,data_type,country_scope,license_id,source_status,verification_status,review_note)
VALUES
('tss-natural-earth','naturalearth','Natural Earth 10m Populated Places','https://www.naturalearthdata.com/','geospatial_populated_places','global','tsl-natural-earth-public-domain','candidate','source_reported','Candidate source only; generalized populated-place points are not a complete POI directory or routable road graph. Exact layer version and upstream provenance require review.');
