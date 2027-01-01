#!/usr/bin/env python3
"""Build provenance- and licence-gated FLYSMART TRAVEL SAFE offline packs.

Input is normalized JSON (an array of place records). This tool deliberately
does not scrape sources or infer licences. A human-reviewed registry entry is
required before any place can be shipped in a Travel Pack.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
from decimal import Decimal
import re
import sys
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

CATEGORIES = {
    "locality",
    "restaurant",
    "halal",
    "vegetarian",
    "vegan",
    "cafe",
    "bakery",
    "food_market",
    "market",
    "farmers_market",
    "street_market",
    "night_market",
    "hotel",
    "hostel",
    "hospital",
    "clinic",
    "urgent_care",
    "pharmacy",
    "dentist",
    "police",
    "police_station",
    "fire_station",
    "ambulance_station",
    "rescue_station",
    "emergency_shelter",
    "emergency_services",
    "government",
    "immigration_office",
    "border_crossing",
    "embassy",
    "consulate",
    "airport",
    "taxi",
    "bus_station",
    "metro_station",
    "train_station",
    "ferry_terminal",
    "port",
    "public_transport",
    "car_rental",
    "bicycle_rental",
    "fuel",
    "ev_charging",
    "supermarket",
    "grocery",
    "convenience_store",
    "shopping_mall",
    "department_store",
    "laundry",
    "atm",
    "bank",
    "currency_exchange",
    "tourist_attraction",
    "visitor_center",
    "tourist_information",
    "public_toilet",
    "water_refill",
    "parking",
    "wifi",
    "library",
    "post_office",
    "taxi_stand",
    "taxi_service",
    "taxi_company",
    "ride_hailing_pickup",
    "cinema",
    "stadium",
    "park",
    "national_park",
    "playground",
    "sports_centre",
    "swimming_pool",
    "theatre",
    "museum",
    "art_gallery",
    "zoo",
    "aquarium",
    "amusement_park",
    "beach",
    "campground",
    "hiking_trail",
    "airport_terminal",
    "airport_shuttle",
    "bus_stop",
    "tram_station",
    "subway_station",
    "transit_hub",
    "railway_station",
    "ferry",
    "marina",
    "cruise_terminal",
    "beach_resort",
    "resort",
    "guest_house",
    "motel",
    "serviced_apartment",
    "vacation_rental",
    "luggage_storage",
    "left_luggage",
    "travel_agency",
    "ticket_office",
    "tourist_district",
    "landmark",
    "viewpoint",
    "scenic_spot",
    "historic_site",
    "religious_site",
    "temple",
    "church",
    "mosque",
    "shopping_street",
    "outlet_store",
    "souvenir_shop",
    "mobile_phone_shop",
    "sim_card_shop",
    "internet_cafe",
    "public_shower",
    "drinking_water",
    "locker",
    "bike_parking",
    "car_park",
    "rest_area",
    "picnic_site",
    "dog_park",
    "botanical_garden",
    "waterfall",
    "lake",
    "mountain",
    "island",
    "diving_site",
    "surf_spot",
    "ski_resort",
    "golf_course",
    "concert_venue",
    "event_venue",
    "nightlife",
    "bar",
    "pharmacy_24h",
    "medical_centre",
    "urgent_pharmacy"
}
STATUSES = {"verified", "source_reported", "unverified", "outdated", "conflicting"}
COUNTRY = re.compile(r"^[A-Z]{2}$")
SHA256 = re.compile(r"^[a-f0-9]{64}$")


def load_json(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def fail(message: str):
    raise ValueError(message)


def _js_json(value):
    # JSON.stringify-compatible encoding for JSON values accepted by this pack schema.
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value):
            fail("Non-finite numbers are not valid Travel Pack data.")
        if value == 0:
            return "0"
        absolute = abs(value)
        if value.is_integer() and absolute < 1e21:
            return str(int(value))
        if 1e-6 <= absolute < 1e21:
            rendered = format(Decimal(repr(value)), "f")
            return rendered.rstrip("0").rstrip(".") if "." in rendered else rendered
        mantissa, exponent = repr(value).lower().split("e")
        if mantissa.endswith(".0"):
            mantissa = mantissa[:-2]
        exp = int(exponent)
        return mantissa + "e" + ("+" if exp >= 0 else "") + str(exp)
    if isinstance(value, list):
        return "[" + ",".join(_js_json(item) for item in value) + "]"
    if isinstance(value, dict):
        return "{" + ",".join(_js_json(str(key)) + ":" + _js_json(item) for key, item in value.items()) + "}"
    fail(f"Unsupported JSON value type: {type(value).__name__}")


def canonical_json(value) -> bytes:
    return _js_json(value).encode("utf-8")


def registry_map(document, key):
    entries = document.get(key)
    if not isinstance(entries, list):
        fail(f"Registry field '{key}' must be an array.")
    result = {}
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("id"), str) or not entry["id"]:
            fail(f"Every {key} entry must have a stable string id.")
        if entry["id"] in result:
            fail(f"Duplicate registry id: {entry['id']}")
        result[entry["id"]] = entry
    return result


def _https_evidence_url(value):
    if not isinstance(value, str):
        return False
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.hostname) and not parsed.username and not parsed.password


def validate_registry(source, license_record):
    if source.get("review_status") != "approved" or not source.get("reviewed_by") or not source.get("reviewed_at"):
        fail(f"Source '{source.get('id')}' is not human-reviewed and approved.")
    source_evidence = source.get("evidence_urls")
    if not isinstance(source_evidence, list) or not source_evidence or any(not _https_evidence_url(url) for url in source_evidence):
        fail(f"Source '{source.get('id')}' requires at least one HTTPS review evidence URL.")
    if license_record.get("review_status") != "approved" or not license_record.get("reviewed_by") or not license_record.get("reviewed_at"):
        fail(f"Licence '{license_record.get('id')}' is not human-reviewed and approved.")
    if not isinstance(license_record.get("version"), str) or not license_record["version"].strip() or "unspecified" in license_record["version"].lower():
        fail(f"Licence '{license_record.get('id')}' must identify an exact licence version.")
    license_evidence = license_record.get("evidence_urls")
    if not isinstance(license_evidence, list) or not license_evidence or any(not _https_evidence_url(url) for url in license_evidence):
        fail(f"Licence '{license_record.get('id')}' requires at least one HTTPS review evidence URL.")
    for field in ("commercial_use", "storage", "modification", "redistribution"):
        if license_record.get(field) is not True:
            fail(f"Licence '{license_record.get('id')}' does not explicitly permit {field}.")
    if not isinstance(license_record.get("attribution"), str) or not license_record["attribution"].strip():
        fail(f"Licence '{license_record.get('id')}' has no required attribution text.")
    if license_record.get("share_alike") and not license_record.get("share_alike_compliance"):
        fail(f"Licence '{license_record.get('id')}' requires a documented share-alike compliance plan.")


def validate_place(place, sources, licenses):
    if not isinstance(place, dict):
        fail("Each place must be a JSON object.")
    for field in ("id", "name", "category", "source_id", "source_url", "license_id", "verification_status"):
        if not isinstance(place.get(field), str) or not place[field].strip():
            fail(f"Place is missing required field '{field}'.")
    if place["category"] not in CATEGORIES:
        fail(f"Place '{place['id']}' has unsupported category '{place['category']}'.")
    if place["verification_status"] not in STATUSES:
        fail(f"Place '{place['id']}' has invalid verification status.")
    if isinstance(place.get("latitude"), bool) or not isinstance(place.get("latitude"), (int, float)) or isinstance(place.get("longitude"), bool) or not isinstance(place.get("longitude"), (int, float)):
        fail(f"Place '{place['id']}' coordinates must be numeric values.")
    lat, lon = float(place["latitude"]), float(place["longitude"])
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        fail(f"Place '{place['id']}' coordinates are out of range.")
    parsed = urlparse(place["source_url"])
    if parsed.scheme not in {"https", "http"} or not parsed.hostname:
        fail(f"Place '{place['id']}' source_url must be an absolute HTTP(S) URL.")
    source = sources.get(place["source_id"])
    license_record = licenses.get(place["license_id"])
    if not source:
        fail(f"Place '{place['id']}' references unknown source '{place['source_id']}'.")
    if not license_record:
        fail(f"Place '{place['id']}' references unknown licence '{place['license_id']}'.")
    validate_registry(source, license_record)
    if source.get("license_id") != place["license_id"]:
        fail(f"Place '{place['id']}' licence does not match the registered source licence.")
    allowed_hosts = source.get("allowed_hosts", [])
    if not allowed_hosts or not any(parsed.hostname == host or parsed.hostname.endswith("." + host) for host in allowed_hosts):
        fail(f"Place '{place['id']}' source URL host is not allow-listed for source '{source['id']}'.")
    if place["verification_status"] == "verified":
        for field in ("verified_at", "verified_by", "verification_method"):
            if not place.get(field):
                fail(f"Verified place '{place['id']}' is missing '{field}'.")
    if place.get("country_code") and not COUNTRY.fullmatch(place["country_code"]):
        fail(f"Place '{place['id']}' has invalid ISO alpha-2 country_code.")
    if place.get("phone") is not None and not isinstance(place["phone"], str):
        fail(f"Place '{place['id']}' phone must be a string.")
    if place.get("opening_hours") is not None and not isinstance(place["opening_hours"], str):
        fail(f"Place '{place['id']}' opening_hours must be a string.")
    if place.get("names") is not None:
        if not isinstance(place["names"], list):
            fail(f"Place '{place['id']}' names must be an array.")
        for alias in place["names"]:
            if not (isinstance(alias, str) and alias.strip()) and not (isinstance(alias, dict) and isinstance(alias.get("name"), str) and alias["name"].strip()):
                fail(f"Place '{place['id']}' contains an invalid alternate name.")
    # Preserve source numeric representation; checksum serializer mirrors JS JSON.stringify.
    return source, license_record


def sign_manifest(manifest, private_key: Path, key_id: str):
    if not key_id or not re.fullmatch(r"[A-Za-z0-9._-]{1,128}", key_id):
        fail("--key-id must contain 1-128 letters, digits, dots, underscores or hyphens.")
    payload = canonical_json(manifest)
    with tempfile.TemporaryDirectory(prefix="fsg-travel-pack-sign-") as temp_dir:
        payload_path = Path(temp_dir) / "manifest.json"
        signature_path = Path(temp_dir) / "manifest.sig"
        payload_path.write_bytes(payload)
        try:
            subprocess.run(
                ["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", str(private_key),
                 "-in", str(payload_path), "-out", str(signature_path)],
                check=True, capture_output=True, text=True,
            )
        except FileNotFoundError:
            fail("OpenSSL is required to sign a Travel Pack.")
        except subprocess.CalledProcessError as error:
            detail = (error.stderr or "").strip()
            fail("Could not sign Travel Pack manifest with the supplied Ed25519 key." +
                 ((" " + detail) if detail else ""))
        signature = signature_path.read_bytes()
    if len(signature) != 64:
        fail("OpenSSL did not produce a valid 64-byte Ed25519 signature.")
    manifest["signature"] = {
        "algorithm": "Ed25519",
        "key_id": key_id,
        "value": base64.b64encode(signature).decode("ascii"),
    }


def build(args):
    raw_places = load_json(args.input)
    source_doc = load_json(args.sources)
    license_doc = load_json(args.licenses)
    if not isinstance(raw_places, list):
        fail("Input must be a JSON array of normalized place records.")
    if not raw_places:
        fail("Refusing to build an empty Travel Pack; provide at least one validated place record.")
    sources = registry_map(source_doc, "sources")
    licenses = registry_map(license_doc, "licenses")
    seen = set()
    attributions = set()
    for place in raw_places:
        source, license_record = validate_place(place, sources, licenses)
        if args.scope == "destination" and place.get("country_code") != args.country_code:
            fail(f"Destination pack place '{place['id']}' must carry the selected country_code '{args.country_code}'.")
        if place["id"] in seen:
            fail(f"Duplicate place id '{place['id']}'.")
        seen.add(place["id"])
        attributions.add(license_record["attribution"])
    if args.scope == "destination" and not args.country_code:
        fail("Destination packs require --country-code.")
    if args.country_code and not COUNTRY.fullmatch(args.country_code):
        fail("--country-code must be ISO alpha-2 uppercase.")
    if not args.pack_id or not args.version:
        fail("--pack-id and --version are required.")
    created = args.created_at or datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    compact = canonical_json(raw_places)
    manifest = {
        "schema_version": 1,
        "id": args.pack_id,
        "version": args.version,
        "scope": args.scope,
        "source_registry_version": source_doc.get("version", "unknown"),
        "license_registry_version": license_doc.get("version", "unknown"),
        "created_at": created,
        "updated_at": created,
        "language": args.language,
        "places_sha256": hashlib.sha256(compact).hexdigest(),
        "attributions": sorted(attributions),
    }
    if args.country_code:
        manifest["country_code"] = args.country_code
    if args.region:
        manifest["region"] = args.region
    if args.signing_key:
        sign_manifest(manifest, args.signing_key, args.key_id)
    package = {"manifest": manifest, "places": raw_places}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(package, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "pack_id": args.pack_id,
        "version": args.version,
        "scope": args.scope,
        "place_count": len(raw_places),
        "places_sha256": manifest["places_sha256"],
        "attributions": manifest["attributions"],
    }, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Normalized JSON array of place records.")
    parser.add_argument("--sources", type=Path, default=Path("travel-safe/registries/source-registry.json"))
    parser.add_argument("--licenses", type=Path, default=Path("travel-safe/registries/license-registry.json"))
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--pack-id", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--scope", choices=("global", "destination"), required=True)
    parser.add_argument("--country-code")
    parser.add_argument("--region")
    parser.add_argument("--language", default="en")
    parser.add_argument("--created-at")
    parser.add_argument("--signing-key", type=Path, help="Ed25519 private key PEM; keep this key outside the repository.")
    parser.add_argument("--key-id", help="Trusted public-key identifier paired with --signing-key.")
    args = parser.parse_args()
    try:
        if bool(args.signing_key) != bool(args.key_id):
            fail("--signing-key and --key-id must be supplied together.")
        if args.signing_key and not args.signing_key.is_file():
            fail("--signing-key must point to an existing private key file.")
        build(args)
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Travel Pack build rejected: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
