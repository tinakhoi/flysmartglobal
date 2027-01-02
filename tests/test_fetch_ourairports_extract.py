import csv
import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import fetch_ourairports_extract as fetcher

CSV = ("id,ident,type,name,latitude_deg,longitude_deg,iso_country\n"
       "1,MMMX,large_airport,Mexico City International,19.4363,-99.0721,MX\n").encode()

class FakeResponse:
    def __init__(self, body, url=None):
        self.body, self.offset = body, 0
        self.headers = {"Content-Length": str(len(body))}
        self.url = url or fetcher.DATA_URL
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def geturl(self): return self.url
    def read(self, size=-1):
        if size < 0: size = len(self.body)
        chunk = self.body[self.offset:self.offset + size]
        self.offset += len(chunk)
        return chunk

class OurAirportsFetchTests(unittest.TestCase):
    def test_fetches_csv_and_writes_pending_provenance(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "airports.csv"
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(CSV)) as request:
                result = fetcher.fetch_extract(target)
            self.assertEqual(request.call_args.args[0].full_url, fetcher.DATA_URL)
            self.assertEqual(target.read_bytes(), CSV)
            sidecar = json.loads(Path(str(target) + ".provenance.json").read_text())
            self.assertEqual(result["archive_sha256"], hashlib.sha256(CSV).hexdigest())
            self.assertEqual(sidecar["source_review_status"], "pending_review")
            self.assertEqual(sidecar["license_review_status"], "pending_review")
            self.assertEqual(sidecar["publication_status"], "not_published")

    def test_rejects_redirect_outside_allowed_host(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen",
                              return_value=FakeResponse(CSV, "https://evil.example/airports.csv")):
                with self.assertRaisesRegex(ValueError, "redirected"):
                    fetcher.fetch_extract(Path(directory) / "airports.csv")

    def test_rejects_oversize_and_leaves_no_output(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(CSV)):
                with self.assertRaisesRegex(ValueError, "download limit"):
                    fetcher.fetch_extract(Path(directory) / "airports.csv", max_bytes=10)
            self.assertFalse((Path(directory) / "airports.csv").exists())

    def test_rejects_invalid_header(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(b"hello\nworld\n")):
                with self.assertRaisesRegex(ValueError, "missing required"):
                    fetcher.fetch_extract(Path(directory) / "airports.csv")
            self.assertFalse((Path(directory) / "airports.csv").exists())

    def test_refuses_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "airports.csv"
            target.write_bytes(b"existing")
            with patch.object(fetcher.urllib.request, "urlopen", return_value=FakeResponse(CSV)):
                with self.assertRaises(FileExistsError):
                    fetcher.fetch_extract(target)
            self.assertEqual(target.read_bytes(), b"existing")

if __name__ == "__main__":
    unittest.main()
