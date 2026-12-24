import importlib.util
import sqlite3
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).with_name("import_geonames_destinations.py")
SPEC = importlib.util.spec_from_file_location("geonames_import", MODULE_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def city_row(geo_id, name, ascii_name, country, population, feature="P"):
    values = [str(geo_id), name, ascii_name, "", "19.4", "-99.1", feature, "PPL", country, "", "09", "", "", "", str(population), "", "2200", "America/Mexico_City", "2026-12-20"]
    return "\t".join(values)


class GeoNamesImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.cities = self.root / "cities15000.txt"
        self.countries = self.root / "countryInfo.txt"
        self.alternates = self.root / "alternateNamesV2.txt"
        country_rows = []
        for code, iso3, numeric, name, capital, geonameid in (
            ("MX", "MEX", "484", "Mexico", "Mexico City", "3996063"),
            ("US", "USA", "840", "United States", "Washington", "6252001"),
        ):
            row = [""] * 19
            row[0], row[1], row[2], row[3] = code, iso3, numeric, code
            row[4], row[5], row[16] = name, capital, geonameid
            country_rows.append("\t".join(row))
        self.countries.write_text("# ISO\tISO3\tISO-Numeric\tfips\tCountry\tCapital\tArea\tPopulation\tContinent\ttld\tCurrencyCode\tCurrencyName\tPhone\tPostalCodeFormat\tPostalCodeRegex\tLanguages\tgeonameid\n" + "\n".join(country_rows) + "\n", encoding="utf-8")
        self.cities.write_text(
            city_row(123, "Ciudad de México", "Mexico City", "MX", 9000000) + "\n"
            + city_row(456, "San Francisco", "San Francisco", "US", 800000) + "\n"
            + city_row(789, "Small Town", "Small Town", "MX", 1200) + "\n"
            + city_row(999, "Non populated feature", "Non populated feature", "MX", 500000, feature="A") + "\n",
            encoding="utf-8",
        )
        self.alternates.write_text(
            "1\t123\tes\tCiudad de México\t1\t0\t0\t0\n"
            + "2\t123\tvi\tThành phố Mexico\t1\t0\t0\t0\n"
            + "3\t3996063\tes\tMéxico\t1\t0\t0\t0\n",
            encoding="utf-8",
        )

    def tearDown(self):
        self.temp.cleanup()

    def test_filters_population_feature_class_and_country(self):
        sql_text, manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        self.assertEqual(manifest["city_count"], 2)
        self.assertEqual(manifest["country_count"], 2)
        self.assertIn("geonames-city-123", sql_text)
        self.assertIn("geonames-city-456", sql_text)
        self.assertNotIn("geonames-city-789", sql_text)
        self.assertNotIn("geonames-city-999", sql_text)

    def test_uses_source_alternates_without_fabricating_translations(self):
        sql_text, _ = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        self.assertIn("'es','Ciudad de México'", sql_text)
        self.assertIn("'vi','Thành phố Mexico'", sql_text)
        self.assertIn("'es','San Francisco'", sql_text)
        self.assertIn("'vi','San Francisco'", sql_text)

    def test_all_records_are_draft_and_provenance_is_recorded(self):
        sql_text, manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        self.assertIn("'draft'", sql_text)
        self.assertIn("GeoNames (CC BY 4.0)", sql_text)
        self.assertIn("https://www.geonames.org/", sql_text)
        self.assertEqual(manifest["license"], "Creative Commons Attribution 4.0 International (CC BY 4.0)")
        self.assertTrue(manifest["commercial_use_allowed"])
        self.assertTrue(manifest["attribution_required"])
        self.assertFalse(manifest["published_automatically"])
        self.assertEqual(len(manifest["input_sha256"]["cities"]), 64)

    def test_import_batch_is_deterministic_and_tracks_only_new_rows(self):
        first_sql, first_manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        second_sql, second_manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        self.assertEqual(first_manifest["batch_id"], second_manifest["batch_id"])
        self.assertIn("INSERT OR IGNORE INTO destination_import_batches", first_sql)
        self.assertIn("destination_import_batches(id,provider,source_url,license,attribution_text,checked_at,country_codes_json,manifest_json,status)", first_sql)
        self.assertIn("status,import_batch_id", first_sql)
        self.assertIn("reviewed_at,import_batch_id", first_sql)
        self.assertIn(first_manifest["batch_id"], first_sql)
        self.assertEqual(first_sql, second_sql)

    def test_generated_sql_applies_with_batch_provenance_and_is_repeatable(self):
        sql_text, manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        db = sqlite3.connect(":memory:")
        db.executescript("""
            PRAGMA foreign_keys = ON;
            CREATE TABLE destination_import_batches (
                id TEXT PRIMARY KEY, provider TEXT NOT NULL, source_url TEXT NOT NULL,
                license TEXT NOT NULL, attribution_text TEXT NOT NULL, checked_at TEXT NOT NULL,
                country_codes_json TEXT NOT NULL, manifest_json TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('applied','rollback_blocked','rolled_back'))
            );
            CREATE TABLE destinations (
                id TEXT PRIMARY KEY, parent_id TEXT, kind TEXT NOT NULL, country_code TEXT NOT NULL,
                slug TEXT NOT NULL, latitude REAL, longitude REAL, source_name TEXT NOT NULL,
                source_url TEXT NOT NULL, source_checked_at TEXT NOT NULL, status TEXT NOT NULL,
                import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL
            );
            CREATE TABLE destination_translations (
                destination_id TEXT NOT NULL, language TEXT NOT NULL, name TEXT NOT NULL,
                intro TEXT NOT NULL, seo_title TEXT NOT NULL, meta_description TEXT NOT NULL,
                content_json TEXT NOT NULL, reviewed_at TEXT,
                import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL,
                UNIQUE(destination_id, language)
            );
        """)
        db.executescript(sql_text)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destination_import_batches").fetchone()[0], 1)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destinations WHERE import_batch_id=?", (manifest["batch_id"],)).fetchone()[0], 4)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destination_translations WHERE import_batch_id=?", (manifest["batch_id"],)).fetchone()[0], 12)
        db.executescript(sql_text)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destination_import_batches").fetchone()[0], 1)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destinations").fetchone()[0], 4)
        db.close()

    def _rollback_database(self, external_reference=False):
        sql_text, manifest = MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.executescript("""
            CREATE TABLE destination_import_batches (id TEXT PRIMARY KEY, provider TEXT NOT NULL, source_url TEXT NOT NULL, license TEXT NOT NULL, attribution_text TEXT NOT NULL, checked_at TEXT NOT NULL, country_codes_json TEXT NOT NULL, manifest_json TEXT NOT NULL, status TEXT NOT NULL, rolled_back_at TEXT);
            CREATE TABLE destinations (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES destinations(id) ON DELETE RESTRICT, kind TEXT NOT NULL, country_code TEXT NOT NULL, slug TEXT NOT NULL, latitude REAL, longitude REAL, source_name TEXT NOT NULL, source_url TEXT NOT NULL, source_checked_at TEXT NOT NULL, status TEXT NOT NULL, import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL);
            CREATE TABLE destination_translations (destination_id TEXT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE, language TEXT NOT NULL, name TEXT NOT NULL, intro TEXT NOT NULL, seo_title TEXT NOT NULL, meta_description TEXT NOT NULL, content_json TEXT NOT NULL, reviewed_at TEXT, import_batch_id TEXT REFERENCES destination_import_batches(id) ON DELETE SET NULL, UNIQUE(destination_id,language));
            CREATE TABLE businesses (id TEXT PRIMARY KEY, primary_destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL);
            CREATE TABLE business_locations (id TEXT PRIMARY KEY, destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL);
            CREATE TABLE business_services (id TEXT PRIMARY KEY, destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL);
            CREATE TABLE marketplace_offers (id TEXT PRIMARY KEY, destination_id TEXT REFERENCES destinations(id) ON DELETE SET NULL);
        """)
        db.executescript(sql_text)
        if external_reference:
            db.execute("INSERT INTO businesses(id,primary_destination_id) VALUES('external-business','geonames-city-123')")
            db.commit()
        return db, manifest

    def test_guarded_rollback_removes_only_batch_rows_and_keeps_audit_record(self):
        db, manifest = self._rollback_database()
        rollback_sql = MODULE.build_rollback(manifest["batch_id"])
        db.executescript(rollback_sql)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destinations WHERE import_batch_id=?", (manifest["batch_id"],)).fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destination_translations WHERE import_batch_id=?", (manifest["batch_id"],)).fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT status FROM destination_import_batches WHERE id=?", (manifest["batch_id"],)).fetchone()[0], "rolled_back")
        db.close()

    def test_guarded_rollback_refuses_external_business_references(self):
        db, manifest = self._rollback_database(external_reference=True)
        with self.assertRaises(sqlite3.IntegrityError):
            db.executescript(MODULE.build_rollback(manifest["batch_id"]))
        self.assertFalse(db.in_transaction)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destinations WHERE import_batch_id=?", (manifest["batch_id"],)).fetchone()[0], 4)
        self.assertEqual(db.execute("SELECT status FROM destination_import_batches WHERE id=?", (manifest["batch_id"],)).fetchone()[0], "applied")
        db.close()

    def test_reconciliation_reports_batch_counts_and_draft_integrity(self):
        db, manifest = self._rollback_database()
        report = db.execute(MODULE.build_reconciliation(manifest["batch_id"])).fetchone()
        self.assertEqual(report["batch_id"], manifest["batch_id"]) if isinstance(report, sqlite3.Row) else self.assertEqual(report[0], manifest["batch_id"])
        self.assertEqual(report[1], "applied")
        self.assertEqual(report[3], 4)
        self.assertEqual(report[4], 4)
        self.assertEqual(report[5], 0)
        self.assertEqual(report[6], 12)
        self.assertEqual(report[7], 0)
        db.close()

    def test_import_refuses_a_batch_that_was_rolled_back(self):
        db, manifest = self._rollback_database()
        db.executescript(MODULE.build_rollback(manifest["batch_id"]))
        with self.assertRaises(sqlite3.IntegrityError):
            db.executescript(MODULE.build_import(self.cities, self.countries, self.alternates, {"MX", "US"}, 15000, "2026-12-24")[0])
        self.assertFalse(db.in_transaction)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM destinations").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT status FROM destination_import_batches WHERE id=?", (manifest["batch_id"],)).fetchone()[0], "rolled_back")
        db.close()
    def test_rollback_rejects_untrusted_batch_ids(self):
        with self.assertRaises(ValueError):
            MODULE.build_rollback("anything'; DROP TABLE destinations;--")
    def test_missing_country_data_fails_closed(self):
        with self.assertRaises(ValueError):
            MODULE.build_import(self.cities, self.countries, None, {"MX", "JP"}, 15000, "2026-12-24")


if __name__ == "__main__":
    unittest.main()
