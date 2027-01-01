import json
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0, str(ROOT / "scripts"))
import import_geonames as MODULE


def row(geoname_id="1", name="Mexico City", country="MX", feature_class="P", feature_code="PPLC", population="9209944"):
    values = [geoname_id,name,"Mexico City","Ciudad de Mexico,CDMX","19.4326","-99.1332",
              feature_class,feature_code,country,"","","","","",population,"","","America/Mexico_City","2026-12-30"]
    return "\t".join(values)


class GeoNamesImportTests(unittest.TestCase):
    def test_parses_populated_place_with_aliases_and_provenance(self):
        record = MODULE.parse_row(row().split("\t"), "MX")
        self.assertEqual(record["id"], "geonames-1")
        self.assertEqual(record["category"], "locality")
        self.assertEqual(record["country_code"], "MX")
        self.assertEqual(record["names"], ["Mexico City", "Ciudad de Mexico", "CDMX"])
        self.assertEqual(record["verification_status"], "source_reported")
        self.assertEqual(record["license_id"], "cc-by-4.0")

    def test_filters_non_populated_features_and_other_country(self):
        self.assertIsNone(MODULE.parse_row(row(feature_class="A").split("\t"), "MX"))
        self.assertIsNone(MODULE.parse_row(row(country="US").split("\t"), "MX"))

    def test_imports_official_country_zip_to_atomic_json(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "MX.zip"
            output = root / "places.json"
            with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as handle:
                handle.writestr("MX.txt", row()+"\n"+row("2","Puebla",feature_code="PPLA",population="1500000")+"\n")
            count = MODULE.convert_file(archive, output, "MX", 0, 100)
            self.assertEqual(count, 2)
            records = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(records[0]["id"], "geonames-1")
            self.assertEqual(records[1]["id"], "geonames-2")

    def test_rejects_empty_dataset_without_replacing_previous_output(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "MX.zip"
            output = root / "places.json"
            output.write_text("previous", encoding="utf-8")
            with zipfile.ZipFile(archive, "w") as handle:
                handle.writestr("MX.txt", row(feature_class="A")+"\n")
            with self.assertRaisesRegex(ValueError, "no valid populated-place"):
                MODULE.convert_file(archive, output, "MX", 0, 100)
            self.assertEqual(output.read_text(encoding="utf-8"), "previous")

    def test_enforces_record_limit_and_preserves_previous_output(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "MX.zip"
            output = root / "places.json"
            output.write_text("previous", encoding="utf-8")
            with zipfile.ZipFile(archive, "w") as handle:
                handle.writestr("MX.txt", row()+"\n"+row("2","Puebla")+"\n")
            with self.assertRaisesRegex(ValueError, "exceed configured limit"):
                MODULE.convert_file(archive, output, "MX", 0, 1)
            self.assertEqual(output.read_text(encoding="utf-8"), "previous")

    def test_rejects_zip_missing_selected_country_member(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "MX.zip"
            with zipfile.ZipFile(archive, "w") as handle:
                handle.writestr("US.txt", row(country="US")+"\n")
            with self.assertRaisesRegex(ValueError, "MX.txt"):
                MODULE.convert_file(archive, root / "out.json", "MX", 0, 100)


if __name__ == "__main__":
    unittest.main()
