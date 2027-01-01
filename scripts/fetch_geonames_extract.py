#!/usr/bin/env python3
"""Fetch and attest an official GeoNames country extract without approving it.

The downloaded archive and sidecar provenance manifest are candidate inputs only.
This tool never changes source/licence review status and never publishes a pack.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import tempfile
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

BASE_URL = "https://download.geonames.org/export/dump/"
ALLOWED_HOST = "download.geonames.org"
MAX_DOWNLOAD_BYTES = 256 * 1024 * 1024
MAX_MEMBER_BYTES = 512 *  1024 * 1024
CHUNK_BYTES = 1024 * 1024
SOURCE_ID = "geonames"
LICENSE_ID = "cc-by-4.0"


def _validate_url(url: str, country_code: str) -> str:
    expected = BASE_URL + country_code + ".zip"
    parsed = urlparse(url)
    if url != expected or parsed.scheme != "https" or parsed.hostname != ALLOWED_HOST:
        raise ValueError("Only the official HTTPS GeoNames country ZIP URL is permitted.")
    return expected


def fetch_extract(country_code: str, output: Path, manifest_path: Path | None = None,
                  *, max_bytes: int = MAX_DOWNLOAD_BYTES) -> dict:
    country = country_code.upper()
    if not re.fullmatch(r"[A-Z]{2}", country):
        raise ValueError("country code must be ISO alpha-2.")
    if max_bytes < 1 or max_bytes > MAX_DOWNLOAD_BYTES:
        raise ValueError("download limit must be between 1 byte and 256 MiB.")
    url = _validate_url(BASE_URL + country + ".zip", country)
    manifest_path = manifest_path or output.with_suffix(output.suffix + ".provenance.json")
    if output.resolve() == manifest_path.resolve():
        raise ValueError("archive and provenance manifest paths must differ.")
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    archive_tmp = None
    manifest_tmp = None
    digest = hashlib.sha256()
    total = 0
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".geonames-", delete=False) as temp:
            archive_tmp = Path(temp.name)
            request = urllib.request.Request(url, headers={"User-Agent": "FLYSMARTGLOBAL-TravelPack/1.0"})
            with urllib.request.urlopen(request, timeout=30) as response:
                final = urlparse(response.geturl())
                if final.scheme != "https" or final.hostname != ALLOWED_HOST:
                    raise ValueError("GeoNames download redirected outside the approved HTTPS host.")
                declared = response.headers.get("Content-Length")
                if declared is not None:
                    try:
                        declared_size = int(declared)
                    except ValueError as exc:
                        raise ValueError("GeoNames response has an invalid Content-Length.") from exc
                    if declared_size < 1 or declared_size > max_bytes:
                        raise ValueError("GeoNames archive exceeds the configured download limit.")
                while True:
                    chunk = response.read(CHUNK_BYTES)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError("GeoNames archive exceeds the configured download limit.")
                    digest.update(chunk)
                    temp.write(chunk)
                if declared is not None and total != declared_size:
                    raise ValueError("GeoNames response length does not match Content-Length.")
            temp.flush()
            os.fsync(temp.fileno())
        if total == 0:
            raise ValueError("GeoNames returned an empty archive.")
        with zipfile.ZipFile(archive_tmp) as archive:
            matches = [item for item in archive.infolist() if item.filename == country + ".txt"]
            if len(matches) != 1 or matches[0].file_size > MAX_MEMBER_BYTES:
                raise ValueError(f"Archive must contain exactly one {country}.txt member within size limits.")
            bad_member = archive.testzip()
            if bad_member:
                raise ValueError("GeoNames ZIP failed CRC validation.")
        retrieved_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        record = {
            "schema_version": 1,
            "source_id": SOURCE_ID,
            "license_id": LICENSE_ID,
            "country_code": country,
            "dataset_url": url,
            "retrieved_at": retrieved_at,
            "archive_file": output.name,
            "archive_bytes": total,
            "archive_sha256": digest.hexdigest(),
            "archive_member": country + ".txt",
            "license_review_status": "pending_review",
            "source_review_status": "pending_review",
            "publication_status": "not_published",
            "notes": "Candidate extract only. Preserve this manifest with the source archive. Human review of dataset scope and upstream provenance is required before pack generation."
        }
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=manifest_path.parent,
                                         prefix=".geonames-manifest-", delete=False) as temp:
            manifest_tmp = Path(temp.name)
            json.dump(record, temp, ensure_ascii=False, indent=2)
            temp.write("\n")
            temp.flush()
            os.fsync(temp.fileno())
        if output.exists() or manifest_path.exists():
            raise FileExistsError("output archive or provenance manifest already exists; refusing to overwrite.")
        os.replace(archive_tmp, output)
        archive_tmp = None
        os.replace(manifest_tmp, manifest_path)
        manifest_tmp = None
        return record
    finally:
        if archive_tmp:
            archive_tmp.unlink(missing_ok=True)
        if manifest_tmp:
            manifest_tmp.unlink(missing_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--country-code", required=True, help="ISO alpha-2 country code.")
    parser.add_argument("--output", type=Path, required=True, help="Destination ZIP path.")
    parser.add_argument("--manifest", type=Path, help="Optional provenance sidecar path.")
    args = parser.parse_args()
    try:
        print(json.dumps(fetch_extract(args.country_code, args.output, args.manifest), indent=2))
        return 0
    except Exception as exc:
        parser.exit(2, f"GeoNames acquisition failed: {exc}\n")


if __name__ == "__main__":
    raise SystemExit(main())
