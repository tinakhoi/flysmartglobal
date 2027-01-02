#!/usr/bin/env python3
"""Normalize an already acquired Natural Earth 10m populated-places SHP/DBF ZIP.

The importer is offline-only. It requires the acquisition sidecar and never
approves source/licence records or publishes a Travel Pack.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import math
import os
import re
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

SOURCE_ID = "naturalearth"
LICENSE_ID = "natural-earth-public-domain"
LAYER = "ne_10m_populated_places"
VERSION = "5.1.2"
SOURCE_URL = "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/"
MAX_INPUT_BYTES = 16 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024
MAX_RECORDS = 100_000
MAX_ALIASES = 8

def _decode(value: bytes, encoding: str) -> str:
    try:
        return value.decode(encoding, errors="strict").strip()
    except (LookupError, UnicodeDecodeError) as exc:
        raise ValueError("Natural Earth DBF text could not be decoded using its declared CPG encoding.") from exc

def parse_dbf(data: bytes, encoding: str = "utf-8"):
    if len(data) < 33:
        raise ValueError("Natural Earth DBF header is truncated.")
    count = int.from_bytes(data[4:8], "little")
    header_len = int.from_bytes(data[8:10], "little")
    record_len = int.from_bytes(data[10:12], "little")
    if count > MAX_RECORDS or header_len < 33 or header_len > len(data) or record_len < 1:
        raise ValueError("Natural Earth DBF dimensions are invalid.")
    fields, cursor = [], 32
    while cursor < header_len and data[cursor] != 0x0D:
        descriptor = data[cursor:cursor + 32]
        if len(descriptor) != 32:
            raise ValueError("Natural Earth DBF field descriptor is truncated.")
        name = descriptor[:11].split(b"\0", 1)[0].decode("ascii", errors="strict").strip()
        kind, width, decimals = chr(descriptor[11]), descriptor[16], descriptor[17]
        if not name or width < 1:
            raise ValueError("Natural Earth DBF contains an invalid field descriptor.")
        fields.append((name.upper(), kind, width, decimals))
        cursor += 32
    if cursor >= header_len or data[cursor] != 0x0D:
        raise ValueError("Natural Earth DBF field terminator is missing.")
    if 1 + sum(field[2] for field in fields) != record_len:
        raise ValueError("Natural Earth DBF record length does not match its fields.")
    if header_len + count * record_len > len(data):
        raise ValueError("Natural Earth DBF records are truncated.")
    records = []
    for index in range(count):
        offset = header_len + index * record_len
        raw = data[offset:offset + record_len]
        deleted = raw[0:1] == b"*"
        position, item = 1, {"_deleted": deleted}
        for name, kind, width, decimals in fields:
            cell = raw[position:position + width]
            position += width
            value = _decode(cell, encoding)
            if not value:
                item[name] = None
            elif kind in {"N", "F"}:
                try:
                    item[name] = float(value) if decimals else int(value)
                except ValueError:
                    item[name] = None
            else:
                item[name] = value
        records.append(item)
    return records

def parse_shp(data: bytes):
    if len(data) < 100 or int.from_bytes(data[0:4], "big") != 9994:
        raise ValueError("Natural Earth SHP header is invalid.")
    version = int.from_bytes(data[28:32], "little")
    shape_type = int.from_bytes(data[32:36], "little")
    declared_words = int.from_bytes(data[24:28], "big")
    if version != 1000 or shape_type != 1 or declared_words * 2 != len(data):
        raise ValueError("Expected a complete ESRI Point shapefile for the Natural Earth populated-places layer.")
    records, cursor = [], 100
    while cursor < len(data):
        if cursor + 8 > len(data):
            raise ValueError("Natural Earth SHP record header is truncated.")
        number = int.from_bytes(data[cursor:cursor + 4], "big")
        words = int.from_bytes(data[cursor + 4:cursor + 8], "big")
        cursor += 8
        size = words * 2
        if number != len(records) + 1 or size < 4 or cursor + size > len(data):
            raise ValueError("Natural Earth SHP record length or sequence is invalid.")
        content = data[cursor:cursor + size]
        cursor += size
        kind = int.from_bytes(content[:4], "little")
        if kind == 0:
            records.append(None)
        elif kind == 1 and size >= 20:
            lon, lat = struct.unpack("<dd", content[4:20])
            if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
                raise ValueError("Natural Earth SHP contains out-of-range coordinates.")
            records.append((lat, lon))
        else:
            raise ValueError("Natural Earth populated-places layer contains a non-Point geometry.")
        if len(records) > MAX_RECORDS:
            raise ValueError("Natural Earth feature count exceeds the configured limit.")
    return records

def _manifest_for(archive_path: Path, manifest_path: Path):
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("source_id") != SOURCE_ID or manifest.get("license_id") != LICENSE_ID:
        raise ValueError("Natural Earth provenance manifest references an unexpected source or licence.")
    if manifest.get("dataset_layer") != LAYER or manifest.get("dataset_version") != VERSION:
        raise ValueError("Natural Earth provenance manifest is for a different layer or version.")
    digest = hashlib.sha256(archive_path.read_bytes()).hexdigest()
    if digest != manifest.get("archive_sha256") or archive_path.stat().st_size != manifest.get("archive_bytes"):
        raise ValueError("Natural Earth archive does not match its provenance SHA-256/size.")
    if manifest.get("publication_status") != "not_published":
        raise ValueError("Natural Earth acquisition manifest has an invalid publication status.")
    return manifest

def normalize(shp_data: bytes, dbf_data: bytes, encoding: str = "utf-8", max_records: int = MAX_RECORDS):
    if max_records < 1 or max_records > MAX_RECORDS:
        raise ValueError("max_records is outside the permitted range.")
    geometries = parse_shp(shp_data)
    attributes = parse_dbf(dbf_data, encoding)
    if len(geometries) != len(attributes):
        raise ValueError("Natural Earth SHP and DBF feature counts do not match.")
    places, seen = [], set()
    for index, (geometry, fields) in enumerate(zip(geometries, attributes), start=1):
        if geometry is None or fields.get("_deleted"):
            continue
        name = fields.get("NAME") or fields.get("NAMEASCII") or fields.get("NAMEPAR")
        if not isinstance(name, str) or not name.strip():
            continue
        lat, lon = geometry
        raw_id = fields.get("NE_ID")
        stable_id = str(raw_id) if raw_id is not None else str(index)
        place_id = "naturalearth-ne-10m-populated-places-" + stable_id
        if place_id in seen:
            raise ValueError("Natural Earth contains duplicate stable feature IDs.")
        seen.add(place_id)
        record = {
            "id": place_id, "name": name.strip(), "category": "locality",
            "latitude": lat, "longitude": lon, "source_id": SOURCE_ID,
            "source_url": SOURCE_URL, "license_id": LICENSE_ID,
            "verification_status": "source_reported",
            "naturalearth_layer": LAYER, "naturalearth_version": VERSION
        }
        country = fields.get("ISO_A2")
        if isinstance(country, str) and re.fullmatch(r"[A-Z]{2}", country):
            record["country_code"] = country
        aliases, seen_aliases = [], {name.casefold()}
        for key in ("NAMEASCII", "NAMEALT", "NAMEPAR"):
            value = fields.get(key)
            if not isinstance(value, str):
                continue
            for alias in value.split(","):
                alias = alias.strip()
                if alias and alias.casefold() not in seen_aliases:
                    aliases.append(alias)
                    seen_aliases.add(alias.casefold())
                    if len(aliases) >= MAX_ALIASES:
                        break
            if len(aliases) >= MAX_ALIASES:
                break
        if aliases:
            record["names"] = aliases
        population = fields.get("POP_MAX")
        if isinstance(population, (int, float)) and math.isfinite(population) and population >= 0:
            record["population"] = int(population)
        feature = fields.get("FEATURECLA")
        if isinstance(feature, str) and feature:
            record["naturalearth_feature_class"] = feature
        places.append(record)
        if len(places) > max_records:
            raise ValueError("normalized Natural Earth places exceed configured record limit.")
    if not places:
        raise ValueError("No valid populated-place points were found in the Natural Earth extract.")
    places.sort(key=lambda item: item["id"])
    return places

def convert_file(input_path: Path, output_path: Path, manifest_path: Path | None = None, *, max_records: int = MAX_RECORDS):
    input_path, output_path = Path(input_path), Path(output_path)
    if not input_path.is_file() or input_path.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError("Natural Earth input is missing or exceeds the 16 MiB archive limit.")
    manifest_path = Path(manifest_path) if manifest_path else input_path.with_suffix(input_path.suffix + ".provenance.json")
    _manifest_for(input_path, manifest_path)
    with zipfile.ZipFile(input_path) as archive:
        if sum(item.file_size for item in archive.infolist()) > MAX_UNCOMPRESSED_BYTES:
            raise ValueError("Natural Earth archive exceeds the uncompressed size limit.")
        if archive.testzip():
            raise ValueError("Natural Earth ZIP failed CRC validation.")
        members = {Path(item.filename).name: item for item in archive.infolist() if not item.is_dir()}
        shp_name, dbf_name = LAYER + ".shp", LAYER + ".dbf"
        if shp_name not in members or dbf_name not in members:
            raise ValueError("Natural Earth archive is missing the expected SHP/DBF members.")
        shp_data, dbf_data = archive.read(members[shp_name]), archive.read(members[dbf_name])
        cpg_name = LAYER + ".cpg"
        encoding = "utf-8"
        if cpg_name in members:
            declared = archive.read(members[cpg_name]).decode("ascii", errors="strict").strip().upper()
            if declared in {"UTF-8", "UTF8", "65001"}:
                encoding = "utf-8"
            elif declared in {"1252", "WINDOWS-1252", "CP1252"}:
                encoding = "cp1252"
            else:
                raise ValueError("Natural Earth CPG declares an unsupported DBF encoding.")
    places = normalize(shp_data, dbf_data, encoding, max_records)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=output_path.parent, prefix=".naturalearth-import-", delete=False) as temp:
            temp_path = Path(temp.name)
            json.dump(places, temp, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            temp.write("\n")
            temp.flush()
            os.fsync(temp.fileno())
        temp_path.replace(output_path)
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)
    return len(places)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Official Natural Earth populated-places ZIP.")
    parser.add_argument("--output", type=Path, required=True, help="Normalized JSON array for the Travel Pack builder.")
    parser.add_argument("--manifest", type=Path, help="Provenance sidecar; defaults to INPUT.zip.provenance.json.")
    parser.add_argument("--max-records", type=int, default=MAX_RECORDS)
    args = parser.parse_args()
    try:
        count = convert_file(args.input, args.output, args.manifest, max_records=args.max_records)
        print(json.dumps({"output": str(args.output), "place_count": count, "source_id": SOURCE_ID,
                          "license_id": LICENSE_ID, "verification_status": "source_reported",
                          "published": False}))
        return 0
    except (OSError, zipfile.BadZipFile, UnicodeError, ValueError) as error:
        print(f"Natural Earth import rejected: {error}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
