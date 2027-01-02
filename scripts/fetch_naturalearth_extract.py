#!/usr/bin/env python3
"""Fetch the official Natural Earth 10m populated-places archive and attest provenance.

This acquisition step never approves a licence or publishes a Travel Pack.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
import tempfile
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

BASE_URL = "https://www.naturalearthdata.com/http/www.naturalearthdata.com/download/10m/cultural/ne_10m_populated_places.zip"
ALLOWED_HOSTS = {"naturalearthdata.com", "www.naturalearthdata.com"}
LAYER = "ne_10m_populated_places"
VERSION = "5.1.2"
SOURCE_ID = "naturalearth"
LICENSE_ID = "natural-earth-public-domain"
MAX_DOWNLOAD_BYTES = 16 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024
REQUIRED_MEMBERS = {LAYER + ".shp", LAYER + ".dbf"}

def _validate_archive(path: Path) -> list[str]:
    with zipfile.ZipFile(path) as archive:
        names = [item.filename for item in archive.infolist() if not item.is_dir()]
        if any(Path(name).name != name for name in names):
            raise ValueError("Natural Earth ZIP contains an unsafe member path.")
        if not REQUIRED_MEMBERS.issubset(set(names)):
            raise ValueError("Natural Earth ZIP is missing the expected populated-places SHP/DBF members.")
        if sum(item.file_size for item in archive.infolist()) > MAX_UNCOMPRESSED_BYTES:
            raise ValueError("Natural Earth archive exceeds the uncompressed size limit.")
        bad = archive.testzip()
        if bad:
            raise ValueError("Natural Earth ZIP failed CRC validation.")
        return sorted(names)

def fetch_extract(output: Path, manifest_path: Path | None = None, *, max_bytes: int = MAX_DOWNLOAD_BYTES) -> dict:
    if max_bytes < 1 or max_bytes > MAX_DOWNLOAD_BYTES:
        raise ValueError("download limit must be between 1 byte and 16 MiB.")
    output = Path(output)
    manifest_path = Path(manifest_path) if manifest_path else output.with_suffix(output.suffix + ".provenance.json")
    if output.resolve() == manifest_path.resolve():
        raise ValueError("archive and provenance manifest paths must differ.")
    if output.exists() or manifest_path.exists():
        raise FileExistsError("output archive or provenance manifest already exists; refusing to overwrite.")
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    archive_tmp = manifest_tmp = None
    digest, total = hashlib.sha256(), 0
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".naturalearth-", delete=False) as temp:
            archive_tmp = Path(temp.name)
            request = urllib.request.Request(BASE_URL, headers={"User-Agent": "FLYSMARTGLOBAL-TravelPack/1.0"})
            with urllib.request.urlopen(request, timeout=30) as response:
                final = urlparse(response.geturl())
                if final.scheme != "https" or final.hostname not in ALLOWED_HOSTS:
                    raise ValueError("Natural Earth download redirected outside the official HTTPS host.")
                declared = response.headers.get("Content-Length")
                declared_size = None
                if declared is not None:
                    try:
                        declared_size = int(declared)
                    except ValueError as exc:
                        raise ValueError("Natural Earth response has invalid Content-Length.") from exc
                    if declared_size < 1 or declared_size > max_bytes:
                        raise ValueError("Natural Earth archive exceeds the configured download limit.")
                while True:
                    chunk = response.read(CHUNK_BYTES)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError("Natural Earth archive exceeds the configured download limit.")
                    digest.update(chunk)
                    temp.write(chunk)
                if declared_size is not None and total != declared_size:
                    raise ValueError("Natural Earth response length does not match Content-Length.")
            temp.flush()
            os.fsync(temp.fileno())
        if total == 0:
            raise ValueError("Natural Earth returned an empty archive.")
        members = _validate_archive(archive_tmp)
        retrieved = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        manifest = {
            "schema_version": 1, "source_id": SOURCE_ID, "license_id": LICENSE_ID,
            "dataset_layer": LAYER, "dataset_version": VERSION, "dataset_url": BASE_URL,
            "retrieved_at": retrieved, "archive_file": output.name, "archive_bytes": total,
            "archive_sha256": digest.hexdigest(), "archive_members": members,
            "source_review_status": "pending_review", "license_review_status": "pending_review",
            "publication_status": "not_published",
            "notes": "Candidate extract only. Preserve this sidecar with the original archive; human review of exact layers, terms snapshot and upstream thematic provenance is required before pack generation."
        }
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=manifest_path.parent, prefix=".naturalearth-manifest-", delete=False) as temp:
            manifest_tmp = Path(temp.name)
            json.dump(manifest, temp, ensure_ascii=False, indent=2)
            temp.write("\n")
            temp.flush()
            os.fsync(temp.fileno())
        os.replace(archive_tmp, output)
        archive_tmp = None
        os.replace(manifest_tmp, manifest_path)
        manifest_tmp = None
        return manifest
    finally:
        if archive_tmp:
            archive_tmp.unlink(missing_ok=True)
        if manifest_tmp:
            manifest_tmp.unlink(missing_ok=True)

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Destination ZIP path.")
    parser.add_argument("--manifest", type=Path, help="Optional provenance sidecar path.")
    args = parser.parse_args()
    try:
        print(json.dumps(fetch_extract(args.output, args.manifest), indent=2))
        return 0
    except Exception as exc:
        parser.exit(2, f"Natural Earth acquisition failed: {exc}\n")

if __name__ == "__main__":
    raise SystemExit(main())
