import hashlib
import json
import struct
import tempfile
import unittest
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import import_naturalearth as module


def shp_bytes(points, shape_type=1):
    records = []
    for index, point in enumerate(points, start=1):
        content = struct.pack("<i", shape_type)
        if shape_type == 1 and point is not None:
            lon, lat = point
            content += struct.pack("<dd", lon, lat)
        else:
            content += b"\0" * 16
        records.append(struct.pack(">ii", index, len(content) // 2) + content)
    body = b"".join(records)
    header = bytearray(100)
    header[0:4] = struct.pack(">i", 9994)
    header[24:28] = struct.pack(">i", (100 + len(body)) // 2)
    header[28:32] = struct.pack("<i", 1000)
    header[32:36] = struct.pack("<i", shape_type)
    header[36:68] = struct.pack("<dddd", -100.0, 10.0, -90.0, 30.0)
    header[68:100] = struct.pack("<dddd", 0.0, 0.0, 0.0, 0.0)
    return bytes(header) + body


def dbf_bytes(rows):
    fields = [
        ("NE_ID", "N", 10, 0), ("NAME", "C", 40, 0),
        ("NAMEASCII", "C", 40, 0), ("NAMEALT", "C", 40, 0),
        ("ISO_A2", "C", 2, 0), ("POP_MAX", "N", 10, 0),
        ("FEATURECLA", "C", 40, 0)
    ]
    header_len = 32 + 32 * len(fields) + 1
    record_len = 1 + sum(field[2] for field in fields)
    header = bytearray(32)
    header[0] = 0x03
    header[4:8] = struct.pack("<I", len(rows))
    header[8:10] = struct.pack("<H", header_len)
    header[10:12] = struct.pack("<H", record_len)
    descriptors = bytearray()
    for name, kind, width, decimals in fields:
        descriptor = bytearray(32)
        descriptor[:len(name)] = name.encode("ascii")
        descriptor[11] = ord(kind)
        descriptor[16] = width
        descriptor[17] = decimals
        descriptors.extend(descriptor)
    output = bytes(header) + bytes(descriptors) + b"\r"
    for row in rows:
        record = bytearray(b" ")
        for name, kind, width, decimals in fields:
            value = str(row.get(name, ""))
            raw = value.encode("utf-8")
            record.extend(raw.rjust(width, b" ") if kind == "N" else raw.ljust(width, b" "))
        output += bytes(record)
    return output


def write_archive(path, rows, points, shape_type=1):
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(module.LAYER + ".shp", shp_bytes(points, shape_type))
        archive.writestr(module.LAYER + ".dbf", dbf_bytes(rows))
        archive.writestr(module.LAYER + ".cpg", "UTF-8")


def write_manifest(path, archive):
    raw = archive.read_bytes()
    manifest = {
        "schema_version": 1, "source_id": module.SOURCE_ID, "license_id": module.LICENSE_ID,
        "dataset_layer": module.LAYER, "dataset_version": module.VERSION,
        "archive_bytes": len(raw), "archive_sha256": hashlib.sha256(raw).hexdigest(),
        "publication_status": "not_published",
        "source_review_status": "pending_review", "license_review_status": "pending_review"
    }
    Path(str(path) + ".provenance.json").write_text(json.dumps(manifest), encoding="utf-8")


class NaturalEarthImportTests(unittest.TestCase):
    def rows(self):
        return [
            {"NE_ID": 1, "NAME": "México City", "NAMEASCII": "Mexico City", "NAMEALT": "CDMX, Ciudad de México",
             "ISO_A2": "MX", "POP_MAX": 9209944, "FEATURECLA": "Admin-0 capital"},
            {"NE_ID": 2, "NAME": "Puebla", "NAMEASCII": "Puebla", "ISO_A2": "MX",
             "POP_MAX": 1500000, "FEATURECLA": "Admin-1 capital"}
        ]

    def test_normalizes_populated_place_points_and_retains_source_provenance(self):
        records = module.normalize(shp_bytes([(-99.1332, 19.4326), (-98.2063, 19.0414)]),
                                   dbf_bytes(self.rows()))
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]["id"], "naturalearth-ne-10m-populated-places-1")
        self.assertEqual(records[0]["name"], "México City")
        self.assertEqual(records[0]["category"], "locality")
        self.assertEqual(records[0]["country_code"], "MX")
        self.assertIn("Mexico City", records[0]["names"])
        self.assertEqual(records[0]["verification_status"], "source_reported")
        self.assertEqual(records[0]["license_id"], module.LICENSE_ID)
        self.assertEqual(records[0]["population"], 9209944)

    def test_import_requires_matching_acquisition_manifest_and_sha256(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "naturalearth.zip"
            output = root / "places.json"
            write_archive(archive, self.rows(), [(-99.1332, 19.4326), (-98.2063, 19.0414)])
            with self.assertRaisesRegex(FileNotFoundError, "provenance"):
                module.convert_file(archive, output)
            write_manifest(archive, archive)
            archive.write_bytes(archive.read_bytes() + b"tampered")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                module.convert_file(archive, output)
            self.assertFalse(output.exists())

    def test_imports_archive_atomically_and_marks_records_source_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "naturalearth.zip"
            output = root / "places.json"
            write_archive(archive, self.rows(), [(-99.1332, 19.4326), (-98.2063, 19.0414)])
            write_manifest(archive, archive)
            count = module.convert_file(archive, output)
            self.assertEqual(count, 2)
            records = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(records[1]["name"], "Puebla")
            self.assertTrue(all(row["verification_status"] == "source_reported" for row in records))

    def test_rejects_shp_dbf_count_mismatch_and_non_point_geometry(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "naturalearth.zip"
            output = root / "places.json"
            write_archive(archive, self.rows(), [(-99.1332, 19.4326)])
            write_manifest(archive, archive)
            with self.assertRaisesRegex(ValueError, "feature counts do not match"):
                module.convert_file(archive, output)
            write_archive(archive, self.rows(), [(-99.1332, 19.4326), (-98.2063, 19.0414)], shape_type=3)
            write_manifest(archive, archive)
            with self.assertRaisesRegex(ValueError, "Expected a complete ESRI Point"):
                module.convert_file(archive, output)
            self.assertFalse(output.exists())

    def test_rejects_duplicate_feature_ids_and_invalid_coordinates(self):
        rows = self.rows()
        rows[1]["NE_ID"] = 1
        with self.assertRaisesRegex(ValueError, "duplicate stable feature IDs"):
            module.normalize(shp_bytes([(-99.1332, 19.4326), (-98.2063, 19.0414)]), dbf_bytes(rows))
        with self.assertRaisesRegex(ValueError, "out-of-range coordinates"):
            module.normalize(shp_bytes([(200.0, 91.0)]), dbf_bytes([self.rows()[0]]))

    def test_rejects_empty_or_oversized_output_without_synthetic_records(self):
        with self.assertRaisesRegex(ValueError, "No valid populated-place"):
            module.normalize(shp_bytes([None]), dbf_bytes([{"NE_ID": 1, "NAME": "", "ISO_A2": "MX"}]))
        with self.assertRaisesRegex(ValueError, "max_records"):
            module.normalize(shp_bytes([(-99.1, 19.4)]), dbf_bytes([self.rows()[0]]), max_records=0)


if __name__ == "__main__":
    unittest.main()
