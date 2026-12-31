#!/usr/bin/env python3
"""Apply every D1 migration to a clean SQLite database in migration order."""
from pathlib import Path
import re
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"
pattern = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")


def validate_migration_versions(versions):
    if len(versions) != len(set(versions)):
        raise AssertionError("D1 migration version prefixes must be unique")
    if versions != sorted(versions):
        raise AssertionError("D1 migrations must be applied in ascending version order")
    return True


def main():
    files = sorted(p for p in MIGRATIONS.iterdir() if pattern.match(p.name))
    if not files:
        raise AssertionError("No numbered D1 migrations were found")

    # Wrangler tracks named migrations; gaps are valid, duplicate/out-of-order versions are not.
    versions = [path.name[:4] for path in files]
    validate_migration_versions(versions)
    assert validate_migration_versions(["0001", "0002", "0044"]) is True
    for invalid in (["0001", "0001"], ["0002", "0001"]):
        try:
            validate_migration_versions(invalid)
        except AssertionError:
            pass
        else:
            raise AssertionError(f"Invalid D1 migration sequence was accepted: {invalid}")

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
    }
    for table, required_columns in expected.items():
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
        actual = {row[1] for row in rows}
        missing = required_columns - actual
        if missing:
            raise AssertionError(f"{table} is missing columns after migrations: {sorted(missing)}")

    if not any(name.startswith("0033_") for name in applied):
        raise AssertionError("Migration 0033 legal-source evidence migration was not applied")

    # Parse and EXPLAIN the review SQL used by the Worker. This validates
    # statement syntax and referenced columns against the migrated schema.
    worker_sources = [
        ROOT / "src" / "index.js",
        ROOT / "src" / "visa-engine.js",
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
