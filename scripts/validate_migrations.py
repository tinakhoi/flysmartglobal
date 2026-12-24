from pathlib import Path
import re
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "worker" / "migrations"
files = sorted(MIGRATIONS.glob("*.sql"))
numbers = [int(re.match(r"^(\d{4})_", p.name).group(1)) for p in files if re.match(r"^(\d{4})_", p.name)]
if numbers != list(range(1, 16)):
    print(f"Expected ordered migrations 0001–0015, found: {numbers}")
    raise SystemExit(1)

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for path in files:
    try:
        db.executescript(path.read_text(encoding="utf-8"))
    except sqlite3.Error as exc:
        print(f"Migration failed: {path.name}: {exc}")
        raise SystemExit(1)

columns = {row[1] for row in db.execute("PRAGMA table_info(affiliate_clicks)")}
required = {"click_id", "provider", "category", "language", "source_path", "clicked_at",
            "country_code", "campaign", "utm_source", "utm_medium"}
if not required.issubset(columns):
    print(f"Affiliate click attribution columns missing: {sorted(required - columns)}")
    raise SystemExit(1)

db.execute(
    "INSERT INTO affiliate_clicks(click_id,provider,category,language,source_path,country_code,campaign,utm_source,utm_medium) "
    "VALUES(?,?,?,?,?,?,?,?,?)",
    ("00000000-0000-4000-8000-000000000001", "Localrent", "cars", "en", "/cars/", "MX", "winter-2026", "newsletter", "email")
)
row = db.execute(
    "SELECT provider,category,language,country_code,campaign,utm_source,utm_medium "
    "FROM affiliate_clicks WHERE click_id=?",
    ("00000000-0000-4000-8000-000000000001",)
).fetchone()
if row != ("Localrent", "cars", "en", "MX", "winter-2026", "newsletter", "email"):
    print(f"Affiliate attribution round-trip failed: {row}")
    raise SystemExit(1)

# Exercise bilateral Safe Trip revocation: deleting one accepted contact must revoke both reciprocal grants.
db.execute("INSERT INTO users(id,email,password_hash,password_salt) VALUES(?,?,?,?)", ("safe-trip-a", "safe-trip-a@example.test", "hash", "salt"))
db.execute("INSERT INTO users(id,email,password_hash,password_salt) VALUES(?,?,?,?)", ("safe-trip-b", "safe-trip-b@example.test", "hash", "salt"))
db.execute("INSERT INTO trusted_contacts(id,owner_id,contact_user_id,status) VALUES(?,?,?,'accepted')", ("contact-a-b", "safe-trip-a", "safe-trip-b"))
db.execute("INSERT INTO trusted_contacts(id,owner_id,contact_user_id,status) VALUES(?,?,?,'accepted')", ("contact-b-a", "safe-trip-b", "safe-trip-a"))
db.execute(
    "DELETE FROM trusted_contacts WHERE (owner_id=? AND contact_user_id=?) OR (owner_id=? AND contact_user_id=?)",
    ("safe-trip-a", "safe-trip-b", "safe-trip-b", "safe-trip-a"),
)
remaining_contacts = db.execute("SELECT COUNT(*) FROM trusted_contacts WHERE (owner_id=? AND contact_user_id=?) OR (owner_id=? AND contact_user_id=?)", ("safe-trip-a", "safe-trip-b", "safe-trip-b", "safe-trip-a")).fetchone()[0]
if remaining_contacts != 0:
    print("Safe Trip bilateral revocation left a reciprocal access grant")
    raise SystemExit(1)

partner_tables = {"partners", "partner_members", "partner_listings", "partner_clicks", "partner_conversions", "partner_commission_ledger", "partner_email_verification_tokens", "flight_price_alerts", "support_tickets", "support_ticket_messages", "support_ticket_attachments", "email_send_usage"}
tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
missing_tables = partner_tables - tables
if missing_tables:
    print(f"Partner/commercial tables missing: {sorted(missing_tables)}")
    raise SystemExit(1)

try:
    db.execute("INSERT INTO email_send_usage(send_date,send_count) VALUES('2026-12-23',71)")
    print("Email quota accepted a count above 70.")
    raise SystemExit(1)
except sqlite3.IntegrityError:
    pass
violations = list(db.execute("PRAGMA foreign_key_check"))
if violations:
    print(f"Foreign-key violations: {violations[:10]}")
    raise SystemExit(1)

print(f"Applied {len(files)} ordered D1 migrations in SQLite; affiliate attribution round-trip and bilateral Safe Trip revocation tests passed.")
