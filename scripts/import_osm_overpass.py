#!/usr/bin/env python3
"""Convert an already-downloaded OpenStreetMap Overpass JSON extract to normalized POIs.

This script performs no network requests. It is an ingestion adapter only;
the Travel Pack builder separately enforces source/licence review before release.
"""
import argparse
import json
import re
import sys
from pathlib import Path

SOURCE_ID = "openstreetmap"
LICENSE_ID = "odbl-1.0"

AMENITY = {
    "hospital": "hospital", "clinic": "clinic", "doctors": "clinic",
    "pharmacy": "pharmacy", "dentist": "dentist", "police": "police",
    "embassy": "embassy", "consulate": "consulate", "restaurant": "restaurant",
    "fast_food": "restaurant", "food_court": "restaurant", "cafe": "cafe",
    "marketplace": "food_market", "bank": "bank", "atm": "atm",
    "bureau_de_change": "currency_exchange", "fuel": "fuel",
    "car_rental": "car_rental", "bus_station": "bus_station", "taxi": "taxi",
    "parking": "parking", "toilets": "public_toilet",
}
TOURISM = {"hotel": "hotel", "motel": "hotel", "hostel": "hotel", "guest_house": "hotel",
           "attraction": "tourist_attraction", "museum": "tourist_attraction"}
SHOP = {"supermarket": "supermarket", "grocery": "grocery", "convenience": "convenience_store",
        "mall": "shopping_mall", "department_store": "department_store", "laundry": "laundry",
        "chemist": "pharmacy", "food": "grocery"}
PUBLIC_TRANSPORT = {"station": "train_station", "stop_position": "bus_station"}


def first(tags, *keys):
    for key in keys:
        value = tags.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def names_from(tags):
    result = []
    seen = set()
    for key, value in tags.items():
        if key in {"official_name", "alt_name", "short_name"} or key.startswith("name:"):
            values = re.split(r"[;|]", value) if isinstance(value, str) else []
            for name in values:
                name = name.strip()
                if name and name not in seen:
                    result.append(name)
                    seen.add(name)
    primary = first(tags, "name", "official_name", "name:en", "brand")
    if primary:
        result = [name for name in result if name.casefold() != primary.casefold()]
    return primary, result


def category_for(tags):
    amenity = tags.get("amenity")
    category = AMENITY.get(amenity)
    if not category:
        category = TOURISM.get(tags.get("tourism"))
    if not category:
        category = SHOP.get(tags.get("shop"))
    if not category:
        category = PUBLIC_TRANSPORT.get(tags.get("public_transport"))
    if not category and tags.get("railway") == "station":
        category = "train_station"
    if not category and tags.get("highway") == "bus_stop":
        category = "bus_station"
    cuisine = str(tags.get("cuisine", "")).lower().replace(" ", "")
    if category == "restaurant":
        if "halal" in cuisine:
            return "halal"
        if "vegan" in cuisine:
            return "vegan"
        if "vegetarian" in cuisine:
            return "vegetarian"
    return category


def coordinates(element):
    lat = element.get("lat")
    lon = element.get("lon")
    if lat is None or lon is None:
        center = element.get("center") or {}
        lat, lon = center.get("lat"), center.get("lon")
    if isinstance(lat, bool) or isinstance(lon, bool):
        return None
    try:
        lat, lon = float(lat), float(lon)
    except (TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return lat, lon


def normalize_element(element):
    if not isinstance(element, dict):
        return None
    element_type = element.get("type")
    element_id = element.get("id")
    if element_type not in {"node", "way", "relation"} or element_id is None:
        return None
    tags = element.get("tags") or {}
    if not isinstance(tags, dict):
        return None
    category = category_for(tags)
    coords = coordinates(element)
    name, aliases = names_from(tags)
    if not category or not coords or not name:
        return None
    lat, lon = coords
    country_code = first(tags, "ISO3166-1:alpha2", "addr:country")
    if country_code and re.fullmatch(r"[A-Za-z]{2}", country_code):
        country_code = country_code.upper()
    else:
        country_code = None
    street = first(tags, "addr:street")
    house = first(tags, "addr:housenumber")
    address = " ".join(part for part in (house, street) if part)
    city = first(tags, "addr:city", "addr:town", "addr:village", "addr:place")
    region = first(tags, "addr:state", "addr:province", "addr:region")
    record = {
        "id": f"osm-{element_type}-{element_id}",
        "name": name,
        "category": category,
        "latitude": lat,
        "longitude": lon,
        "source_id": SOURCE_ID,
        "source_url": f"https://www.openstreetmap.org/{element_type}/{element_id}",
        "license_id": LICENSE_ID,
        "verification_status": "source_reported",
    }
    if aliases:
        record["names"] = aliases
    if address:
        record["address"] = address
    if city:
        record["city"] = city
    if region:
        record["region"] = region
    if country_code:
        record["country_code"] = country_code
    phone = first(tags, "phone", "contact:phone")
    hours = first(tags, "opening_hours")
    if phone:
        record["phone"] = phone
    if hours:
        record["opening_hours"] = hours
    if element.get("timestamp"):
        record["source_updated_at"] = element["timestamp"]
    return record


def convert(document):
    elements = document.get("elements") if isinstance(document, dict) else None
    if not isinstance(elements, list):
        raise ValueError("Input must be an Overpass JSON object with an elements array.")
    places = []
    seen = set()
    for element in elements:
        record = normalize_element(element)
        if not record:
            continue
        if record["id"] in seen:
            continue
        seen.add(record["id"])
        places.append(record)
    places.sort(key=lambda item: item["id"])
    return places


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Downloaded Overpass JSON extract; no network is used.")
    parser.add_argument("--output", type=Path, required=True, help="Normalized JSON array for build_travel_pack.py.")
    args = parser.parse_args()
    try:
        document = json.loads(args.input.read_text(encoding="utf-8"))
        places = convert(document)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(places, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        print(json.dumps({"output": str(args.output), "place_count": len(places), "source_id": SOURCE_ID, "license_id": LICENSE_ID}))
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"OSM import rejected: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
