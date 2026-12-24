import importlib.util
import unittest
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from io import BytesIO

MODULE_PATH = Path(__file__).with_name("check_geonames_freshness.py")
SPEC = importlib.util.spec_from_file_location("geonames_freshness", MODULE_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class Response:
    def __init__(self, headers, status=200):
        self.headers = headers
        self.status = status
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return False


class GeoNamesFreshnessTests(unittest.TestCase):
    def test_current_sources_report_current_without_downloading(self):
        now = datetime(2026, 12, 24, 12, tzinfo=timezone.utc)
        modified = format_datetime(now - timedelta(hours=12), usegmt=True)
        report = MODULE.build_report(now, lambda request, timeout: Response({"Last-Modified": modified, "ETag": '"abc"' }))
        self.assertEqual(report["status"], "current")
        self.assertFalse(report["d1_modified"])
        self.assertFalse(report["automatic_import"])
        self.assertEqual(len(report["sources"]), 2)

    def test_old_source_is_stale(self):
        now = datetime(2026, 12, 24, 12, tzinfo=timezone.utc)
        modified = format_datetime(now - timedelta(hours=100), usegmt=True)
        report = MODULE.build_report(now, lambda request, timeout: Response({"Last-Modified": modified}))
        self.assertEqual(report["status"], "stale")
        self.assertTrue(all(item["status"] == "stale" for item in report["sources"]))

    def test_missing_last_modified_is_unknown_not_assumed_fresh(self):
        now = datetime(2026, 12, 24, 12, tzinfo=timezone.utc)
        report = MODULE.build_report(now, lambda request, timeout: Response({"ETag": '"opaque"'}))
        self.assertEqual(report["status"], "unknown")

    def test_http_method_fallback_uses_range_request(self):
        calls = []
        def opener(request, timeout):
            calls.append(request.get_method())
            if request.get_method() == "HEAD":
                raise HTTPError(request.full_url, 405, "Method Not Allowed", {}, BytesIO())
            return Response({"Last-Modified": format_datetime(datetime(2026,12,24,11,tzinfo=timezone.utc),usegmt=True)})
        result = MODULE.inspect_source("test", "https://download.geonames.org/test.zip", datetime(2026,12,24,12,tzinfo=timezone.utc), opener)
        self.assertEqual(calls, ["HEAD", "GET"])
        self.assertEqual(result["status"], "current")

    def test_network_error_is_unknown(self):
        result = MODULE.inspect_source("test", "https://download.geonames.org/test.zip", datetime.now(timezone.utc), lambda request, timeout: (_ for _ in ()).throw(URLError("offline")))
        self.assertEqual(result["status"], "unknown")
        self.assertIn("offline", result["error"])


if __name__ == "__main__":
    unittest.main()
