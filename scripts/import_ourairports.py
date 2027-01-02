#!/usr/bin/env python3
"""Normalize an attested OurAirports CSV into source-reported airport records."""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import math
import re
import sys
import tempfile
from pathlib import Path

SOURCE_ID = "ourairports"
LICENSE_ID = "ourairports-public-domain"
SOURCE_URL = "https://ourairports.com/data/"
REQUIRED = {"id", "ident", "type", "name", "latitude_deg", "longitude_deg", "iso_country"}
MAX_INPUT_BYTES = 64 * 1024 * 1024
MAX_RECORDS = 250_000

def normalize(input_path: Path, output_path: Path, max_records: int = MAX_RECORDS) -> int:
    if max_records < 1 or max_records > MAX_RECORDS:
        raise ValueError("max-records must be between 1 and 250000.")
    sidecar = Path(str(input_path) + ".provenance.json")
    if not input_path.is_file() or input_path.stat().st_size > MAX_INPUT_BYTES or not sidecar.is_file():
        raise ValueError("CSV or required acquisition provenance sidecar is missing or exceeds the size limit.")
    manifest = json.loads(sidecar.read_text(encoding="utf-8"))
    digest = hashlib.sha256(input_path.read_bytes()).hexdigest()
    if manifest.get("source_id") != SOURCE_ID or manifest.get("license_id") != LICENSE_ID:
        raise ValueError("OurAirports provenance manifest has an unexpected source or licence.")
    if manifest.get("archive_sha256") != digest or manifest.get("archive_bytes") != input_path.stat().st_size:
        raise ValueError("OurAirports CSV does not match its provenance SHA-256/size.")
    if manifest.get("publication_status") != "not_published":
        raise ValueError("OurAirports candidate manifest has an invalid publication status.")
    count, seen = 0, set()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with input_path.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if not reader.fieldnames or not REQUIRED.issubset(set(reader.fieldnames)):
            raise ValueError("OurAirports CSV is missing required columns.")
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", newline="", dir=output_path.parent, delete=False) as temp:
            temp_path = Path(temp.name)
            try:
                temp.write("[\n")
                for row in reader:
                    ident = (row.get("ident") or "").strip().upper()
                    name = (row.get("name") or "").strip()
                    country = (row.get("iso_country") or "").strip().upper()
                    if not ident or not name or not re.fullmatch(r"[A-Z]{2}", country):
                        continue
                    try:
                        lat, lon = float(row["latitude_deg"]), float(row["longitude_deg"])
                        source_id = int(row["id"])
                    except (TypeError, ValueError):
                        continue
                    if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180 and source_id > 0):
                        continue
                    stable_id = f"ourairports-{source_id}"
                    if stable_id in seen:
                        continue
                    seen.add(stable_id)
                    record = {
                        "id": stable_id, "name": name, "category": "airport",
                        "latitude": lat, "longitude": lon, "country_code": country,
                        "source_id": SOURCE_ID, "source_url": SOURCE_URL,
                        "license_id": LICENSE_ID, "verification_status": "source_reported",
                        "airport_ident": ident, "airport_type": (row.get("type") or "").strip()
                    }
                    for field, key in (("iata_code", "iata_code"), ("icao_code", "gps_code"),
                                       ("local_code", "local_code"), ("municipality", "municipality"),
                                       ("region_code", "iso_region"), ("home_link", "home_link"),
                                       ("wikipedia_link", "wikipedia_link")):
                        value = (row.get(key) or "").strip()
                        if value:
                            record[field] = value
                    elevation = (row.get("elevation_ft") or "").strip()
                    if elevation:
                        try:
                            value = float(elevation)
                            if math.isfinite(value):
                                record["elevation_ft"] = value
                        except ValueError:
                            pass
                    scheduled = (row.get("scheduled_service") or "").strip().lower()
                    if scheduled in {"yes", "no"}:
                        record["scheduled_service_source_reported"] = scheduled == "yes"
                    if count >= max_records:
                        raise ValueError(f"normalized airport records exceed configured limit ({max_records}).")
                    if count:
                        temp.write(",\n")
                    temp.write(json.dumps(record, ensure_ascii=False, separators=(",", ":"), allow_nan=False))
                    count += 1
                temp.write("\n]\n")
            except Exception:
                temp_path.unlink(missing_ok=True)
                raise
    if count == 0:
        temp_path.unlink(missing_ok=True)
        raise ValueError("no valid airport records found.")
    if output_path.exists():
        temp_path.unlink(missing_ok=True)
        raise FileExistsError("refusing to overwrite normalized output.")
    temp_path.replace(output_path)
    return count

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--max-records", type=int, default=MAX_RECORDS)
    args = parser.parse_args()
    try:
        count = normalize(args.input, args.output, args.max_records)
        print(json.dumps({"output": str(args.output), "airport_count": count,
                          "source_id": SOURCE_ID, "verification_status": "source_reported",
                          "published": False}))
        return 0
    except (OSError, UnicodeError, ValueError) as exc:
        print(f"OurAirports import rejected: {exc}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
