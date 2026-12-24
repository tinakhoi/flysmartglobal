#!/usr/bin/env python3
"""Apply every Cloudflare D1 migration to a fresh in-memory SQLite database.

This catches ordering errors, missing prerequisites, invalid SQL, and broken
foreign-key relationships before a migration is considered ready for staging.
It does not connect to or modify any Cloudflare database.
"""
from pathlib import Path
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "worker" / "migrations"


def main() -> int:
    files = sorted(MIGRATIONS.glob("[0-9][0-9][0-9][0-9]_*.sql"))
    if not files:
        print("ERROR: no numbered SQL migrations found", file=sys.stderr)
        return 1

    expected = list(range(1, len(files) + 1))
    actual = [int(path.name[:4]) for path in files]
    if actual != expected:
        print(f"ERROR: migration sequence has a gap or duplicate: {actual}", file=sys.stderr)
        return 1

    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    try:
        for path in files:
            print(f"Applying {path.name}")
            try:
                db.executescript(path.read_text(encoding="utf-8"))
            except sqlite3.Error as exc:
                raise RuntimeError(f"{path.name} failed: {exc}") from exc

        required_tables = {
            "users",
            "trips",
            "businesses",
            "destinations",
            "service_categories",
            "country_registry",
            "support_tickets",
            "partner_applications",
            "account_action_tokens",
            "business_listing_reports",
            "business_claim_requests",
            "business_listing_history",
        }
        actual_tables = {
            row[0]
            for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        missing = sorted(required_tables - actual_tables)
        if missing:
            raise RuntimeError(f"required tables missing after migrations: {missing}")

        violations = list(db.execute("PRAGMA foreign_key_check"))
        if violations:
            raise RuntimeError(f"foreign-key violations: {violations[:10]}")

        integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"SQLite integrity_check failed: {integrity}")

        print(
            f"PASS: {len(files)} migrations applied; "
            f"{len(actual_tables)} tables present; foreign keys and integrity OK."
        )
        print("NOTE: this is an isolated schema test, not a production D1 migration.")
        return 0
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
