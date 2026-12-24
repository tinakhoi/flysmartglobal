#!/usr/bin/env python3
"""Apply every ordered Cloudflare D1 migration to SQLite in memory as a CI smoke test."""
from pathlib import Path
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "worker" / "migrations"
files = sorted(MIGRATIONS.glob("*.sql"))
expected = ["0001_initial.sql","0002_safe_trip.sql","0003_wallet_ledger_foundation.sql","0004_safe_trip_expiry.sql","0005_safe_trip_ride_details.sql","0006_affiliate_clicks.sql","0007_legal_source_monitor.sql","0008_trip_client_sync.sql","0009_travel_safety_official_sources.sql","0010_partner_hub.sql","0011_flight_price_alerts.sql","0012_partner_onboarding.sql","0013_support_center.sql","0014_email_send_quota.sql"]
actual = [p.name for p in files]
if actual != expected:
    print("Migration sequence mismatch.")
    print("Expected:", expected)
    print("Actual:  ", actual)
    raise SystemExit(1)

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for path in files:
    try:
        db.executescript(path.read_text(encoding="utf-8"))
    except sqlite3.Error as exc:
        print(f"Migration failed: {path.name}: {exc}")
        raise SystemExit(1)

required_tables = {"users", "flight_price_alerts", "partners", "partner_commission_ledger", "partner_email_verification_tokens", "support_tickets", "support_ticket_messages", "support_ticket_attachments", "email_send_usage"}
tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
missing = required_tables - tables
if missing:
    print("Missing required tables:", ", ".join(sorted(missing)))
    raise SystemExit(1)

required_indexes = {"idx_flight_price_alerts_active_route", "idx_partner_commission_single_reversal"}
indexes = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='index'")}
missing_indexes = required_indexes - indexes
if missing_indexes:
    print("Missing required indexes:", ", ".join(sorted(missing_indexes)))
    raise SystemExit(1)

violations = list(db.execute("PRAGMA foreign_key_check"))
if violations:
    print("Foreign-key violations:", violations[:10])
    raise SystemExit(1)

# The shared transactional-email quota must atomically stop at 70 attempts per UTC day.
quota_sql = "INSERT INTO email_send_usage(send_date,send_count) VALUES(?,1) ON CONFLICT(send_date) DO UPDATE SET send_count=send_count+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE send_count < ? RETURNING send_count"
for _ in range(70):
    row = db.execute(quota_sql, ("2026-12-23", 70)).fetchone()
    if row is None:
        print("Email quota stopped before the configured daily cap.")
        raise SystemExit(1)
blocked = db.execute(quota_sql, ("2026-12-23", 70)).fetchone()
count = db.execute("SELECT send_count FROM email_send_usage WHERE send_date=?", ("2026-12-23",)).fetchone()[0]
if blocked is not None or count != 70:
    print("Email quota did not enforce the 70-attempt daily cap.")
    raise SystemExit(1)

print(f"Applied {len(files)} D1 migrations successfully; required tables, uniqueness indexes, foreign keys and email quota are valid.")
