import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import import_ourairports

class OurAirportsImportTests(unittest.TestCase):
    def make_input(self, directory):
        path = Path(directory) / "airports.csv"
        body = ("id,ident,type,name,latitude_deg,longitude_deg,iso_country,iata_code,gps_code,municipality,iso_region,elevation_ft,scheduled_service\n"
                "1,MMMX,large_airport,Mexico City International,19.4363,-99.0721,MX,MEX,MMMX,Mexico City,MX-DIF,7316,yes\n"
                "2,TEST,small_airport,Invalid coordinate,999,0,MX,,,Test,MX-DIF,,no\n"
                "3,TEST2,closed,Former Airport,10,20,MX,,,Old Town,MX-DIF,,no\n").encode()
        path.write_bytes(body)
        manifest = {"source_id":"ourairports","license_id":"ourairports-public-domain",
                    "archive_sha256":hashlib.sha256(body).hexdigest(),"archive_bytes":len(body),
                    "publication_status":"not_published"}
        Path(str(path)+".provenance.json").write_text(json.dumps(manifest))
        return path

    def test_normalizes_airport_codes_and_preserves_source_reported_status(self):
        with tempfile.TemporaryDirectory() as directory:
            source = self.make_input(directory)
            output = Path(directory) / "normalized.json"
            count = import_ourairports.normalize(source, output)
            records = json.loads(output.read_text())
            self.assertEqual(count, 2)
            self.assertEqual(records[0]["iata_code"], "MEX")
            self.assertEqual(records[0]["icao_code"], "MMMX")
            self.assertEqual(records[0]["verification_status"], "source_reported")
            self.assertEqual(records[0]["category"], "airport")
            self.assertEqual(records[1]["airport_type"], "closed")

    def test_rejects_tampered_csv(self):
        with tempfile.TemporaryDirectory() as directory:
            source = self.make_input(directory)
            source.write_text(source.read_text()+"tamper")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                import_ourairports.normalize(source, Path(directory)/"out.json")

    def test_rejects_missing_provenance(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory)/"airports.csv"
            source.write_text("id,ident,type,name,latitude_deg,longitude_deg,iso_country\n")
            with self.assertRaisesRegex(ValueError, "sidecar"):
                import_ourairports.normalize(source, Path(directory)/"out.json")

    def test_rejects_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            source = self.make_input(directory)
            output = Path(directory)/"out.json"
            output.write_text("[]")
            with self.assertRaises(FileExistsError):
                import_ourairports.normalize(source, output)

if __name__ == "__main__":
    unittest.main()
