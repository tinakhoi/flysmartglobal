import importlib.util
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("geonames_import", ROOT / "scripts" / "import_geonames.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def row(overrides=None):
    values = ["1","Mexico City","Mexico City","Ciudad de Mexico,CDMX","19.4326","-99.1332",
              "P","PPLC","MX","","","","","","9209944","","","America/Mexico_City","2026-12-30"]
    for key, value in (overrides or {}).items():
        values[key] = value
    return "\t".join(values)


class GeoNamesImportTests(unittest.TestCase):
    def test_imports_populated_place_with_aliases_and_provenance(self):
        record = MODULE.parse_row(row(), 1000, "MX")
        self.assertEqual(record["id"], "geonames-1")
        self.assertEqual(record["category"], "locality")
        self.assertEqual(record["country_code"], "MX")
        self.assertEqual(record["names"], ["Ciudad de Mexico", "CDMX"])
        self.assertEqual(record["population"], 9209944)
        self.assertEqual(record["verification_status"], "source_reported")
        self.assertEqual(record["license_id"], "cc-by-unspecified")

    def test_filters_non_populated_features_low_population_and_other_country(self):
        self.assertIsNone(MODULE.parse_row(row({6:"A"}), 0, "MX"))
        self.assertIsNone(MODULE.parse_row(row({14:"100"}), 1000, "MX"))
        self.assertIsNone(MODULE.parse_row(row({8:"US"}), 0, "MX"))

    def test_streams_country_dump_to_normalized_json(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "MX.txt"
            output = Path(directory) / "places.json"
            source.write_text(row()+"\n"+row({0:"2",1:"Small Town",2:"Small Town",14:"500"})+"\n",encoding="utf-8")
            count = MODULE.convert_file(source,output,1000,"MX")
            self.assertEqual(count,1)
            import json
            self.assertEqual(json.loads(output.read_text(encoding="utf-8"))[0]["id"],"geonames-1")


if __name__ == "__main__":
    unittest.main()
