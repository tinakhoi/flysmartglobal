#!/usr/bin/env python3
"""Download and attest the public-domain OurAirports airport CSV.

This is a candidate-data fetcher only: it never marks records verified, approves
licensing, or publishes a Travel Pack.
"""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import os
import tempfile
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

SOURCE_ID = "ourairports"
LICENSE_ID = "ourairports-public-domain"
SOURCE_URL = "https://ourairports.com/data/"
DATA_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv"
ALLOWED_HOSTS = {"davidmegginson.github.io"}
MAX_DOWNLOAD_BYTES = 64 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024
REQUIRED_COLUMNS = {"id", "ident", "type", "name", "latitude_deg", "longitude_deg", "iso_country"}

def fetch_extract(output: Path, manifest_path: Path | None = None, *, max_bytes: int = MAX_DOWNLOAD_BYTES) -> dict:
    if max_bytes < 1 or max_bytes > MAX_DOWNLOAD_BYTES:
        raise ValueError("download limit must be between 1 byte and 64 MiB.")
    parsed = urlparse(DATA_URL)
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_HOSTS:
        raise ValueError("Only the official documented OurAirports HTTPS data host is permitted.")
    manifest_path = manifest_path or output.with_suffix(output.suffix + ".provenance.json")
    if output.resolve() == manifest_path.resolve():
        raise ValueError("CSV and provenance manifest paths must differ.")
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    csv_tmp = manifest_tmp = None
    digest, total = hashlib.sha256(), 0
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".ourairports-", delete=False) as temp:
            csv_tmp = Path(temp.name)
            request = urllib.request.Request(DATA_URL, headers={"User-Agent": "FLYSMARTGLOBAL-TravelSafe/1.0"})
            with urllib.request.urlopen(request, timeout=45) as response:
                final = urlparse(response.geturl())
                if final.scheme != "https" or final.hostname not in ALLOWED_HOSTS:
                    raise ValueError("OurAirports download redirected outside the approved HTTPS host.")
                declared = response.headers.get("Content-Length")
                declared_size = None
                if declared is not None:
                    try:
                        declared_size = int(declared)
                    except ValueError as exc:
                        raise ValueError("OurAirports response has an invalid Content-Length.") from exc
                    if declared_size < 1 or declared_size > max_bytes:
                        raise ValueError("OurAirports CSV exceeds the configured download limit.")
                while True:
                    chunk = response.read(CHUNK_BYTES)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError("OurAirports CSV exceeds the configured download limit.")
                    digest.update(chunk)
                    temp.write(chunk)
                if declared_size is not None and total != declared_size:
                    raise ValueError("OurAirports response length does not match Content-Length.")
            temp.flush()
            os.fsync(temp.fileno())
        if total == 0:
            raise ValueError("OurAirports returned an empty CSV.")
        # Validate UTF-8 CSV header and at least one syntactically readable row.
        with csv_tmp.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            if not reader.fieldnames or not REQUIRED_COLUMNS.issubset(set(reader.fieldnames)):
                raise ValueError("OurAirports CSV is missing required airport columns.")
            first = next(reader, None)
            if first is None or not first.get("id") or not first.get("ident"):
                raise ValueError("OurAirports CSV has no valid first airport record.")
        record = {
            "schema_version": 1, "source_id": SOURCE_ID, "license_id": LICENSE_ID,
            "source_url": SOURCE_URL, "dataset_url": DATA_URL,
            "retrieved_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
            "archive_file": output.name, "archive_bytes": total, "archive_sha256": digest.hexdigest(),
            "dataset": "airports.csv", "license_statement": "OurAirports states all data downloads are public domain.",
            "source_review_status": "pending_review", "license_review_status": "pending_review",
            "publication_status": "not_published",
            "notes": "Community-maintained reference dataset with no accuracy warranty. IATA codes may be absent or non-unique; retain source identifiers and validate operational airport status independently."
        }
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=manifest_path.parent, prefix=".ourairports-manifest-", delete=False) as temp:
            manifest_tmp = Path(temp.name)
            json.dump(record, temp, ensure_ascii=False, indent=2)
            temp.write("\n")
            temp.flush()
            os.fsync(temp.fileno())
        if output.exists() or manifest_path.exists():
            raise FileExistsError("output CSV or provenance manifest already exists; refusing to overwrite.")
        os.replace(csv_tmp, output); csv_tmp = None
        os.replace(manifest_tmp, manifest_path); manifest_tmp = None
        return record
    finally:
        if csv_tmp: csv_tmp.unlink(missing_ok=True)
        if manifest_tmp: manifest_tmp.unlink(missing_ok=True)

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--manifest", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(fetch_extract(args.output, args.manifest), indent=2))
        return 0
    except Exception as exc:
        parser.exit(2, f"OurAirports acquisition failed: {exc}\n")

if __name__ == "__main__":
    raise SystemExit(main())
