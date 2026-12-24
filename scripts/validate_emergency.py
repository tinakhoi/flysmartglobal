#!/usr/bin/env python3
"""Focused regression checks for the production Emergency Assistance integration."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
errors = []
ui_path = ROOT / "emergency-help.js"
worker_path = ROOT / "worker" / "src" / "index.js"
html_path = ROOT / "index.html"
ui = ui_path.read_text(encoding="utf-8")
worker = worker_path.read_text(encoding="utf-8")
html = html_path.read_text(encoding="utf-8")

for token in (
    'id="fsg-em-query"', 'id="fsg-em-search"', 'id="fsg-em-gps"',
    'id="fsg-em-place-select"', 'navigator.geolocation.getCurrentPosition',
    '/api/emergency/geocode', '/api/emergency/nearby',
    'async function renderMap(', 'L.marker([p.lat,p.lon])',
    'openstreetmap.org/export/embed.html', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    'openstreetmap.org/search?query=', 'function safeWebUrl(', 'selectLocation',
):
    if token not in ui:
        errors.append(f"Emergency UI missing: {token}")

for lang, expected in {
    "EN": ("Find Emergency Services Near You", "City or address", "Use my current location"),
    "ES": ("Encuentra servicios de emergencia cerca de ti", "Ciudad o dirección", "Usar mi ubicación actual"),
    "VI": ("Tìm dịch vụ khẩn cấp gần bạn", "Thành phố hoặc địa chỉ", "Sử dụng vị trí hiện tại của tôi"),
}.items():
    for token in expected:
        if token not in ui:
            errors.append(f"Emergency UI {lang} translation missing: {token}")

if "watchPosition(" in ui or "localStorage" in ui:
    errors.append("Emergency UI must not continuously track or persist location")
if "emergency-help.js" not in html:
    errors.append("Homepage does not load Emergency Assistance UI")

start = worker.find("// Public emergency location lookup.")
end = worker.find("// Privacy-minimal outbound affiliate click measurement.", start)
route = worker[start:end] if start >= 0 and end > start else ""
for token in (
    "/api/emergency/geocode", "/api/emergency/nearby",
    "photon.komoot.io/api/", "photon.komoot.io/reverse",
    "nominatim.openstreetmap.org/search", "nominatim.openstreetmap.org/reverse",
    "overpass-api.de/api/interpreter", "maps.mail.ru/osm/tools/overpass/api/interpreter",
    "overpass.openstreetmap.ru/api/interpreter", "overpass.private.coffee/api/interpreter", "hasCoordinates", "around:10000",
):
    if token not in route:
        errors.append(f"Production Worker missing emergency API behavior: {token}")
if not route:
    errors.append("Production Worker emergency routes were not found before affiliate routes")
if "emergency-nominatim-global" not in worker or "-1.2 seconds" not in worker:
    errors.append("Production Worker must share the atomic global Nominatim rate gate across routes")

if re.search(r"(?:INSERT INTO|UPDATE)\s+emergency", route, re.I):
    errors.append("Precise emergency coordinates must not be persisted")

migration = (ROOT / "worker" / "migrations" / "0001_initial.sql").read_text(encoding="utf-8")
if "CREATE TABLE IF NOT EXISTS auth_attempts" not in migration:
    errors.append("Existing D1 auth_attempts rate-limit table is required for emergency API")

if "fsg_language" not in (ROOT / "travel-safety" / "index.html").read_text(encoding="utf-8") or "FSG_TRAVEL_SAFETY_LANGUAGE" not in (ROOT / "travel-safety" / "index.html").read_text(encoding="utf-8"):
    errors.append("Travel Safety page must inherit and persist the shared EN/ES/VI language preference")
for token in ("chooseLocationHint:", "select.hidden=false", "select.focus();return;"):
    if token not in ui:
        errors.append(f"Emergency location disambiguation is missing: {token}")
if "if(!places.length){" not in worker:
    errors.append("Nearby search must fall back to Photon/Nominatim when Overpass returns a valid but empty result set")

if errors:
    print("\n".join("ERROR: " + item for item in errors))
    raise SystemExit(1)
print("Emergency Assistance production integration checks passed (EN/ES/VI, manual search, opt-in GPS, OSM map, Worker API and D1 rate-limit schema).")

# Consular finder must not turn global geocoder matches into local embassy results.
embassy_start = ui.find("async function embassy(){")
embassy_end = ui.find('\n$("fsg-em-gps").onclick=', embassy_start)
embassy_fn = ui[embassy_start:embassy_end] if embassy_start >= 0 and embassy_end > embassy_start else ""
for token in (
    "https://www.openstreetmap.org/search?query=",
    "https://vnembassy-mexico.mofa.gov.vn/vi/trang-chu",
    "https://lanhsuvietnam.gov.vn/",
    "https://www.usembassy.gov/",
    "safeWebUrl(directoryUrl)",
):
    if token not in embassy_fn:
        errors.append(f"Consular finder missing expected official/map link behavior: {token}")
if 'fetch("/api/emergency/geocode"' in embassy_fn or "const q=n+\" embassy consulate in \"+place" in embassy_fn:
    errors.append("Consular finder must not display unfiltered global geocoder results as destination-country missions")
if "embassy or consulate in " not in embassy_fn:
    errors.append("Consular map search must include both passport nationality and destination country")

for token in (
    "Embassy of Viet Nam in Mexico",
    "Embajada de Vietnam en México",
    "Đại sứ quán Việt Nam tại Mexico",
    "Sierra Ventana No. 255, Col. Lomas de Chapultepec",
    "https://vnembassy-mexico.mofa.gov.vn/en/",
    "encodeURIComponent(missionAddress)",
    "https://vnembassy-mexico.mofa.gov.vn/vi/trang-chu",
    "+52 55 5282 4587",
    "vietnammexico@gmail.com",
    "tel:+525552824587",
):
    if token not in embassy_fn:
        errors.append(f"Consular finder missing localized official Vietnam mission details: {token}")

if errors:
    print("\n".join("ERROR: " + item for item in errors))
    raise SystemExit(1)
print("Emergency Assistance and Consular Finder regression checks passed.")
