import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "scripts" / "build_travel_pack.py"


class TravelPackBuilderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.sources = self.root / "sources.json"
        self.licenses = self.root / "licenses.json"
        self.input = self.root / "places.json"
        self.output = self.root / "pack.json"
        self.sources.write_text(json.dumps({"version":"test-1","sources":[{
            "id":"fixture","license_id":"fixture-license","allowed_hosts":["data.example.test"],
            "review_status":"approved","reviewed_by":"test-reviewer","reviewed_at":"2026-12-31T00:00:00Z",
            "evidence_urls":["https://data.example.test/review/source"]
        }]}), encoding="utf-8")
        self.licenses.write_text(json.dumps({"version":"test-1","licenses":[{
            "id":"fixture-license","commercial_use":True,"storage":True,"modification":True,
            "redistribution":True,"share_alike":False,"attribution":"Synthetic test fixture","version":"1.0",
            "review_status":"approved","reviewed_by":"test-reviewer","reviewed_at":"2026-12-31T00:00:00Z",
            "evidence_urls":["https://data.example.test/review/license"]
        }]}), encoding="utf-8")
        self.place = {
            "id":"fixture-1","name":"Fixture Hospital","category":"hospital",
            "latitude":19.4,"longitude":-99.1,"country_code":"MX","source_id":"fixture",
            "source_url":"https://data.example.test/place/1","license_id":"fixture-license",
            "verification_status":"source_reported"
        }
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")

    def run_builder(self, extra=None):
        command = [sys.executable, str(BUILDER), "--input", str(self.input),
                   "--sources", str(self.sources), "--licenses", str(self.licenses),
                   "--output", str(self.output), "--pack-id", "test-mx",
                   "--version", "1.0.0", "--scope", "destination",
                   "--country-code", "MX", "--region", "Test Region"]
        if extra:
            command.extend(extra)
        return subprocess.run(command, capture_output=True, text=True)

    def test_checksum_json_matches_browser_number_format(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("travel_pack_builder", BUILDER)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        value = [19.0, 1e-7, 1e20, 1e21]
        self.assertEqual(module.canonical_json(value).decode("utf-8"),
                         '[19,1e-7,100000000000000000000,1e+21]')

    def test_builds_valid_pack_and_digest(self):
        result = self.run_builder()
        self.assertEqual(result.returncode, 0, result.stderr)
        package = json.loads(self.output.read_text(encoding="utf-8"))
        self.assertEqual(package["manifest"]["schema_version"], 1)
        self.assertEqual(package["manifest"]["scope"], "destination")
        self.assertEqual(len(package["manifest"]["places_sha256"]), 64)
        self.assertEqual(package["places"][0]["id"], "fixture-1")
    def test_accepts_complete_offline_location_category_taxonomy(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("travel_pack_builder_categories", BUILDER)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        required = {
            "atm", "bank", "police_station", "fire_station", "ambulance_station",
            "hospital", "clinic", "urgent_care", "pharmacy", "embassy", "consulate",
            "hotel", "hostel", "restaurant", "supermarket", "market", "night_market",
            "airport", "bus_station", "train_station", "ferry_terminal", "tourist_attraction",
            "emergency_shelter", "emergency_services", "immigration_office", "border_crossing",
            "taxi_stand", "taxi_service", "taxi_company", "ride_hailing_pickup",
            "cinema", "stadium", "park", "national_park", "playground", "sports_centre",
            "swimming_pool", "theatre", "museum", "art_gallery", "zoo", "aquarium",
            "amusement_park", "beach", "campground", "hiking_trail",
            "airport_terminal", "airport_shuttle", "bus_stop", "tram_station", "subway_station",
            "transit_hub", "railway_station", "ferry", "marina", "cruise_terminal", "resort",
            "guest_house", "motel", "serviced_apartment", "vacation_rental", "luggage_storage",
            "travel_agency", "ticket_office", "tourist_district", "landmark", "viewpoint",
            "scenic_spot", "historic_site", "religious_site", "temple", "church", "mosque",
            "shopping_street", "souvenir_shop", "mobile_phone_shop", "sim_card_shop",
            "internet_cafe", "public_shower", "drinking_water", "locker", "rest_area",
            "botanical_garden", "waterfall", "lake", "mountain", "island", "diving_site",
            "surf_spot", "ski_resort", "golf_course", "concert_venue", "event_venue",
            "nightlife", "bar", "pharmacy_24h", "medical_centre", "urgent_pharmacy",
        }
        self.assertTrue(required.issubset(module.CATEGORIES), sorted(required - module.CATEGORIES))
        for category in sorted(module.CATEGORIES):
            with self.subTest(category=category):
                self.place["category"] = category
                self.input.write_text(json.dumps([self.place]), encoding="utf-8")
                result = self.run_builder()
                self.assertEqual(result.returncode, 0, result.stderr)
                package = json.loads(self.output.read_text(encoding="utf-8"))
                self.assertEqual(package["places"][0]["category"], category)

    def test_builds_ed25519_signed_pack_when_private_key_is_supplied(self):
        import base64
        import importlib.util
        import shutil
        import tempfile
        if not shutil.which("openssl"):
            self.skipTest("OpenSSL is unavailable")
        with tempfile.TemporaryDirectory() as temp_dir:
            private_key = Path(temp_dir) / "ed25519-private.pem"
            public_key = Path(temp_dir) / "ed25519-public.pem"
            subprocess.run(["openssl", "genpkey", "-algorithm", "ED25519", "-out", str(private_key)], check=True)
            subprocess.run(["openssl", "pkey", "-in", str(private_key), "-pubout", "-out", str(public_key)], check=True)
            result = self.run_builder(["--signing-key", str(private_key), "--key-id", "ci-test-key"])
            self.assertEqual(result.returncode, 0, result.stderr)
            package = json.loads(self.output.read_text(encoding="utf-8"))
            signature = package["manifest"].pop("signature")
            self.assertEqual(signature["algorithm"], "Ed25519")
            self.assertEqual(signature["key_id"], "ci-test-key")
            spec = importlib.util.spec_from_file_location("travel_pack_builder_signed", BUILDER)
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            payload = Path(temp_dir) / "manifest.json"
            signature_file = Path(temp_dir) / "manifest.sig"
            payload.write_bytes(module.canonical_json(package["manifest"]))
            signature_file.write_bytes(base64.b64decode(signature["value"], validate=True))
            verified = subprocess.run([
                "openssl", "pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", str(public_key),
                "-in", str(payload), "-sigfile", str(signature_file)
            ], capture_output=True, text=True)
            self.assertEqual(verified.returncode, 0, verified.stderr)

    def test_signing_arguments_must_be_paired(self):
        result = self.run_builder(["--key-id", "missing-private-key"])
        self.assertEqual(result.returncode, 2)
        self.assertIn("must be supplied together", result.stderr)

    def test_rejects_empty_pack(self):
        self.input.write_text("[]", encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("empty Travel Pack", result.stderr)

    def test_rejects_unspecified_license_version(self):
        license_doc = json.loads(self.licenses.read_text(encoding="utf-8"))
        license_doc["licenses"][0]["version"] = "unspecified"
        self.licenses.write_text(json.dumps(license_doc), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("exact licence version", result.stderr)

    def test_rejects_missing_license_evidence(self):
        license_doc = json.loads(self.licenses.read_text(encoding="utf-8"))
        license_doc["licenses"][0]["evidence_urls"] = []
        self.licenses.write_text(json.dumps(license_doc), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("HTTPS review evidence URL", result.stderr)

    def test_rejects_unreviewed_source_or_license(self):
        source = json.loads(self.sources.read_text(encoding="utf-8"))
        source["sources"][0]["review_status"] = "pending_review"
        self.sources.write_text(json.dumps(source), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("not human-reviewed", result.stderr)

    def test_rejects_missing_redistribution_right(self):
        license_doc = json.loads(self.licenses.read_text(encoding="utf-8"))
        license_doc["licenses"][0]["redistribution"] = False
        self.licenses.write_text(json.dumps(license_doc), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("redistribution", result.stderr)

    def test_rejects_source_host_mismatch(self):
        self.place["source_url"] = "https://unapproved.example.test/place/1"
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("not allow-listed", result.stderr)

    def test_rejects_duplicate_ids(self):
        self.input.write_text(json.dumps([self.place, self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("Duplicate place id", result.stderr)

    def test_rejects_place_outside_destination_country(self):
        self.place["country_code"] = "US"
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("selected country_code", result.stderr)

    def test_rejects_boolean_coordinates(self):
        self.place["latitude"] = True
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("must be numeric", result.stderr)

    def test_verified_records_require_reviewer_evidence(self):
        self.place["verification_status"] = "verified"
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("verified_at", result.stderr)


    def test_odbl_registry_has_exact_version_and_remains_pending_human_approval(self):
        licenses = json.loads((ROOT / "travel-safe/registries/license-registry.json").read_text(encoding="utf-8"))
        record = next(item for item in licenses["licenses"] if item["id"] == "odbl-1.0")
        self.assertEqual(record["version"], "1.0")
        self.assertTrue(record["share_alike"])
        self.assertIsNone(record["share_alike_compliance"])
        self.assertEqual(record["review_status"], "pending_review")
        self.assertIsNone(record["reviewed_by"])
        self.assertIsNone(record["reviewed_at"])

    def test_geonames_cc_by_4_registry_is_precise_but_still_requires_human_approval(self):
        sources = json.loads((ROOT / "travel-safe/registries/source-registry.json").read_text(encoding="utf-8"))
        licenses = json.loads((ROOT / "travel-safe/registries/license-registry.json").read_text(encoding="utf-8"))
        source = next(item for item in sources["sources"] if item["id"] == "geonames")
        license_record = next(item for item in licenses["licenses"] if item["id"] == "cc-by-4.0")
        self.assertEqual(source["license_id"], "cc-by-4.0")
        self.assertEqual(license_record["version"], "4.0")
        for field in ("commercial_use", "storage", "modification", "redistribution"):
            self.assertIs(license_record[field], True)
        self.assertEqual(source["review_status"], "pending_review")
        self.assertEqual(license_record["review_status"], "pending_review")
        self.assertIsNone(source["reviewed_by"])
        self.assertIsNone(license_record["reviewed_by"])
        self.assertTrue(any("geonames.org/export" in url for url in source["evidence_urls"]))
        self.assertTrue(any("creativecommons.org/licenses/by/4.0" in url for url in license_record["evidence_urls"]))

    def test_geonames_records_cannot_ship_before_human_source_and_license_review(self):
        source_doc = json.loads((ROOT / "travel-safe/registries/source-registry.json").read_text(encoding="utf-8"))
        license_doc = json.loads((ROOT / "travel-safe/registries/license-registry.json").read_text(encoding="utf-8"))
        source = next(item for item in source_doc["sources"] if item["id"] == "geonames")
        license_record = next(item for item in license_doc["licenses"] if item["id"] == "cc-by-4.0")
        source["allowed_hosts"] = ["geonames.org"]
        self.sources.write_text(json.dumps({"version":"test","sources":[source]}), encoding="utf-8")
        self.licenses.write_text(json.dumps({"version":"test","licenses":[license_record]}), encoding="utf-8")
        self.place.update({"source_id":"geonames","source_url":"https://download.geonames.org/export/dump/MX.zip","license_id":"cc-by-4.0"})
        self.input.write_text(json.dumps([self.place]), encoding="utf-8")
        result = self.run_builder()
        self.assertEqual(result.returncode, 2)
        self.assertIn("not human-reviewed", result.stderr)


if __name__ == "__main__":
    unittest.main()
