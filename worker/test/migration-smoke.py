#!/usr/bin/env python3
"""Apply every D1 migration to a clean SQLite database in migration order."""
from pathlib import Path
import json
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
        "travel_safe_licenses": {"license_key", "rights_json", "review_status", "reviewed_by", "reviewed_at"},
        "travel_safe_sources": {"source_key", "license_id", "source_status", "verification_status", "reviewed_by", "reviewed_at"},
        "travel_safe_registry_audit": {"entity_type", "entity_id", "actor_user_id", "evidence_url", "note"},
        "user_profiles": {"user_id", "username", "display_name", "profile_visibility", "discoverable_by_username"},
        "authentication_methods": {"user_id", "method_type", "identifier_normalized", "provider_subject", "credential_hash", "credential_algorithm"},
        "verification_challenges": {"purpose", "channel", "destination_hash", "challenge_hash", "expires_at", "failed_attempts", "max_attempts", "consumed_at"},
        "user_devices": {"user_id", "platform", "trusted_at", "last_seen_at", "revoked_at"},
        "user_sessions": {"user_id", "device_id", "refresh_token_hash", "token_family_id", "expires_at", "revoked_at"},
        "security_events": {"user_id", "device_id", "event_type", "severity", "source_ip_hash", "user_agent_hash"},
        "connect_identifiers": {"user_id", "identifier_type", "identifier_value", "discoverable", "revoked_at"},
        "device_key_bundles": {"device_id", "identity_public_key", "signed_prekey_public", "signed_prekey_signature", "key_fingerprint"},
        "device_prekeys": {"device_id", "prekey_id", "public_key", "consumed_at"},
        "registration_drafts": {"email", "username", "display_name", "password_hash", "password_salt", "password_iterations", "expires_at"},
    }
    for table, required_columns in expected.items():
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
        actual = {row[1] for row in rows}
        missing = required_columns - actual
        if missing:
            raise AssertionError(f"{table} is missing columns after migrations: {sorted(missing)}")

    if not any(name.startswith("0033_") for name in applied):
        raise AssertionError("Migration 0033 legal-source evidence migration was not applied")
    if "0041_travel_safe_source_license_registry.sql" not in applied:
        raise AssertionError("Travel Safe source and licence governance migration was not applied")

    if "0043_connect_registration_drafts.sql" not in applied:
        raise AssertionError("Connect verified registration drafts migration was not applied")

    if "0042_flysmart_connect_identity_foundation.sql" not in applied:
        raise AssertionError("FLYSMART CONNECT identity foundation migration was not applied")

    auth_methods = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='authentication_methods'").fetchone()
    if not auth_methods or not all(value in auth_methods[0] for value in ("google", "apple", "passkey")):
        raise AssertionError("Authentication methods must support Google, Apple, and passkeys")
    key_schema = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='device_key_bundles'").fetchone()
    if not key_schema or "identity_public_key" not in key_schema[0] or "private_key" in key_schema[0].lower():
        raise AssertionError("Server key-bundle schema must expose public key material only")
    challenge_schema = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='verification_challenges'").fetchone()
    if not challenge_schema or "max_attempts BETWEEN 1 AND 10" not in challenge_schema[0]:
        raise AssertionError("Verification challenges must enforce a bounded attempt limit")

    source_schema = db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='travel_safe_sources'").fetchone()
    if not source_schema or "'needs_review'" not in source_schema[0]:
        raise AssertionError("Travel Safe source registry must accept the needs_review decision state")
    travel_sources = db.execute("SELECT source_key,source_status,verification_status,license_id FROM travel_safe_sources ORDER BY source_key").fetchall()
    if len(travel_sources) != 2 or any(row[1] != "candidate" or row[2] != "source_reported" for row in travel_sources):
        raise AssertionError("Travel Safe candidate sources must remain unapproved and source-reported")
    geonames = db.execute("SELECT rights_json,review_status FROM travel_safe_licenses WHERE license_key='cc-by-unspecified'").fetchone()
    if not geonames or geonames[1] != "pending" or json.loads(geonames[0]).get("redistribution_allowed") is not None:
        raise AssertionError("GeoNames licence must remain pending until redistribution rights and exact version are reviewed")
    osm = db.execute("SELECT rights_json,review_status FROM travel_safe_licenses WHERE license_key='odbl-1.0'").fetchone()
    if not osm or osm[1] != "pending" or json.loads(osm[0]).get("share_alike_required") is not True:
        raise AssertionError("OSM ODbL candidate must preserve share-alike obligations and remain pending")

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
