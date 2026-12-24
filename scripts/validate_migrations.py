from pathlib import Path
import re
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "worker" / "migrations"
files = sorted(MIGRATIONS.glob("*.sql"))
numbers = [int(re.match(r"^(\d{4})_", p.name).group(1)) for p in files if re.match(r"^(\d{4})_", p.name)]
if numbers != list(range(1, 11)):
    print(f"Expected ordered migrations 0001–0010, found: {numbers}")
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

violations = list(db.execute("PRAGMA foreign_key_check"))
if violations:
    print(f"Foreign-key violations: {violations[:10]}")
    raise SystemExit(1)

print(f"Applied {len(files)} ordered D1 migrations in SQLite; affiliate campaign/country attribution schema and round-trip test passed.")
