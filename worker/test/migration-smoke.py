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
        "travel_safe_licenses": {"license_key", "version", "rights_json", "review_status", "reviewed_by", "reviewed_at"},
        "travel_safe_sources": {"source_key", "homepage_url", "license_id", "source_status", "verification_status", "reviewed_by", "reviewed_at"},
        "businesses": {"legal_name", "display_name", "country_code", "lifecycle_status", "verification_status"},
        "business_members": {"business_id", "user_id", "member_role", "status"},
        "business_applications": {"business_id", "status", "submitted_at", "reviewed_by"},
        "business_branches": {"business_id", "branch_name", "status", "verification_status"},
        "business_documents": {"business_id", "application_id", "document_type", "storage_key", "document_status"},
        "business_application_events": {"application_id", "event_type", "actor_user_id"},
    }
    for table, required_columns in expected.items():
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
        actual = {row[1] for row in rows}
        missing = required_columns - actual
        if missing:
            raise AssertionError(f"{table} is missing columns after migrations: {sorted(missing)}")

    if not any(name.startswith("0033_") for name in applied):
        raise AssertionError("Migration 0033 legal-source evidence migration was not applied")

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
        ROOT / "src" / "merchant-registration.js",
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
        "business_categories",
        "businesses",
        "business_members",
        "business_applications",
        "business_branches",
        "business_documents",
        "business_application_events",
        "store_profiles",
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
