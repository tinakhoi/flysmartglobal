#!/usr/bin/env python3
"""Build a review-only GeoNames destination import; never publishes records automatically."""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

GEONAMES_HOME = "https://www.geonames.org"
DATA_URL = "https://download.geonames.org/export/dump/"
LICENSE = "Creative Commons Attribution 4.0 International (CC BY 4.0)"
SOURCE_NAME = "GeoNames (CC BY 4.0)"
SUPPORTED_LANGUAGES = ("en", "es", "vi")


def sql(value: object) -> str:
    return "'" + str(value if value is not None else "").replace("'", "''") + "'"


def slugify(value: str) -> str:
    value = value.encode("ascii", "ignore").decode("ascii").lower()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value or "place"


def sha256(path: Path | None) -> str | None:
    if path is None:
        return None
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_country_info(path: Path, country_codes: set[str]) -> dict[str, dict[str, str]]:
    countries: dict[str, dict[str, str]] = {}
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.reader((line for line in stream if not line.startswith("#")), delimiter="\t"):
            if len(row) < 17:
                continue
            code = row[0].strip().upper()
            if code in country_codes:
                countries[code] = {"name": row[4].strip(), "geonameid": row[16].strip()}
    missing = sorted(country_codes - countries.keys())
    if missing:
        raise ValueError("Country codes missing from countryInfo.txt: " + ", ".join(missing))
    return countries


def read_alternate_names(path: Path | None, wanted_ids: set[str]) -> dict[str, dict[str, str]]:
    selected: dict[str, dict[str, tuple[int, int, str]]] = {}
    if path is None:
        return {}
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.reader((line for line in stream if not line.startswith("#")), delimiter="\t"):
            if len(row) < 8 or row[1] not in wanted_ids or row[2] not in ("es", "vi"):
                continue
            if row[7] == "1" or not row[3].strip():
                continue
            preferred = 0 if row[4] == "1" else 1
            short = 0 if row[5] == "1" else 1
            candidate = (preferred, short, row[3].strip())
            current = selected.setdefault(row[1], {}).get(row[2])
            if current is None or candidate < current:
                selected[row[1]][row[2]] = candidate
    return {geo_id: {lang: item[2] for lang, item in values.items()} for geo_id, values in selected.items()}


def read_cities(path: Path, country_codes: set[str], min_population: int) -> list[dict[str, object]]:
    cities: dict[str, dict[str, object]] = {}
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.reader(stream, delimiter="\t"):
            if len(row) < 19:
                continue
            geo_id, name, ascii_name = row[0].strip(), row[1].strip(), row[2].strip()
            country = row[8].strip().upper()
            try:
                latitude, longitude, population = float(row[4]), float(row[5]), int(row[14] or 0)
            except ValueError:
                continue
            if (not geo_id or not name or country not in country_codes or row[6] != "P"
                    or population < min_population or not (-90 <= latitude <= 90)
                    or not (-180 <= longitude <= 180)):
                continue
            cities[geo_id] = {
                "geonameid": geo_id, "name": name, "ascii_name": ascii_name or name,
                "country_code": country, "latitude": latitude, "longitude": longitude,
                "population": population, "feature_code": row[7].strip(),
                "timezone": row[17].strip(), "modified": row[18].strip(),
            }
    return sorted(cities.values(), key=lambda item: (str(item["country_code"]), -int(item["population"]), str(item["name"]).casefold()))


def build_import(cities_path: Path, country_info_path: Path, alternate_names_path: Path | None,
                 country_codes: set[str], min_population: int, checked_at: str) -> tuple[str, dict[str, object]]:
    if not country_codes or any(not re.fullmatch(r"[A-Z]{2}", code) for code in country_codes):
        raise ValueError("Use comma-separated ISO 3166-1 alpha-2 country codes.")
    countries = read_country_info(country_info_path, country_codes)
    cities = read_cities(cities_path, country_codes, min_population)
    if not cities:
        raise ValueError("No populated places matched the selected countries and population threshold.")
    wanted_ids = {str(item["geonameid"]) for item in cities} | {v["geonameid"] for v in countries.values()}
    alternate = read_alternate_names(alternate_names_path, wanted_ids)
    input_hashes = {"cities": sha256(cities_path), "country_info": sha256(country_info_path), "alternate_names": sha256(alternate_names_path)}
    batch_seed = json.dumps({"provider":"GeoNames","input_sha256":input_hashes,"country_codes":sorted(country_codes),"minimum_population":min_population,"checked_at":checked_at}, sort_keys=True, separators=(",", ":"))
    batch_id = "geonames-" + hashlib.sha256(batch_seed.encode("utf-8")).hexdigest()[:32]
    preflight = [
        "CREATE TEMP TABLE _fsg_geonames_import_guard (ok INTEGER NOT NULL CHECK(ok = 1));",
        "CREATE TEMP TRIGGER _fsg_geonames_import_abort BEFORE INSERT ON _fsg_geonames_import_guard WHEN NEW.ok <> 1 BEGIN SELECT RAISE(ROLLBACK, 'GeoNames import blocked: this batch was previously rolled back or is not applicable.'); END;",
        f"INSERT INTO _fsg_geonames_import_guard(ok) SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM destination_import_batches WHERE id={sql(batch_id)}) OR EXISTS(SELECT 1 FROM destination_import_batches WHERE id={sql(batch_id)} AND provider='GeoNames' AND status='applied') THEN 1 ELSE 0 END;",
        "DROP TRIGGER _fsg_geonames_import_abort;",
        "DROP TABLE _fsg_geonames_import_guard;",
    ]
    lines = [
        "-- GeoNames destination import. CC BY 4.0 attribution is required.",
        "-- All imported records remain DRAFT until human review; no records are auto-published.",
        "BEGIN TRANSACTION;",
        *preflight,
    ]
    for code, country in sorted(countries.items()):
        country_id = "geonames-country-" + code.lower()
        country_slug = code.lower()
        lines.append(
            "INSERT INTO destinations(id,parent_id,kind,country_code,slug,source_name,source_url,source_checked_at,status,import_batch_id) "
            f"SELECT {sql(country_id)},NULL,'country',{sql(code)},{sql(country_slug)},{sql(SOURCE_NAME)},{sql(GEONAMES_HOME)},{sql(checked_at)},'draft',{sql(batch_id)} "
            f"WHERE NOT EXISTS(SELECT 1 FROM destinations WHERE kind='country' AND country_code={sql(code)});"
        )
        names = {"en": country["name"], **alternate.get(country["geonameid"], {})}
        for lang in SUPPORTED_LANGUAGES:
            name = names.get(lang, country["name"])
            lines.append(
                "INSERT OR IGNORE INTO destination_translations(destination_id,language,name,intro,seo_title,meta_description,content_json,reviewed_at,import_batch_id) "
                f"SELECT id,{sql(lang)},{sql(name)},'','','','{{}}',NULL,{sql(batch_id)} FROM destinations WHERE kind='country' AND country_code={sql(code)} LIMIT 1;"
            )
    for city in cities:
        geo_id = str(city["geonameid"])
        code = str(city["country_code"])
        city_id = "geonames-city-" + geo_id
        name = str(city["name"])
        city_slug = slugify(str(city["ascii_name"])) + "-" + geo_id
        source_url = GEONAMES_HOME + "/" + geo_id + "/"
        lines.append(
            "INSERT OR IGNORE INTO destinations(id,parent_id,kind,country_code,slug,latitude,longitude,source_name,source_url,source_checked_at,status,import_batch_id) "
            f"VALUES({sql(city_id)},(SELECT id FROM destinations WHERE kind='country' AND country_code={sql(code)} LIMIT 1),'city',{sql(code)},{sql(city_slug)},{float(city['latitude']):.6f},{float(city['longitude']):.6f},{sql(SOURCE_NAME)},{sql(source_url)},{sql(checked_at)},'draft',{sql(batch_id)});" 
        )
        names = {"en": name, **alternate.get(geo_id, {})}
        for lang in SUPPORTED_LANGUAGES:
            translated_name = names.get(lang, name)
            lines.append(
                "INSERT OR IGNORE INTO destination_translations(destination_id,language,name,intro,seo_title,meta_description,content_json,reviewed_at,import_batch_id) "
                f"VALUES({sql(city_id)},{sql(lang)},{sql(translated_name)},'','','','{{}}',NULL,{sql(batch_id)});"
            )
    lines.append("COMMIT;")
    manifest = {
        "batch_id": batch_id,
        "provider": "GeoNames",
        "source_url": DATA_URL,
        "license": LICENSE,
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "upstream_refresh_cadence": "Daily",
        "application_refresh_automated": False,
        "commercial_use_allowed": True,
        "attribution_required": True,
        "attribution_text": "Geographical names and populated-place coordinates © GeoNames, licensed under CC BY 4.0.",
        "accuracy_notice": "GeoNames data is provided as-is without warranty of accuracy, timeliness or completeness; imported records remain draft pending human review.",
        "checked_at": checked_at,
        "country_codes": sorted(country_codes),
        "minimum_population": min_population,
        "city_count": len(cities),
        "country_count": len(countries),
        "input_sha256": input_hashes,
        "alternate_names_available": alternate_names_path is not None,
        "published_automatically": False,
    }
    batch_record = ("INSERT OR IGNORE INTO destination_import_batches(id,provider,source_url,license,attribution_text,checked_at,country_codes_json,manifest_json,status) "
        f"VALUES({sql(batch_id)},{sql('GeoNames')},{sql(DATA_URL)},{sql(LICENSE)},{sql(manifest['attribution_text'])},{sql(checked_at)},{sql(json.dumps(sorted(country_codes)))},{sql(json.dumps(manifest, ensure_ascii=False, sort_keys=True))},'applied');")
    lines.insert(3 + len(preflight), batch_record)
    return "\n".join(lines) + "\n", manifest




def build_reconciliation(batch_id: str) -> str:
    if not re.fullmatch(r"geonames-[0-9a-f]{32}", batch_id):
        raise ValueError("Invalid GeoNames batch ID.")
    batch = sql(batch_id)
    return (
        "-- Read-only reconciliation for one exact GeoNames batch.\\n"
        "SELECT b.id AS batch_id,b.status,b.checked_at, "
        "CAST(json_extract(b.manifest_json,'$.country_count') AS INTEGER) + CAST(json_extract(b.manifest_json,'$.city_count') AS INTEGER) AS source_candidate_destinations, "
        "(SELECT COUNT(*) FROM destinations d WHERE d.import_batch_id=b.id) AS inserted_destinations, "
        "(SELECT COUNT(*) FROM destinations d WHERE d.import_batch_id=b.id AND d.status<>'draft') AS non_draft_destinations, "
        "(SELECT COUNT(*) FROM destination_translations t WHERE t.import_batch_id=b.id) AS inserted_translations, "
        "(SELECT COUNT(*) FROM destinations d WHERE d.import_batch_id=b.id AND (NOT EXISTS(SELECT 1 FROM destination_translations t WHERE t.destination_id=d.id AND t.language='en') OR NOT EXISTS(SELECT 1 FROM destination_translations t WHERE t.destination_id=d.id AND t.language='es') OR NOT EXISTS(SELECT 1 FROM destination_translations t WHERE t.destination_id=d.id AND t.language='vi'))) AS destinations_missing_languages "
        f"FROM destination_import_batches b WHERE b.id={batch};\\n"
    )

def build_rollback(batch_id: str) -> str:
    if not re.fullmatch(r"geonames-[0-9a-f]{32}", batch_id):
        raise ValueError("Invalid GeoNames batch ID.")
    batch = sql(batch_id)
    statements = [
        "-- Review this rollback SQL before running it against the same isolated database.",
        "-- Deletes only translations and destinations explicitly tagged with this batch.",
        "-- Refuses to proceed when external child/business references exist.",
        "PRAGMA foreign_keys = ON;",
        "BEGIN IMMEDIATE;",
        "CREATE TEMP TABLE _fsg_geonames_rollback_guard (ok INTEGER NOT NULL CHECK(ok = 1));",
        "CREATE TEMP TRIGGER _fsg_geonames_rollback_abort BEFORE INSERT ON _fsg_geonames_rollback_guard WHEN NEW.ok <> 1 BEGIN SELECT RAISE(ROLLBACK, 'GeoNames rollback blocked: batch missing, already rolled back, or externally referenced.'); END;",
        f"INSERT INTO _fsg_geonames_rollback_guard(ok) SELECT CASE WHEN EXISTS(SELECT 1 FROM destination_import_batches WHERE id={batch} AND provider='GeoNames' AND status='applied') THEN 1 ELSE 0 END;",
        f"INSERT INTO _fsg_geonames_rollback_guard(ok) SELECT CASE WHEN EXISTS(SELECT 1 FROM destinations child JOIN destinations parent ON child.parent_id=parent.id WHERE parent.import_batch_id={batch} AND (child.import_batch_id IS NULL OR child.import_batch_id<>{batch})) THEN 0 ELSE 1 END;",
    ]
    for table, column in (("businesses", "primary_destination_id"), ("business_locations", "destination_id"), ("business_services", "destination_id"), ("marketplace_offers", "destination_id")):
        statements.append(f"INSERT INTO _fsg_geonames_rollback_guard(ok) SELECT CASE WHEN EXISTS(SELECT 1 FROM {table} entity JOIN destinations d ON entity.{column}=d.id WHERE d.import_batch_id={batch}) THEN 0 ELSE 1 END;")
    statements.extend([
        f"DELETE FROM destination_translations WHERE import_batch_id={batch};",
        f"DELETE FROM destinations WHERE import_batch_id={batch} AND kind<>'country';",
        f"DELETE FROM destinations WHERE import_batch_id={batch} AND kind='country';",
        f"UPDATE destination_import_batches SET status='rolled_back',rolled_back_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id={batch} AND status='applied';",
        "DROP TRIGGER _fsg_geonames_rollback_abort;",
        "DROP TABLE _fsg_geonames_rollback_guard;",
        "COMMIT;",
    ])
    return "\n".join(statements) + "\n"

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cities", required=True, type=Path, help="Extracted GeoNames cities15000.txt")
    parser.add_argument("--country-info", required=True, type=Path, help="GeoNames countryInfo.txt")
    parser.add_argument("--alternate-names", type=Path, help="Optional extracted alternateNamesV2.txt")
    parser.add_argument("--country-codes", default="MX,US,JP,FR,ES,TH")
    parser.add_argument("--min-population", type=int, default=15000)
    parser.add_argument("--checked-at", default=datetime.now(timezone.utc).date().isoformat())
    parser.add_argument("--output-sql", required=True, type=Path)
    parser.add_argument("--output-manifest", required=True, type=Path)
    parser.add_argument("--output-rollback-sql", type=Path, help="Optional guarded rollback SQL for this exact batch.")
    parser.add_argument("--output-reconciliation-sql", type=Path, help="Optional read-only SQL to reconcile this exact batch after import.")
    args = parser.parse_args()
    codes = {item.strip().upper() for item in args.country_codes.split(",") if item.strip()}
    sql_text, manifest = build_import(args.cities, args.country_info, args.alternate_names, codes, args.min_population, args.checked_at)
    args.output_sql.parent.mkdir(parents=True, exist_ok=True)
    args.output_manifest.parent.mkdir(parents=True, exist_ok=True)
    args.output_sql.write_text(sql_text, encoding="utf-8")
    args.output_manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.output_rollback_sql:
        args.output_rollback_sql.parent.mkdir(parents=True, exist_ok=True)
        args.output_rollback_sql.write_text(build_rollback(str(manifest["batch_id"])), encoding="utf-8")
    if args.output_reconciliation_sql:
        args.output_reconciliation_sql.parent.mkdir(parents=True, exist_ok=True)
        args.output_reconciliation_sql.write_text(build_reconciliation(str(manifest["batch_id"])), encoding="utf-8")
    print(f"Prepared {manifest['city_count']} draft cities for {manifest['country_count']} countries.")
    print("No database was modified. Review the generated SQL and manifest before applying to staging.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
