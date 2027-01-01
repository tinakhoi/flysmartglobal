#!/usr/bin/env python3
"""Convert a GeoNames TSV dump into a compact Global Basic Index candidate.

This adapter performs no network requests. It is intended for the official
GeoNames country/allCountries dump after the exact dataset licence is reviewed.
"""
import argparse
import json
import re
import sys
from pathlib import Path

SOURCE_ID = "geonames"
LICENSE_ID = "cc-by-unspecified"


def parse_row(line, min_population, country_code=None):
    fields = line.rstrip("\n").split("\t")
    if len(fields) < 19:
        return None
    geoname_id, name, ascii_name, alternate_names, latitude, longitude = fields[:6]
    feature_class, feature_code, country = fields[6], fields[7], fields[8]
    population = fields[14]
    if feature_class != "P" or not feature_code.startswith("PPL") or not name.strip():
        return None
    if country_code and country != country_code:
        return None
    try:
        lat, lon = float(latitude), float(longitude)
        pop = int(population or "0")
    except (TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180) or pop < min_population:
        return None
    if not re.fullmatch(r"[A-Z]{2}", country or "") or not geoname_id.isdigit():
        return None
    aliases = []
    seen = {name.casefold()}
    candidates = [ascii_name] + (alternate_names.split(",") if alternate_names else [])
    for alias in candidates:
        alias = alias.strip()
        if alias and alias.casefold() not in seen:
            aliases.append(alias)
            seen.add(alias.casefold())
        if len(aliases) >= 30:
            break
    record = {
        "id": f"geonames-{geoname_id}",
        "name": name,
        "category": "locality",
        "latitude": lat,
        "longitude": lon,
        "country_code": country,
        "source_id": SOURCE_ID,
        "source_url": f"https://www.geonames.org/{geoname_id}/",
        "license_id": LICENSE_ID,
        "verification_status": "source_reported",
        "population": pop,
        "feature_code": feature_code,
    }
    if aliases:
        record["names"] = aliases
    if fields[17]:
        record["timezone"] = fields[17]
    if fields[18]:
        record["source_updated_at"] = fields[18]
    return record


def convert_file(input_path, output_path, min_population, country_code=None):
    if country_code and not re.fullmatch(r"[A-Z]{2}", country_code):
        raise ValueError("--country-code must be ISO alpha-2 uppercase.")
    count = 0
    with input_path.open(encoding="utf-8") as source, output_path.open("w", encoding="utf-8") as output:
        output.write("[\n")
        for line in source:
            record = parse_row(line, min_population, country_code)
            if not record:
                continue
            if count:
                output.write(",\n")
            output.write(json.dumps(record, ensure_ascii=False, separators=(",", ":"), allow_nan=False))
            count += 1
        output.write("\n]\n")
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="GeoNames allCountries.txt or country dump.")
    parser.add_argument("--output", type=Path, required=True, help="Normalized JSON array for the Travel Pack builder.")
    parser.add_argument("--country-code", help="Optional ISO alpha-2 country filter.")
    parser.add_argument("--min-population", type=int, default=5000)
    args = parser.parse_args()
    try:
        if args.min_population < 0:
            raise ValueError("--min-population cannot be negative.")
        args.output.parent.mkdir(parents=True, exist_ok=True)
        count = convert_file(args.input, args.output, args.min_population, args.country_code)
        print(json.dumps({"output": str(args.output), "place_count": count, "source_id": SOURCE_ID, "license_id": LICENSE_ID}))
    except (OSError, ValueError) as error:
        print(f"GeoNames import rejected: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
