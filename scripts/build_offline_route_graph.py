#!/usr/bin/env python3
"""Build an unsigned, provenance-labelled offline routing graph candidate from OSM Overpass JSON.

No network calls are made. This is a candidate-data compiler, not a licence
approval or publisher. The resulting manifest is intentionally unsigned unless
a trusted publisher explicitly supplies an Ed25519 key after source review.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

BUILDER_PATH = Path(__file__).resolve().with_name("build_travel_pack.py")
BUILDER_SPEC = importlib.util.spec_from_file_location("fsg_travel_pack_builder", BUILDER_PATH)
BUILDER_MODULE = importlib.util.module_from_spec(BUILDER_SPEC)
BUILDER_SPEC.loader.exec_module(BUILDER_MODULE)
canonical_json = BUILDER_MODULE.canonical_json

MAX_INPUT_BYTES = 256 * 1024 * 1024
MAX_GRAPH_BYTES = 24 * 1024 * 1024
MAX_ELEMENTS = 2_000_000
MAX_NODES = 500_000
MAX_WAYS = 250_000
PROFILES = ("walk", "drive", "bike")
DRIVE_HIGHWAYS = {"motorway","motorway_link","trunk","trunk_link","primary","primary_link","secondary","secondary_link","tertiary","tertiary_link","unclassified","residential","living_street","service"}
BIKE_HIGHWAYS = (DRIVE_HIGHWAYS - {"motorway","motorway_link"}) | {"cycleway","path","track","road","footway","pedestrian","steps"}
WALK_HIGHWAYS = BIKE_HIGHWAYS - {"motorway","motorway_link"}
MOTORWAYS = {"motorway","motorway_link"}


def fail(message: str) -> None:
    raise ValueError(message)


def haversine(a, b):
    radius = 6371008.8
    lat1, lat2 = math.radians(a[0]), math.radians(b[0])
    dlat, dlon = math.radians(b[0]-a[0]), math.radians(b[1]-a[1])
    h = math.sin(dlat/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(dlon/2)**2
    return radius * 2 * math.atan2(math.sqrt(h), math.sqrt(max(0.0, 1-h)))


def is_denied(value):
    return isinstance(value, str) and value.strip().lower() in {"no","private","restricted"}


def access_profiles(tags):
    highway = tags.get("highway")
    if not isinstance(highway, str):
        return set(), set()
    access = tags.get("access")
    if is_denied(access):
        return set(), set()
    forward, reverse = set(), set()
    if highway in WALK_HIGHWAYS and not is_denied(tags.get("foot")):
        forward.add("walk"); reverse.add("walk")
    if highway in BIKE_HIGHWAYS and not is_denied(tags.get("bicycle")):
        forward.add("bike"); reverse.add("bike")
    if highway in DRIVE_HIGHWAYS and not is_denied(tags.get("motor_vehicle") or tags.get("vehicle")):
        forward.add("drive"); reverse.add("drive")
    bike_allowed = "bike" in forward
    one_way = str(tags.get("oneway","")).lower() in {"yes","1","true"} or tags.get("junction") == "roundabout"
    reverse_only = str(tags.get("oneway","")).lower() == "-1"
    if one_way:
        reverse.difference_update({"drive","bike"})
        if bike_allowed and tags.get("oneway:bicycle") == "no":
            reverse.add("bike")
    elif reverse_only:
        forward.difference_update({"drive","bike"})
        if bike_allowed and tags.get("oneway:bicycle") == "no":
            forward.add("bike")
    if tags.get("oneway:foot") == "yes":
        reverse.discard("walk")
    if tags.get("oneway:foot") == "-1":
        forward.discard("walk")
    return forward, reverse


def parse_bounds(value):
    try:
        bounds = [float(part.strip()) for part in value.split(",")]
    except (AttributeError, ValueError):
        fail("--bounds must be min_lon,min_lat,max_lon,max_lat.")
    if len(bounds) != 4 or not all(math.isfinite(x) for x in bounds):
        fail("--bounds must contain four finite numbers.")
    west,south,east,north = bounds
    if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
        fail("--bounds are outside geographic ranges or have zero area.")
    return bounds


def normalize(document, bounds, max_elements=MAX_ELEMENTS, max_nodes=MAX_NODES, max_ways=MAX_WAYS):
    elements = document.get("elements") if isinstance(document, dict) else None
    if not isinstance(elements, list):
        fail("Input must be an Overpass JSON object with an elements array.")
    if len(elements) > max_elements:
        fail(f"Overpass element count exceeds configured limit ({max_elements}).")
    west,south,east,north = bounds
    raw_nodes, ways = {}, []
    for element in elements:
        if not isinstance(element, dict):
            continue
        kind, raw_id = element.get("type"), element.get("id")
        if kind == "node":
            if isinstance(raw_id,bool) or not isinstance(raw_id,(int,str)) or not str(raw_id).isdigit():
                continue
            lat,lon = element.get("lat"),element.get("lon")
            if isinstance(lat,bool) or isinstance(lon,bool):
                continue
            try: lat,lon=float(lat),float(lon)
            except (TypeError,ValueError): continue
            if not (math.isfinite(lat) and math.isfinite(lon) and -90<=lat<=90 and -180<=lon<=180):
                continue
            if west<=lon<=east and south<=lat<=north:
                raw_nodes[str(raw_id)]={"id":str(raw_id),"lat":lat,"lon":lon}
                if len(raw_nodes)>max_nodes:
                    fail(f"OSM node count exceeds configured limit ({max_nodes}).")
        elif kind == "way":
            if isinstance(raw_id,bool) or not isinstance(raw_id,(int,str)) or not str(raw_id).isdigit():
                continue
            refs=element.get("nodes")
            tags=element.get("tags") or {}
            if not isinstance(refs,list) or len(refs)<2 or not isinstance(tags,dict):
                continue
            forward,reverse=access_profiles(tags)
            if not forward and not reverse:
                continue
            ways.append((str(raw_id),[str(x) for x in refs],forward,reverse,tags))
            if len(ways)>max_ways:
                fail(f"OSM road way count exceeds configured limit ({max_ways}).")
    if len(raw_nodes)>max_nodes:
        fail(f"OSM node count exceeds configured limit ({max_nodes}).")

    used,edges=set(),[]
    for way_id,refs,forward,reverse,tags in ways:
        for index in range(len(refs)-1):
            left,right=refs[index],refs[index+1]
            if left==right or left not in raw_nodes or right not in raw_nodes:
                continue
            a,b=raw_nodes[left],raw_nodes[right]
            distance=haversine((a["lat"],a["lon"]),(b["lat"],b["lon"]))
            if not math.isfinite(distance) or distance<=0:
                continue
            highway=tags.get("highway")
            if forward:
                edges.append({"from":left,"to":right,"distance_m":round(distance,2),"oneway":True,
                              "allowed_profiles":sorted(forward),"way_id":way_id,"highway":highway})
                used.update((left,right))
            if reverse:
                edges.append({"from":right,"to":left,"distance_m":round(distance,2),"oneway":True,
                              "allowed_profiles":sorted(reverse),"way_id":way_id,"highway":highway})
                used.update((left,right))
    if len(used)<2 or not edges:
        fail("No connected routable road segments found inside the requested bounds.")
    nodes=[raw_nodes[node_id] for node_id in sorted(used)]
    edges.sort(key=lambda e:(e["from"],e["to"],e["way_id"],e["highway"]))
    profiles=sorted({profile for edge in edges for profile in edge["allowed_profiles"]})
    return {"nodes":nodes,"edges":edges},profiles


def atomic_write(path: Path, data: bytes):
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile("wb",dir=path.parent,delete=False) as handle:
        temp=Path(handle.name)
        try:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        except Exception:
            temp.unlink(missing_ok=True)
            raise
    temp.replace(path)


def sign_manifest(manifest, key_path: Path, key_id: str):
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,128}",key_id or ""):
        fail("--key-id must contain 1-128 letters, digits, dots, underscores or hyphens.")
    unsigned=canonical_json(manifest)
    with tempfile.TemporaryDirectory(prefix="fsg-route-sign-") as directory:
        payload=Path(directory)/"manifest.json"; signature=Path(directory)/"manifest.sig"
        payload.write_bytes(unsigned)
        subprocess.run(["openssl","pkeyutl","-sign","-rawin","-inkey",str(key_path),"-in",str(payload),"-out",str(signature)],check=True,capture_output=True,text=True)
        import base64
        manifest["signature"]={"algorithm":"Ed25519","key_id":key_id,"value":base64.b64encode(signature.read_bytes()).decode("ascii")}


def require_approved_osm_rights(source_registry_path, license_registry_path):
    source_doc=json.loads(Path(source_registry_path).read_text(encoding="utf-8"))
    license_doc=json.loads(Path(license_registry_path).read_text(encoding="utf-8"))
    sources={item.get("id"):item for item in source_doc.get("sources",[]) if isinstance(item,dict)}
    licenses={item.get("id"):item for item in license_doc.get("licenses",[]) if isinstance(item,dict)}
    source=sources.get("openstreetmap"); license_record=licenses.get("odbl-1.0")
    if not source or not license_record:
        fail("OSM source and ODbL 1.0 licence must exist in the approved registries before signing.")
    for label,record in (("source",source),("licence",license_record)):
        if record.get("review_status")!="approved" or not record.get("reviewed_by") or not record.get("reviewed_at"):
            fail(f"OSM {label} is not human-reviewed and approved; unsigned candidate only.")
        evidence=record.get("evidence_urls")
        if not isinstance(evidence,list) or not evidence or any(not isinstance(url,str) or not url.startswith("https://") for url in evidence):
            fail(f"OSM {label} approval requires HTTPS evidence URLs.")
    for field in ("commercial_use","storage","modification","redistribution"):
        if license_record.get(field) is not True:
            fail(f"OSM ODbL registry does not explicitly permit {field}.")
    if license_record.get("share_alike") is not True or not license_record.get("share_alike_compliance"):
        fail("OSM ODbL share-alike compliance plan must be documented before signing.")
    return source,license_record


def build(args):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,79}",args.pack_id):
        fail("--pack-id must be a lowercase stable identifier.")
    if not re.fullmatch(r"[A-Z]{2}",args.country_code):
        fail("--country-code must be ISO alpha-2.")
    if not args.version.strip():
        fail("--version is required.")
    if not args.graph_url.startswith("https://"):
        fail("--graph-url must be HTTPS.")
    if (args.signing_key is None) != (args.key_id is None):
        fail("--signing-key and --key-id must be supplied together.")
    approved_source=approved_license=None
    if args.signing_key:
        approved_source,approved_license=require_approved_osm_rights(args.source_registry,args.license_registry)
    if not args.input.is_file() or args.input.stat().st_size>MAX_INPUT_BYTES:
        fail("Overpass input is missing or exceeds the 256 MiB limit.")
    bounds=parse_bounds(args.bounds)
    document=json.loads(args.input.read_text(encoding="utf-8"))
    graph,profiles=normalize(document,bounds,args.max_elements,args.max_nodes,args.max_ways)
    graph_bytes=json.dumps(graph,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8")
    if len(graph_bytes)>MAX_GRAPH_BYTES:
        fail(f"Routing graph exceeds the {MAX_GRAPH_BYTES}-byte device installer limit; split the region.")
    atomic_write(args.graph_output,graph_bytes)
    manifest={
        "schema_version":1,"id":args.pack_id,"version":args.version,"country_code":args.country_code,
        "bounds":bounds,"graph_url":args.graph_url,"graph_bytes":len(graph_bytes),
        "graph_sha256":hashlib.sha256(graph_bytes).hexdigest(),"nodes_count":len(graph["nodes"]),
        "edges_count":len(graph["edges"]),"profiles":profiles,
        "attributions":["© OpenStreetMap contributors — ODbL 1.0"],
        "updated_at":datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00","Z"),
        "source_registry_version":args.source_registry_version,
        "license_registry_version":args.license_registry_version,
        "publication_status":"pending_review"
    }
    if approved_source and approved_license:
        manifest["source_review"]={"reviewed_by":approved_source["reviewed_by"],"reviewed_at":approved_source["reviewed_at"],"evidence_urls":approved_source["evidence_urls"]}
        manifest["license_review"]={"reviewed_by":approved_license["reviewed_by"],"reviewed_at":approved_license["reviewed_at"],"evidence_urls":approved_license["evidence_urls"],"share_alike_compliance":approved_license["share_alike_compliance"]}
    if args.signing_key:
        manifest["publication_status"]="signed_candidate_pending_release_review"
        sign_manifest(manifest,args.signing_key,args.key_id)
    manifest_bytes=json.dumps(manifest,ensure_ascii=False,indent=2,allow_nan=False).encode("utf-8")+b"\n"
    atomic_write(args.manifest_output,manifest_bytes)
    return manifest


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input",type=Path,required=True)
    parser.add_argument("--graph-output",type=Path,required=True)
    parser.add_argument("--manifest-output",type=Path,required=True)
    parser.add_argument("--pack-id",required=True)
    parser.add_argument("--version",required=True)
    parser.add_argument("--country-code",required=True)
    parser.add_argument("--bounds",required=True)
    parser.add_argument("--graph-url",required=True)
    parser.add_argument("--source-registry-version",default="1")
    parser.add_argument("--license-registry-version",default="1")
    parser.add_argument("--source-registry",type=Path,default=Path(__file__).resolve().parents[1]/"travel-safe/registries/source-registry.json")
    parser.add_argument("--license-registry",type=Path,default=Path(__file__).resolve().parents[1]/"travel-safe/registries/license-registry.json")
    parser.add_argument("--max-elements",type=int,default=MAX_ELEMENTS)
    parser.add_argument("--max-nodes",type=int,default=MAX_NODES)
    parser.add_argument("--max-ways",type=int,default=MAX_WAYS)
    parser.add_argument("--signing-key",type=Path)
    parser.add_argument("--key-id")
    args=parser.parse_args()
    try:
        if not 1<=args.max_elements<=MAX_ELEMENTS or not 1<=args.max_nodes<=MAX_NODES or not 1<=args.max_ways<=MAX_WAYS:
            fail("Configured element/node/way limits are outside safe bounds.")
        manifest=build(args)
        print(json.dumps({"id":manifest["id"],"nodes":manifest["nodes_count"],"edges":manifest["edges_count"],
                          "profiles":manifest["profiles"],"graph_bytes":manifest["graph_bytes"],
                          "publication_status":manifest["publication_status"]}))
        return 0
    except (OSError,json.JSONDecodeError,UnicodeError,ValueError,subprocess.CalledProcessError) as error:
        print(f"Offline route graph build rejected: {error}",file=sys.stderr)
        return 2


if __name__=="__main__":
    raise SystemExit(main())
