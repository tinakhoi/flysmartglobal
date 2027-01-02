#!/usr/bin/env python3
"""Normalize an already-downloaded OSM Overpass JSON extract into POI candidates.

No network access is performed. Records remain source_reported and unpublished;
the Travel Pack builder separately enforces the ODbL human-review gate.
"""
import argparse
import json
import math
import os
import re
import sys
import tempfile
from pathlib import Path

SOURCE_ID = "openstreetmap"
LICENSE_ID = "odbl-1.0"
MAX_INPUT_BYTES = 256 * 1024 * 1024
MAX_ELEMENTS = 2_000_000
MAX_RECORDS = 1_000_000

AMENITY = {
    "hospital":"hospital","clinic":"clinic","doctors":"clinic","pharmacy":"pharmacy","dentist":"dentist",
    "police":"police","fire_station":"fire_station","embassy":"embassy","consulate":"consulate",
    "restaurant":"restaurant","fast_food":"restaurant","food_court":"restaurant","cafe":"cafe",
    "marketplace":"food_market","bank":"bank","atm":"atm","bureau_de_change":"currency_exchange",
    "fuel":"fuel","car_rental":"car_rental","bus_station":"bus_station","taxi":"taxi",
    "parking":"parking","toilets":"public_toilet","post_box":"post_office","post_office":"post_office",
    "library":"library","drinking_water":"drinking_water","shelter":"emergency_shelter",
    "cinema":"cinema","theatre":"theatre","nightclub":"nightlife","bar":"bar",
    "charging_station":"ev_charging","bicycle_rental":"bicycle_rental","ferry_terminal":"ferry_terminal",
}
TOURISM = {
    "hotel":"hotel","motel":"hotel","hostel":"hostel","guest_house":"guest_house","attraction":"tourist_attraction",
    "museum":"museum","gallery":"art_gallery","zoo":"zoo","aquarium":"aquarium","theme_park":"amusement_park",
    "viewpoint":"viewpoint","information":"tourist_information","camp_site":"campground",
    "picnic_site":"park","artwork":"tourist_attraction",
}
SHOP = {
    "supermarket":"supermarket","grocery":"grocery","convenience":"convenience_store","mall":"shopping_mall",
    "department_store":"department_store","laundry":"laundry","chemist":"pharmacy","food":"grocery",
    "bakery":"bakery","greengrocer":"grocery","marketplace":"market","mobile_phone":"mobile_phone_shop",
}
PUBLIC_TRANSPORT = {"station":"train_station","stop_position":"bus_station","platform":"bus_station"}
LEISURE = {
    "park":"park","nature_reserve":"national_park","sports_centre":"sports_centre","stadium":"stadium",
    "playground":"playground","swimming_pool":"swimming_pool","beach_resort":"beach","golf_course":"golf_course",
}
HIGHWAY = {"bus_stop":"bus_station","services":"rest_area","rest_area":"rest_area"}
RAILWAY = {"station":"train_station","halt":"train_station","tram_stop":"tram_station","subway_entrance":"subway_station"}
WATERWAY = {"ferry_terminal":"ferry_terminal"}
AEROWAY = {"aerodrome":"airport","terminal":"airport_terminal","helipad":"airport"}


def first(tags, *keys):
    for key in keys:
        value = tags.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def names_from(tags):
    result, seen = [], set()
    for key, value in tags.items():
        if key in {"official_name","alt_name","short_name"} or key.startswith("name:"):
            values = re.split(r"[;|]", value) if isinstance(value, str) else []
            for name in values:
                name = name.strip()
                if name and name.casefold() not in seen:
                    result.append(name)
                    seen.add(name.casefold())
    primary = first(tags,"name","official_name","name:en","brand")
    if primary:
        result = [name for name in result if name.casefold() != primary.casefold()]
    return primary, result


def category_for(tags):
    category = AMENITY.get(tags.get("amenity"))
    if not category: category = TOURISM.get(tags.get("tourism"))
    if not category: category = SHOP.get(tags.get("shop"))
    if not category: category = PUBLIC_TRANSPORT.get(tags.get("public_transport"))
    if not category: category = LEISURE.get(tags.get("leisure"))
    if not category: category = HIGHWAY.get(tags.get("highway"))
    if not category: category = RAILWAY.get(tags.get("railway"))
    if not category: category = WATERWAY.get(tags.get("waterway"))
    if not category: category = AEROWAY.get(tags.get("aeroway"))
    if not category and tags.get("natural") == "beach": category = "beach"
    if not category and tags.get("boundary") == "national_park": category = "national_park"
    cuisine = str(tags.get("cuisine","")).lower().replace(" ","")
    if category == "restaurant":
        if "halal" in cuisine: return "halal"
        if "vegan" in cuisine: return "vegan"
        if "vegetarian" in cuisine: return "vegetarian"
    return category


def coordinates(element):
    lat, lon = element.get("lat"), element.get("lon")
    if lat is None or lon is None:
        center = element.get("center") or {}
        lat, lon = center.get("lat"), center.get("lon")
    if isinstance(lat,bool) or isinstance(lon,bool): return None
    try: lat, lon = float(lat), float(lon)
    except (TypeError,ValueError): return None
    if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180): return None
    return lat,lon


def normalize_element(element, country_code_override=None):
    if not isinstance(element,dict): return None
    element_type,element_id=element.get("type"),element.get("id")
    if element_type not in {"node","way","relation"} or isinstance(element_id,bool) or not isinstance(element_id,(int,str)) or not str(element_id).isdigit(): return None
    tags=element.get("tags") or {}
    if not isinstance(tags,dict): return None
    category=category_for(tags); coords=coordinates(element); name,aliases=names_from(tags)
    if not category or not coords or not name: return None
    lat,lon=coords
    country_code=first(tags,"ISO3166-1:alpha2","addr:country")
    country_code=country_code.upper() if country_code and re.fullmatch(r"[A-Za-z]{2}",country_code) else None
    if country_code_override:
        if country_code and country_code != country_code_override:
            raise ValueError(f"OSM element {element_type}/{element_id} country tag {country_code} conflicts with requested {country_code_override}.")
        country_code=country_code_override
    street,house=first(tags,"addr:street"),first(tags,"addr:housenumber")
    address=" ".join(part for part in (house,street) if part)
    record={"id":f"osm-{element_type}-{element_id}","name":name,"category":category,"latitude":lat,"longitude":lon,
            "source_id":SOURCE_ID,"source_url":f"https://www.openstreetmap.org/{element_type}/{element_id}",
            "license_id":LICENSE_ID,"verification_status":"source_reported"}
    if aliases: record["names"]=aliases
    if address: record["address"]=address
    for field,keys in {"city":("addr:city","addr:town","addr:village","addr:place"),
                       "region":("addr:state","addr:province","addr:region")}.items():
        value=first(tags,*keys)
        if value: record[field]=value
    if country_code: record["country_code"]=country_code
    phone=first(tags,"phone","contact:phone"); hours=first(tags,"opening_hours")
    if phone: record["phone"]=phone
    if hours: record["opening_hours"]=hours
    if isinstance(element.get("timestamp"),str): record["source_updated_at"]=element["timestamp"]
    return record


def convert(document,max_elements=MAX_ELEMENTS,max_records=MAX_RECORDS,country_code=None):
    elements=document.get("elements") if isinstance(document,dict) else None
    if not isinstance(elements,list): raise ValueError("Input must be an Overpass JSON object with an elements array.")
    if len(elements)>max_elements: raise ValueError(f"Overpass element count exceeds configured limit ({max_elements}).")
    if country_code is not None and not re.fullmatch(r"[A-Z]{2}",country_code):
        raise ValueError("--country-code must be an ISO alpha-2 uppercase code.")
    places,seen=[],set()
    for element in elements:
        record=normalize_element(element,country_code_override=country_code)
        if not record or record["id"] in seen: continue
        seen.add(record["id"]); places.append(record)
        if len(places)>max_records: raise ValueError(f"normalized POI count exceeds configured limit ({max_records}).")
    places.sort(key=lambda item:item["id"])
    if not places:
        raise ValueError("No valid named POIs found in the Overpass extract.")
    return places


def convert_file(input_path,output_path,max_elements=MAX_ELEMENTS,max_records=MAX_RECORDS,country_code=None):
    input_path,output_path=Path(input_path),Path(output_path)
    if not input_path.is_file() or input_path.stat().st_size>MAX_INPUT_BYTES:
        raise ValueError("Overpass input is missing or exceeds the 256 MiB limit.")
    document=json.loads(input_path.read_text(encoding="utf-8"))
    places=convert(document,max_elements=max_elements,max_records=max_records,country_code=country_code)
    output_path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile("w",encoding="utf-8",newline="",dir=output_path.parent,delete=False) as temp:
        temp_path=Path(temp.name)
        try:
            json.dump(places,temp,ensure_ascii=False,indent=2,allow_nan=False); temp.write("\n")
        except Exception:
            temp_path.unlink(missing_ok=True); raise
    temp_path.replace(output_path)
    return places


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input",type=Path,required=True,help="Downloaded Overpass JSON; no network is used.")
    parser.add_argument("--output",type=Path,required=True,help="Normalized JSON array for build_travel_pack.py.")
    parser.add_argument("--max-elements",type=int,default=MAX_ELEMENTS)
    parser.add_argument("--max-records",type=int,default=MAX_RECORDS)
    parser.add_argument("--country-code",help="Optional ISO alpha-2 code for a country-bounded extract; conflicting record tags are rejected.")
    args=parser.parse_args()
    try:
        if not 1<=args.max_elements<=MAX_ELEMENTS or not 1<=args.max_records<=MAX_RECORDS:
            raise ValueError("configured element/record limits are outside safe bounds.")
        places=convert_file(args.input,args.output,args.max_elements,args.max_records,args.country_code)
        print(json.dumps({"output":str(args.output),"place_count":len(places),"source_id":SOURCE_ID,
                          "license_id":LICENSE_ID,"verification_status":"source_reported","published":False}))
        return 0
    except (OSError,json.JSONDecodeError,UnicodeError,ValueError) as error:
        print(f"OSM import rejected: {error}",file=sys.stderr); return 2


if __name__=="__main__": raise SystemExit(main())
