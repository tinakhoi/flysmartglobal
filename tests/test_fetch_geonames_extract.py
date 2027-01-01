import io
import json
import tempfile
import unittest
import sys
import zipfile
from pathlib import Path
from unittest.mock import patch

# Running this file directly puts tests/, not the repository root, on sys.path.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import fetch_geonames_extract as fetcher


def archive_bytes(country="MX"):
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(country + ".txt", "geonames test extract")
    return output.getvalue()


class FakeResponse:
    def __init__(self, body, url=None):
        self.body = body
        self.offset = 0
        self.headers = {"Content-Length": str(len(body))}
        self.url = url or fetcher.BASE_URL + "MX.zip"

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def geturl(self):
        return self.url

    def read(self, size=-1):
        if size < 0:
            size = len(self.body)
        chunk = self.body[self.offset:self.offset + size]
        self.offset += len(chunk)
        return chunk


class GeoNamesAcquisitionTests(unittest.TestCase):
    def test_downloads_official_country_extract_and_records_provenance(self):
        payload = archive_bytes()
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "MX.zip"
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(payload)) as request:
                result = fetcher.fetch_extract("mx", target)
            self.assertEqual(request.call_args.args[0].full_url, fetcher.BASE_URL + "MX.zip")
            self.assertEqual(target.read_bytes(), payload)
            sidecar = json.loads(Path(str(target) + ".provenance.json").read_text())
            self.assertEqual(result["archive_sha256"], sidecar["archive_sha256"])
            self.assertEqual(result["archive_bytes"], len(payload))
            self.assertEqual(sidecar["license_review_status"], "pending_review")
            self.assertEqual(sidecar["publication_status"], "not_published")

    def test_rejects_redirect_outside_official_host(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(archive_bytes(), "https://evil.example/MX.zip")):
                with self.assertRaisesRegex(ValueError, "redirected"):
                    fetcher.fetch_extract("MX", Path(directory) / "MX.zip")
            self.assertFalse((Path(directory) / "MX.zip").exists())

    def test_rejects_oversized_download_before_writing_more_than_limit(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(archive_bytes())):
                with self.assertRaisesRegex(ValueError, "download limit"):
                    fetcher.fetch_extract("MX", Path(directory) / "MX.zip", max_bytes=10)
            self.assertFalse((Path(directory) / "MX.zip").exists())

    def test_rejects_wrong_country_member_and_preserves_no_output(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(archive_bytes("US"))):
                with self.assertRaisesRegex(ValueError, "MX.txt"):
                    fetcher.fetch_extract("MX", Path(directory) / "MX.zip")
            self.assertFalse((Path(directory) / "MX.zip").exists())

    def test_refuses_to_overwrite_existing_archive_or_sidecar(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "MX.zip"
            target.write_bytes(b"existing")
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(archive_bytes())):
                with self.assertRaises(FileExistsError):
                    fetcher.fetch_extract("MX", target)
            self.assertEqual(target.read_bytes(), b"existing")

    def test_rejects_invalid_country_code(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaisesRegex(ValueError, "ISO alpha-2"):
                fetcher.fetch_extract("../", Path(directory) / "bad.zip")


if __name__ == "__main__":
    unittest.main()
