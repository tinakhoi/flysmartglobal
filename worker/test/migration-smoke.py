#!/usr/bin/env python3
"""Apply every D1 migration to a clean SQLite database in migration order."""
from pathlib import Path
import re
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"
pattern = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")

def main():
    files = sorted(p for p in MIGRATIONS.iterdir() if pattern.match(p.name))
    if not files:
        raise AssertionError("No numbered D1 migrations were found")

    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    applied = []
    for path in files:
        try:
            db.executescript(path.read_text(encoding="utf-8"))
        except sqlite3.Error as exc:
            raise AssertionError(f"Migration {path.name} failed: {exc}") from exc
        applied.append(path.name)

    expected = {
        "legal_sources": {
            "verification_evidence_url",
            "verification_evidence_note",
            "verification_checked_at",
            "verification_checked_by",
        },
        "visa_rules": {"status", "reviewer_id", "last_verified_at"},
        "visa_application_routes": {"status", "reviewer_id", "last_verified_at"},
        "visa_application_offices": {"status", "reviewer_id", "last_verified_at"},
        "legal_updates": {"review_status", "reviewed_by", "reviewed_at"},
        "traveler_profiles": {"ai_share_consent_at"},
        "travel_safe_licenses": {"license_key", "license_name", "version", "terms_url", "rights_json", "review_status", "reviewed_by", "reviewed_at"},
        "travel_safe_sources": {"source_key", "homepage_url", "data_type", "country_scope", "license_id", "source_status", "verification_status", "last_checked_at", "reviewed_by", "reviewed_at"},
        "travel_safe_registry_audit": {"actor_user_id", "entity_type", "entity_id", "action", "evidence_url", "note", "created_at"},
    }
    for table, required_columns in expected.items():
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
        actual = {row[1] for row in rows}
        missing = required_columns - actual
        if missing:
            raise AssertionError(f"{table} is missing columns after migrations: {sorted(missing)}")

    if not any(name.startswith("0033_") for name in applied):
        raise AssertionError("Migration 0033 legal-source evidence migration was not applied")

    # Step 5.0 registry candidates must remain pending human review.
    if not any(name.startswith("0047_travel_safe_source_license_registry") for name in applied):
        raise AssertionError("Step 5.0 Travel Safe registry migration 0047 was not applied")
    if "0048_travel_safe_natural_earth_candidate.sql" not in applied:
        raise AssertionError("Step 5.0 Natural Earth source/licence candidate migration 0048 was not applied")
    for table, index_name in (
        ("travel_safe_licenses", "idx_travel_safe_licenses_status"),
        ("travel_safe_sources", "idx_travel_safe_sources_status"),
        ("travel_safe_registry_audit", "idx_travel_safe_registry_audit_entity"),
    ):
        indexes = {row[1] for row in db.execute(f"PRAGMA index_list({table})").fetchall()}
        if index_name not in indexes:
            raise AssertionError(f"{table} is missing {index_name}")
    import json
    licenses = db.execute("SELECT license_key,terms_url,rights_json,review_status FROM travel_safe_licenses").fetchall()
    if len(licenses) < 2:
        raise AssertionError("Expected OSM and GeoNames licence candidates")
    for key, terms_url, rights_json, status in licenses:
        if not terms_url.startswith("https://") or not isinstance(json.loads(rights_json), dict):
            raise AssertionError(f"Invalid licence candidate metadata: {key}")
        if status != "pending":
            raise AssertionError(f"Licence must remain pending human review: {key}")
    sources = db.execute("SELECT source_key,source_status,verification_status,license_id FROM travel_safe_sources").fetchall()
    if len(sources) < 2:
        raise AssertionError("Expected OpenStreetMap and GeoNames source candidates")
    for key, status, verification, license_id in sources:
        if status != "candidate" or verification not in ("source_reported", "unverified") or not license_id:
            raise AssertionError(f"Source must remain an unapproved, licence-linked candidate: {key}")
    if db.execute("SELECT COUNT(*) FROM travel_safe_sources WHERE source_status='approved'").fetchone()[0]:
        raise AssertionError("Seed source candidates must not be auto-approved")
    natural_earth_license = db.execute("SELECT version,terms_url,rights_json,review_status FROM travel_safe_licenses WHERE license_key='natural-earth-public-domain'").fetchone()
    if not natural_earth_license or natural_earth_license[0] != "terms-snapshot-2027-01-02" or not natural_earth_license[1].startswith("https://") or natural_earth_license[3] != "pending":
        raise AssertionError("Natural Earth must be seeded as a pending, versioned terms-snapshot candidate")
    natural_earth_source = db.execute("SELECT source_status,verification_status,license_id FROM travel_safe_sources WHERE source_key='naturalearth'").fetchone()
    if not natural_earth_source or natural_earth_source[0] != "candidate" or natural_earth_source[1] != "source_reported" or natural_earth_source[2] != "tsl-natural-earth-public-domain":
        raise AssertionError("Natural Earth source must remain linked to its pending licence candidate")

    registry_indexes = {row[1] for row in db.execute("PRAGMA index_list(legal_sources)").fetchall()}
    if "idx_legal_sources_public_registry" not in registry_indexes:
        raise AssertionError("Public legal-source registry index was not created")

    expected_indexes = {
        "legal_sources": {
            "idx_legal_sources_coverage_active_topic_country",
            "idx_legal_sources_coverage_pending",
            "idx_legal_sources_global_reference",
        },
        "legal_updates": {"idx_legal_updates_coverage_published"},
        "visa_rules": {"idx_visa_rules_coverage_verified"},
        "visa_application_routes": {"idx_visa_application_routes_coverage_verified"},
        "visa_application_offices": {"idx_visa_application_offices_coverage_verified"},
        "legal_source_snapshots": {"idx_legal_source_snapshots_source"},
        "legal_source_changes": {"idx_legal_source_changes_source_review"},
    }
    for table, required_indexes in expected_indexes.items():
        actual_indexes = {row[1] for row in db.execute(f"PRAGMA index_list({table})").fetchall()}
        missing_indexes = required_indexes - actual_indexes
        if missing_indexes:
            raise AssertionError(f"{table} is missing D1 coverage indexes: {sorted(missing_indexes)}")

    # Verify the correlated review-state lookup used by publicLegalSources()
    # is served by the source_id/review_status index, and registry ordering
    # uses its dedicated active/country/jurisdiction/agency index.
    registry_plan = db.execute(
        "EXPLAIN QUERY PLAN SELECT s.id, CASE WHEN EXISTS ("
        "SELECT 1 FROM legal_source_changes c "
        "WHERE c.source_id=s.id AND c.review_status='needs_review' "
        ") THEN 'attention' ELSE 'checked' END "
        "FROM legal_sources s WHERE s.active=1 "
        "ORDER BY s.country_code,s.jurisdiction,s.agency LIMIT 500"
    ).fetchall()
    registry_plan_details = " ".join(str(row[3]) for row in registry_plan)
    if "idx_legal_source_changes_source_review" not in registry_plan_details:
        raise AssertionError(
            "Public legal-source review lookup is not using "
            "idx_legal_source_changes_source_review: " + registry_plan_details
        )
    if "idx_legal_sources_public_registry" not in registry_plan_details:
        raise AssertionError(
            "Public legal-source ordering is not using "
            "idx_legal_sources_public_registry: " + registry_plan_details
        )

    seeded_sources = db.execute("SELECT COUNT(*) FROM legal_sources").fetchone()[0]
    if seeded_sources < 50:
        raise AssertionError(f"Expected at least 50 curated legal source seed rows, found {seeded_sources}")

    # Parse and EXPLAIN the review SQL used by the Worker. This validates
    # statement syntax and referenced columns against the migrated schema.
    worker_sources = [
        ROOT / "src" / "index.js",
        ROOT / "src" / "visa-engine.js",
        ROOT / "src" / "travel-safe-registry.js",
    ]
    review_tables = (
        "legal_sources",
        "visa_rules",
        "visa_application_routes",
        "visa_application_offices",
        "visa_rule_versions",
        "visa_application_route_versions",
        "visa_application_office_versions",
        "audit_logs",
        "travel_safe_licenses",
        "travel_safe_sources",
        "travel_safe_registry_audit",
    )
    checked_sql = 0
    sql_pattern = re.compile(r'env\.DB\.prepare\("((?:[^"\\]|\\.)*)"\)')
    for source_path in worker_sources:
        worker_source = source_path.read_text(encoding="utf-8")
        for match in sql_pattern.finditer(worker_source):
            sql = match.group(1)
            if not any(re.search(r"\b(?:UPDATE|INSERT INTO|FROM|JOIN)\s+" + re.escape(table) + r"\b", sql, re.I) for table in review_tables):
                continue
            placeholders = sql.count("?")
            try:
                db.execute("EXPLAIN " + sql, [None] * placeholders)
            except sqlite3.Error as exc:
                raise AssertionError(f"Worker visa/source SQL failed schema validation in {source_path.name}: {sql}: {exc}") from exc
            checked_sql += 1
    if checked_sql < 10:
        raise AssertionError(f"Expected at least 10 visa review SQL statements, checked {checked_sql}")

    print(f"SQLite D1 migration smoke passed: {len(applied)} migrations applied.")
    print(f"Latest migration: {applied[-1]}")
    db.close()

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        raise
