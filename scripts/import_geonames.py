#!/usr/bin/env python3
"""Normalize a GeoNames TSV or official country ZIP into Travel Pack candidates.

This adapter performs no network requests and never approves or publishes data.
Download only the required country extract from GeoNames' official export site,
record the downloaded archive checksum, and retain the original archive.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import math
import sys
import tempfile
import zipfile
from pathlib import Path

SOURCE_ID = "geonames"
LICENSE_ID = "cc-by-4.0"
MAX_INPUT_BYTES = 256 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 512 * 1024 * 1024
MAX_RECORDS = 1_000_000
MAX_ALIASES = 30


def parse_row(row, country_code=None):
    if len(row) != 19:
        return None
    geoname_id, name, ascii_name, alternate_names, latitude, longitude = row[:6]
    feature_class, feature_code, country = row[6], row[7], row[8]
    population = row[14]
    if feature_class != "P" or not feature_code.startswith("PPL") or not name.strip():
        return None
    if country_code and country != country_code:
        return None
    if not country or len(country) != 2 or not country.isascii() or not country.isalpha() or not geoname_id.isdigit():
        return None
    try:
        lat, lon = float(latitude), float(longitude)
        pop = int(population or "0")
    except (TypeError, ValueError):
        return None
    if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180) or pop < 0:
        return None
    aliases, seen = [], {name.casefold()}
    for alias in [ascii_name] + (alternate_names.split(",") if alternate_names else []):
        alias = alias.strip()
        if alias and alias.casefold() not in seen:
            aliases.append(alias)
            seen.add(alias.casefold())
        if len(aliases) >= MAX_ALIASES:
            break
    record = {
        "id": f"geonames-{geoname_id}",
        "name": name.strip(),
        "category": "locality",
        "latitude": lat,
        "longitude": lon,
        "country_code": country,
        "source_id": SOURCE_ID,
        "source_url": f"https://www.geonames.org/{geoname_id}/",
        "license_id": LICENSE_ID,
        "verification_status": "source_reported",
        "population": pop,
        "geonames_feature_code": feature_code,
    }
    if aliases:
        record["names"] = aliases
    if row[17]:
        record["timezone"] = row[17]
    if row[18]:
        record["source_updated_at"] = row[18]
    return record


def _open_text_input(input_path: Path, country_code: str):
    if not input_path.is_file() or input_path.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError("input is missing or exceeds the 256 MiB compressed/input limit.")
    if input_path.suffix.lower() != ".zip":
        return input_path.open("r", encoding="utf-8", newline="")
    archive = zipfile.ZipFile(input_path)
    expected = f"{country_code}.txt"
    matches = [item for item in archive.infolist() if item.filename == expected]
    if len(matches) != 1 or matches[0].file_size > MAX_UNCOMPRESSED_BYTES:
        archive.close()
        raise ValueError(f"ZIP must contain exactly one {expected} file no larger than 512 MiB.")
    raw = archive.open(matches[0], "r")
    # Keep both archive and member stream alive until the text wrapper is closed.
    wrapper = io.TextIOWrapper(raw, encoding="utf-8", errors="strict", newline="")
    wrapper._fsg_archive = archive
    return wrapper


def convert_file(input_path, output_path, country_code, min_population, max_records):
    country = country_code.upper()
    if len(country) != 2 or not country.isascii() or not country.isalpha():
        raise ValueError("--country-code must be ISO alpha-2.")
    if min_population < 0 or max_records < 1 or max_records > MAX_RECORDS:
        raise ValueError("population and record limits are invalid.")
    count, seen = 0, set()
    with _open_text_input(input_path, country) as source:
        reader = csv.reader(source, delimiter="\t")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", newline="", dir=output_path.parent, delete=False) as temp:
            temp_path = Path(temp.name)
            try:
                temp.write("[\n")
                for row in reader:
                    record = parse_row(row, country)
                    if not record or record["population"] < min_population or record["id"] in seen:
                        continue
                    seen.add(record["id"])
                    if count >= max_records:
                        raise ValueError(f"normalized records exceed configured limit ({max_records}).")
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
            raise ValueError("no valid populated-place records matched the selected country and population threshold.")
        temp_path.replace(output_path)
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="GeoNames country TXT or official country ZIP.")
    parser.add_argument("--output", type=Path, required=True, help="Normalized JSON array for the Travel Pack builder.")
    parser.add_argument("--country-code", required=True, help="ISO alpha-2 country code.")
    parser.add_argument("--min-population", type=int, default=0)
    parser.add_argument("--max-records", type=int, default=100_000)
    args = parser.parse_args()
    try:
        count = convert_file(args.input, args.output, args.country_code, args.min_population, args.max_records)
        print(json.dumps({"output": str(args.output), "place_count": count, "source_id": SOURCE_ID,
                          "license_id": LICENSE_ID, "verification_status": "source_reported",
                          "published": False}))
        return 0
    except (OSError, zipfile.BadZipFile, UnicodeError, ValueError) as error:
        print(f"GeoNames import rejected: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
