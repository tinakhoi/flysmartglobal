import io
import json
import tempfile
import unittest
import sys
import zipfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import fetch_naturalearth_extract as fetcher


def archive_bytes():
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("ne_10m_populated_places.shp", b"synthetic shp")
        archive.writestr("ne_10m_populated_places.dbf", b"synthetic dbf")
    return output.getvalue()


class FakeResponse:
    def __init__(self, body, url=None):
        self.body, self.offset = body, 0
        self.headers = {"Content-Length": str(len(body))}
        self.url = url or fetcher.BASE_URL

    def __enter__(self): return self
    def __exit__(self, *args): return False
    def geturl(self): return self.url
    def read(self, size=-1):
        if size < 0: size = len(self.body)
        chunk = self.body[self.offset:self.offset + size]
        self.offset += len(chunk)
        return chunk


class NaturalEarthAcquisitionTests(unittest.TestCase):
    def test_downloads_official_layer_and_records_sha256_provenance(self):
        payload = archive_bytes()
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "naturalearth.zip"
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(payload)) as request:
                result = fetcher.fetch_extract(target)
            self.assertEqual(request.call_args.args[0].full_url, fetcher.BASE_URL)
            self.assertEqual(target.read_bytes(), payload)
            sidecar = json.loads(Path(str(target) + ".provenance.json").read_text())
            self.assertEqual(result["archive_sha256"], sidecar["archive_sha256"])
            self.assertEqual(result["archive_bytes"], len(payload))
            self.assertEqual(sidecar["dataset_layer"], "ne_10m_populated_places")
            self.assertEqual(sidecar["dataset_version"], "5.1.2")
            self.assertEqual(sidecar["source_review_status"], "pending_review")
            self.assertEqual(sidecar["license_review_status"], "pending_review")
            self.assertEqual(sidecar["publication_status"], "not_published")

    def test_rejects_redirect_outside_official_host(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "naturalearth.zip"
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(archive_bytes(), "https://evil.example/data.zip")):
                with self.assertRaisesRegex(ValueError, "redirected outside"):
                    fetcher.fetch_extract(target)
            self.assertFalse(target.exists())

    def test_rejects_oversized_download_before_promoting_output(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "naturalearth.zip"
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(archive_bytes())):
                with self.assertRaisesRegex(ValueError, "download limit"):
                    fetcher.fetch_extract(target, max_bytes=10)
            self.assertFalse(target.exists())

    def test_rejects_bad_zip_and_missing_required_members(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "naturalearth.zip"
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(b"not a zip")):
                with self.assertRaises(zipfile.BadZipFile):
                    fetcher.fetch_extract(target)
            self.assertFalse(target.exists())
            wrong = io.BytesIO()
            with zipfile.ZipFile(wrong, "w") as archive:
                archive.writestr("wrong.shp", b"x")
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(wrong.getvalue())):
                with self.assertRaisesRegex(ValueError, "missing the expected"):
                    fetcher.fetch_extract(target)
            self.assertFalse(target.exists())

    def test_refuses_to_overwrite_existing_archive_or_sidecar(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "naturalearth.zip"
            target.write_bytes(b"existing")
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(archive_bytes())):
                with self.assertRaises(FileExistsError):
                    fetcher.fetch_extract(target)
            self.assertEqual(target.read_bytes(), b"existing")


if __name__ == "__main__":
    unittest.main()
