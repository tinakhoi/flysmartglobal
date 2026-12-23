#!/usr/bin/env python3
# CI also runs on pushes to the platform integration branch.
"""Dependency-free static checks for the FLYSMARTGLOBAL Pages site."""
from html.parser import HTMLParser
from pathlib import Path
import subprocess
import re
import sqlite3
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
errors = []
checked_js = 0
checked_html = 0

class ScriptParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.current = None
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            self.current = {"attrs": attrs, "body": []}
        if tag == "script" and attrs.get("src"):
            self.assets.append(attrs["src"])
        if tag == "link" and "stylesheet" in attrs.get("rel", "").lower().split():
            if attrs.get("href"):
                self.assets.append(attrs["href"])

    def handle_data(self, data):
        if self.current is not None:
            self.current["body"].append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.current is not None:
            self.scripts.append(self.current)
            self.current = None

def local_path(url):
    url = url.split("?", 1)[0].split("#", 1)[0]
    if not url or url.startswith(("http://", "https://", "data:", "mailto:", "tel:", "//")):
        return None
    if url.startswith("/"):
        return ROOT / url.lstrip("/")
    return None

for js in sorted(ROOT.rglob("*.js")):
    if any(part in {"node_modules", ".git"} for part in js.parts):
        continue
    result = subprocess.run(["node", "--check", str(js)], capture_output=True, text=True)
    checked_js += 1
    if result.returncode:
        errors.append(f"JavaScript syntax error in {js.relative_to(ROOT)}: {result.stderr.strip()}")

for html in sorted(ROOT.rglob("*.html")):
    if any(part in {"node_modules", ".git"} for part in html.parts):
        continue
    parser = ScriptParser()
    try:
        parser.feed(html.read_text(encoding="utf-8"))
        parser.close()
    except Exception as exc:
        errors.append(f"HTML parse error in {html.relative_to(ROOT)}: {exc}")
        continue
    checked_html += 1
    for asset in parser.assets:
        path = local_path(asset)
        if path is not None and not path.exists():
            errors.append(f"Missing local asset in {html.relative_to(ROOT)}: {asset}")
    for number, block in enumerate(parser.scripts, 1):
        attrs = block["attrs"]
        if attrs.get("src") or attrs.get("type", "").lower() in {"application/ld+json", "application/json"}:
            continue
        source = "".join(block["body"]).strip()
        if not source:
            continue
        with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8") as tmp:
            tmp.write(source)
            tmp.flush()
            result = subprocess.run(["node", "--check", tmp.name], capture_output=True, text=True)
        if result.returncode:
            errors.append(f"Inline JavaScript syntax error in {html.relative_to(ROOT)} script #{number}: {result.stderr.strip()}")

# Keep critical EN/ES/VI feature labels localized and prevent this regression.
safe_trip_file = ROOT / "safe-trip.js"
if safe_trip_file.exists():
    safe_trip = safe_trip_file.read_text(encoding="utf-8")
    for lang, expected in (("en", 'button:"Safe Trip"'), ("es", 'button:"Viaje seguro"'), ("vi", 'button:"An toàn chuyến đi"')):
        start = safe_trip.find(f"{lang}:{{")
        end = safe_trip.find("},", start) if start >= 0 else -1
        if start < 0 or end < 0 or expected not in safe_trip[start:end]:
            errors.append(f"Safe Trip {lang.upper()} label is missing or not localized: {expected}")
        elif lang != "en" and "Safe Trip" in safe_trip[start:end]:
            errors.append(f"Safe Trip {lang.upper()} translation still contains the English feature name")

affiliate_file = ROOT / "affiliate-center.js"
if affiliate_file.exists():
    affiliate = affiliate_file.read_text(encoding="utf-8")
    for token in ("Affiliate disclosure:", "providerQuote:", "Live provider quotes are not connected yet.", "never receives, exchanges or transfers their money."):
        if token not in affiliate:
            errors.append(f"Affiliate partner centre is missing a truthful provider/referral disclosure: {token}")
    for label in ("Transferencias internacionales", "Chuyển tiền quốc tế", "International transfers"):
        if label not in affiliate:
            errors.append(f"Affiliate money-transfer center is missing localized text: {label}")
    for provider in ("Wise", "Xe", "Remitly", "WorldRemit", "Western Union"):
        if f'name:"{provider}"' not in affiliate:
            errors.append(f"Affiliate money-transfer center is missing provider candidate: {provider}")
    for token in ('compare:"So sánh lựa chọn chuyển tiền quốc tế"', 'providerQuote:"Consultar cotización en el sitio del proveedor"', 'providerQuote:"Xem báo giá trực tiếp trên website đối tác"', 'originByLanguage={en:"US",es:"MX",vi:"VN"}'):
        if token not in affiliate:
            errors.append(f"Affiliate center Vietnamese localization or VND origin is missing: {token}")


vi_trust = ROOT / "vi" / "trust-safety" / "index.html"
if vi_trust.exists() and "<h2>An toàn chuyến đi và dữ liệu vị trí</h2>" not in vi_trust.read_text(encoding="utf-8"):
    errors.append("Vietnamese Trust Center Safe Trip heading is not localized")

fx_file = ROOT / "destination-currency.js"
if not fx_file.exists():
    errors.append("Destination currency reference module is missing")
else:
    fx = fx_file.read_text(encoding="utf-8")
    for token in ("api.frankfurter.dev/v2/rate/", 'function localeCurrency()', 'getElementById("fsg-fx-source-currency")', "not a payment", "unavailable"):
        if token not in fx:
            errors.append(f"Destination currency module is missing expected guardrail: {token}")

    for token in ("fsg:destination-selected", "destinationCurrencies", "Frankfurter"):
        if token not in fx:
            errors.append(f"Destination currency module is missing destination integration: {token}")

index_file = ROOT / "index.html"
if index_file.exists():
    homepage = index_file.read_text(encoding="utf-8")
    if "fsg-destination-currency" not in homepage or "/destination-currency.js" not in homepage or "fsg-fx-source-currency" not in homepage:
        errors.append("Destination currency widget is not connected to the homepage")

destination_file = ROOT / "destination-discovery.js"
if destination_file.exists() and "fsg:destination-selected" not in destination_file.read_text(encoding="utf-8"):
    errors.append("Destination Discovery does not notify the local-currency module")

# Destination weather dashboard must be localized, opt-in for location, and clearly sourced.
weather_file = ROOT / "destination-dashboard.js"
if not weather_file.exists():
    errors.append("Destination weather dashboard module is missing")
else:
    weather_text = weather_file.read_text(encoding="utf-8")
    for token in ('en: {', 'es: {', 'vi: {', 'api.open-meteo.com/v1/forecast',
                  'geocoding-api.open-meteo.com/v1/search', 'navigator.geolocation.getCurrentPosition',
                  'Use my location', 'Open-Meteo', 'fsg:destination-selected',
                  'getCurrentPosition(position=>'):
        if token not in weather_text:
            errors.append(f"Destination weather dashboard is missing a required localization or privacy/source guardrail: {token}")
    if 'localStorage' in weather_text or 'watchPosition' in weather_text:
        errors.append("Destination weather dashboard must not persist or continuously track location")
weather_homepage = ROOT / "index.html"
if not weather_homepage.exists() or 'destination-dashboard.js?v=20261223-weather' not in weather_homepage.read_text(encoding="utf-8"):
    errors.append("Destination weather dashboard is not loaded by the homepage")

free_api_doc = ROOT / "docs" / "FREE_API_INTEGRATIONS.md"
if not free_api_doc.exists() or "Frankfurter" not in free_api_doc.read_text(encoding="utf-8"):
    errors.append("Free API integration policy documentation is missing")

# Keep the flexible-date fare calendar connected and honestly labeled in EN/ES/VI.
trip_planner = ROOT / "trip-planning.js"
worker_file = ROOT / "worker" / "src" / "index.js"
if not trip_planner.exists() or not worker_file.exists():
    errors.append("Flexible-date price calendar source files are missing")
else:
    planner_text = trip_planner.read_text(encoding="utf-8")
    worker_text = worker_file.read_text(encoding="utf-8")
    for token in ('fareTitle:"Flexible-date price calendar"', 'fareTitle:"Calendario de precios por fechas flexibles"', 'fareTitle:"Lịch giá vé theo ngày linh hoạt"', '/api/flights/price-calendar?', 'fareSource'):
        if token not in planner_text:
            errors.append(f"Flexible-date price calendar UI is missing: {token}")
    for token in ('/api/flights/price-calendar', 'TRAVELPAYOUTS_API_TOKEN', 'show_to_affiliates:"true"', 'cachedData:true', 'api.travelpayouts.com/v2/prices/month-matrix'):
        if token not in worker_text:
            errors.append(f"Secure cached fare-data proxy is missing: {token}")

# Ensure language selection controls all affiliate widget currencies/locales.
index_text = (ROOT / "index.html").read_text(encoding="utf-8")
for token in ('currencyByLanguage = { en: "USD", es: "MXN", vi: "VND" }',
              'localeByLanguage = { en: "en", es: "es", vi: "vi" }',
              'setLanguage(languageControl.value, true)',
              'localStorage.setItem("fsg_language", selectedLanguage)',
              'fsg:language-changed',
              'safe-trip.js?v=20261223-6'):
    if token not in index_text:
        errors.append(f"Trilingual language/currency integration is missing: {token}")
for widget_id in ("#flights .widget-area", "#fsg-popular-widget", "#fsg-map-widget"):
    if f'reloadWidget("{widget_id}",' not in index_text:
        errors.append(f"Language currency update is not wired to widget {widget_id}")
if "localeByLanguage[lang]" not in index_text or 'searchParams.set("currency"' not in index_text:
    errors.append("Flight widgets must receive the matching locale and currency query parameters")
if 'new CustomEvent("fsg:language-changed", { detail: { language: lang, currency: selectedCurrency } })' not in index_text or '/partner-language.js' not in index_text:
    errors.append("Language-aware partner handoff or language/currency event details are missing")
partner_language = ROOT / "partner-language.js"
if not partner_language.exists():
    errors.append("Localized partner handoff module is missing")
else:
    partner_copy = partner_language.read_text(encoding="utf-8")
    for token in ('en:{title:', 'es:{title:', 'vi:{title:', 'window.addEventListener("fsg:language-changed",render)'):
        if token not in partner_copy:
            errors.append(f"Partner handoff is missing language support: {token}")


wallet_file = ROOT / "account-wallet.js"
wallet_code = wallet_file.read_text(encoding="utf-8") if wallet_file.exists() else ""
for token in ('walletCurrencyByLanguage={en:"USD",es:"MXN",vi:"VND"}', 'id="fsg-wallet-currency"', 'fsg:language-changed'):
    if token not in wallet_code:
        errors.append(f"Travel Wallet language-based currency default is missing: {token}")


# Premium travel imagery and trilingual visual system.
visual_css = ROOT / "travel-visual-system.css"
destination_js = ROOT / "destination-discovery.js"
if not visual_css.exists():
    errors.append("Premium travel visual stylesheet is missing")
else:
    visual_css_text = visual_css.read_text(encoding="utf-8")
    for token in (".fsg-flight-visual", ".fsg-dd-card-media img", "@media(max-width:640px)", "prefers-reduced-motion"):
        if token not in visual_css_text:
            errors.append(f"Travel visual stylesheet is missing responsive/accessibility rule: {token}")
for token in ('fsg-flight-visual', 'fsg-dd-hero', 'fsg-dd-tours-image', 'fsg-dd-transport-image', 'fsg-dd-stay-image', 'fsg-dd-esim-image', 'fsg-fx-image'):
    if token not in index_text:
        errors.append(f"Travel visual markup or stylesheet link is missing: {token}")
if not re.search(r'/travel-visual-system\.css\?v=[^"\\s]+', index_text):
    errors.append("Versioned premium travel stylesheet is not linked from the homepage")

if not destination_js.exists():
    errors.append("Destination discovery translations for travel visuals are missing")
else:
    destination_visuals = destination_js.read_text(encoding="utf-8")
    for token in ('en:{flightTitle:', 'es:{flightTitle:', 'vi:{flightTitle:', 'v.altTours', 'v.altTransport', 'v.altStay', 'v.altEsim', 'v.altCurrency'):
        if token not in destination_visuals:
            errors.append(f"Trilingual visual caption or image accessibility text is missing: {token}")


# Language-ready partner catalogue and first-visit browser language selection.
affiliate_center = ROOT / "affiliate-center.js"
if affiliate_center.exists():
    affiliate_copy = affiliate_center.read_text(encoding="utf-8")
    for token in ('wise.com', 'xe.com', 'fsg-ac-logo', 'google.com/s2/favicons', 'countryNames={en:', 'window.addEventListener("fsg:language-changed",render)'):
        if token not in affiliate_copy:
            errors.append(f"Partner centre is missing brand imagery or language-aware controls: {token}")
    for brand in ("Wise", "Xe"):
        if f'name:"{brand}"' not in affiliate_copy:
            errors.append(f"Partner centre is missing {brand}")
else:
    errors.append("Affiliate partner catalogue is missing")
for token in ('navigator.languages', 'navigator.language', 'localStorage.setItem("fsg_language", initialLanguage)', 'supportedLanguages.includes(savedLanguage)'):
    if token not in index_text:
        errors.append(f"First-visit language preference setup is missing: {token}")

platform_features_text = (ROOT / "platform-features.js").read_text(encoding="utf-8")
for duplicate_id in ('id="fsg-safe-title"', 'id="fsg-safe-intro"', 'id="fsg-safe-status"'):
    if duplicate_id in platform_features_text:
        errors.append(f"Rescue Safe Trip handoff must not duplicate full Safe Trip element ID: {duplicate_id}")
for token in ("safe:\"Open Safe Trip\"", "safe:\"Abrir Viaje seguro\"", "safe:\"Mở An toàn chuyến đi\"", 'id="fsg-rescue-safe-open-trip"', "fullPanelButton.click()"):
    if token not in platform_features_text:
        errors.append(f"Travel Rescue Safe Trip handoff is missing: {token}")
if "fsg_safe_road_v2" in platform_features_text or "getCurrentPosition" in platform_features_text[platform_features_text.find("// Keep one authoritative safety workflow"):]:
    errors.append("Duplicate one-time Safe on Road location capture must not compete with full Safe Trip")
safe_trip_text = (ROOT / "safe-trip.js").read_text(encoding="utf-8")
if 'window.addEventListener("fsg:language-changed",render)' not in safe_trip_text:
    errors.append("Safe Trip does not refresh translations when the global language changes")
for token in ("startRefreshPolling", "setInterval(", "clearInterval(", "10000"):
    if token not in safe_trip_text:
        errors.append(f"Safe Trip live refresh lifecycle is missing: {token}")
for token in ('fsg-safe-ride-title', 'fsg-safe-duration', 'rideDetails:details', 'durationMinutes'):
    if token not in safe_trip_text:
        errors.append(f"Safe Trip ride detail and duration UI is missing: {token}")
nav_for_safe_trip = (ROOT / "traveler-navigation.js").read_text(encoding="utf-8") if (ROOT / "traveler-navigation.js").exists() else ""
for token in ('safeTrip:"Safe Trip"', 'safeTrip:"Viaje seguro"', 'safeTrip:"An toàn chuyến đi"', 'button("safeTrip")'):
    if token not in nav_for_safe_trip:
        errors.append(f"Safe Trip is missing from traveler navigation: {token}")
ride_migration = ROOT / "worker" / "migrations" / "0005_safe_trip_ride_details.sql"
if not ride_migration.exists():
    errors.append("Safe Trip ride-details database migration is missing")
else:
    migration_text = ride_migration.read_text(encoding="utf-8")
    for token in ("ride_company", "vehicle_plate", "vehicle_color", "vehicle_model", "driver_name", "pickup", "destination", "share_minutes"):
        if token not in migration_text:
            errors.append(f"Safe Trip ride-details migration is missing field: {token}")

# Safe Trip API must be bridged through Pages and restrict credentialed CORS to explicit origins.
pages_api = ROOT / "functions" / "api" / "[[path]].js"
if not pages_api.exists() or "worker/src/index.js" not in pages_api.read_text(encoding="utf-8"):
    errors.append("Cloudflare Pages same-origin API bridge is missing")
worker_config = ROOT / "worker" / "wrangler.toml"
if not worker_config.exists():
    errors.append("Safe Trip Worker configuration is missing")
else:
    worker_config_text = worker_config.read_text(encoding="utf-8")
    if "SITE_ORIGINS" not in worker_config_text or "https://smartglobal.pages.dev" not in worker_config_text:
        errors.append("Approved FLYSMARTGLOBAL production origins are missing from Worker configuration")
worker_source_file = ROOT / "worker" / "src" / "index.js"
if worker_source_file.exists():
    worker_source = worker_source_file.read_text(encoding="utf-8")
    for token in ("function allowedOrigins(env)", "allowedOrigins(env).has(origin)", "Access-Control-Allow-Credentials"):
        if token not in worker_source:
            errors.append(f"Safe Trip API CORS allowlist is missing: {token}")

# Safe Trip location sharing must expire on the server, not only in the browser.
worker_file = ROOT / "worker" / "src" / "index.js"
expiry_migration = ROOT / "worker" / "migrations" / "0004_safe_trip_expiry.sql"
if not worker_file.exists() or not expiry_migration.exists():
    errors.append("Safe Trip server-side expiry code or migration is missing")
else:
    worker = worker_file.read_text(encoding="utf-8")
    migration = expiry_migration.read_text(encoding="utf-8")
    for token in ("4*60*60*1000", "expires_at>strftime", "expires_at<=strftime"):
        if token not in worker:
            errors.append(f"Safe Trip API is missing expiry enforcement: {token}")
    for token in ("ALTER TABLE live_shares ADD COLUMN expires_at TEXT", "'+4 hours'", "DELETE FROM live_locations"):
        if token not in migration:
            errors.append(f"Safe Trip expiry migration is missing: {token}")

sitemap = ROOT / "sitemap.xml"
if sitemap.exists():
    try:
        tree = ET.parse(sitemap)
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        for node in tree.findall(".//sm:loc", ns):
            url = (node.text or "").strip()
            path = local_path(url.replace("https://flysmartglobal.pages.dev", ""))
            if path is not None:
                target = path / "index.html" if path.is_dir() else path
                if not target.exists():
                    errors.append(f"Sitemap URL has no matching file: {url}")
    except ET.ParseError as exc:
        errors.append(f"Invalid sitemap.xml: {exc}")
else:
    errors.append("sitemap.xml is missing")


# Homepage destination, service, trust and guide translations must stay synchronized.
for token in (
    "vi:['Khám phá giá vé máy bay trên bản đồ','Khám phá giá vé và các điểm đến khởi hành từ Thành phố Mexico.']",
    "window.addEventListener('fsg:language-changed',updateMap)",
    'id="travel-guides-intro"',
    'id="guide-tools-title"', 'id="guide-savings-title"', 'id="guide-transfer-title"',
    'id="guide-esim-title"', 'id="guide-tours-title"',
    'Công cụ du lịch miễn phí & Cẩm nang du lịch thông minh',
    'Khám phá công cụ du lịch miễn phí',
    'Đọc cẩm nang du lịch tiết kiệm',
    'Khám phá phương tiện di chuyển sân bay',
    'Chọn eSIM du lịch',
    'Khám phá tour và vé tham quan',
    'destination-discovery.js?v=20261223-mobile-copy-fix'
):
    if token not in index_text:
        errors.append(f"Vietnamese homepage translation or language-refresh wiring is missing: {token}")

destination_copy_file = ROOT / "destination-discovery.js"
if destination_copy_file.exists():
    destination_copy = destination_copy_file.read_text(encoding="utf-8")
    for token in (
        'vi:{eyebrow:"KHÁM PHÁ ĐIỂM ĐẾN"',
        'toursText:"Tìm hoạt động địa phương, tour có hướng dẫn và vé tham quan."',
        'window.addEventListener("fsg:language-changed",()=>{render();'
    ):
        if token not in destination_copy:
            errors.append(f"Destination Discovery Vietnamese partner copy is missing: {token}")

# Seven-category service discovery must stay localized and linked to real sections.
for token in ('fsg-service-discovery', 'fsg-service-hotel-title', 'fsg-service-car-title',
              'fsg-service-ride-title', 'fsg-service-transfer-title',
              'fsg-service-insurance-title', 'fsg-service-tours-title',
              'fsg-service-trust-title', 'es:{', 'vi:{'):
    if token not in index_text:
        errors.append(f"Seven-category service discovery is missing required trilingual content: {token}")
for target in ('#hotels', '#cars', '#transfers', '#insurance', '#tours', '#fsg-trust-links'):
    if f'href="{target}"' not in index_text:
        errors.append(f"Seven-category service discovery is missing section link: {target}")


# Professional traveler navigation must remain responsive and fully trilingual.
nav_js_file = ROOT / "traveler-navigation.js"
nav_css_file = ROOT / "traveler-navigation.css"
if not nav_js_file.exists() or not nav_css_file.exists():
    errors.append("Professional traveler navigation JavaScript or CSS is missing")
else:
    nav_js = nav_js_file.read_text(encoding="utf-8")
    nav_css = nav_css_file.read_text(encoding="utf-8")
    for token in (
        'en:{explore:"Explore"', 'es:{explore:"Explorar"', 'vi:{explore:"Khám phá"',
        'trips:"My Trips"', 'trips:"Mis viajes"', 'trips:"Chuyến đi của tôi"',
        'world:"My World"', 'world:"Mi mundo"', 'world:"Thế giới của tôi"',
        'buddy:"Travel Buddy"', 'buddy:"Compañero de viaje"', 'buddy:"Bạn đồng hành"',
        'rescue:"Travel Rescue"', 'rescue:"Rescate de viaje"', 'rescue:"Cứu hộ du lịch"',
        'wallet:"Travel Wallet"', 'global:"Global Travel"', 'search:"Global Search"', 'search:"Búsqueda global"', 'search:"Tìm kiếm toàn cầu"', 'search:"fgGlobalSearchButton"', 'emergency:"Emergency Help Center"',
        'partners:"Partner Hub"', 'affiliate:"Affiliate Center"', 'affiliate:"Centro de afiliados"', 'affiliate:"Trung tâm affiliate"', 'partners:"fsg-partner-button"', 'affiliate:"fsg-affiliate-center-button"', 'trust:"Trust & Privacy"',
        'fsg-admin-button', 'trust:"fsg-trust-button"', 'const menuOrder=["buddy","wallet","global","destinations","search","emergency","partners","trust","admin"]', 'fsg-legacy-nav-action'
    ):
        if token not in nav_js:
            errors.append(f"Traveler navigation is missing required content or action wiring: {token}")
    for token in ('.fsg-traveler-nav__bar', '.fsg-traveler-nav__mobile-dock',
                  '@media(max-width:760px)', 'env(safe-area-inset-bottom)'):
        if token not in nav_css:
            errors.append(f"Traveler navigation responsive styling is missing: {token}")
for token in ('/traveler-navigation.css?v=20261223-single-nav',
              '/traveler-navigation.js?v=20261223-1'):
    if token not in index_text:
        errors.append(f"Homepage is not loading the professional traveler navigation asset: {token}")


# Shared localization runtime: keep future modules on the same EN/ES/VI contract.
i18n_file = ROOT / "fsg-i18n.js"
if not i18n_file.exists():
    errors.append("Shared FSGI18N localization runtime is missing")
else:
    i18n_text = i18n_file.read_text(encoding="utf-8")
    for token in ("SUPPORTED_LANGUAGES", '"en", "es", "vi"', "function register(", "function t(", "function apply(", "function subscribe(", 'fsg:language-changed'):
        if token not in i18n_text:
            errors.append(f"Shared localization runtime is missing required contract: {token}")
if '"/fsg-i18n.js?v=1"' not in index_text:
    errors.append("Shared FSGI18N runtime is not loaded by the homepage")

# Travel Readiness checklist must stay private, localized and connected.
readiness_file = ROOT / "travel-readiness.js"
if not readiness_file.exists():
    errors.append("Travel Readiness checklist module is missing")
else:
    readiness_text = readiness_file.read_text(encoding="utf-8")
    for token in ('en: {', 'es: {', 'vi: {', 'localStorage', 'fsg_travel_readiness_v1',
                  'fsg:language-changed', 'passportValid:', 'visaCheck:', 'window.print()',
                  'Never asks for passport numbers', 'official government websites'):
        if token not in readiness_text:
            errors.append(f"Travel Readiness checklist is missing required behavior or safeguard: {token}")
if '"/travel-readiness.js?v=1"' not in index_text:
    errors.append("Travel Readiness checklist is not loaded by the homepage")

# PWA shell must be installable without caching private or live API data.
for path in ("manifest.webmanifest", "offline.html", "pwa-register.js", "sw.js",
             "icons/fsg-app-icon.svg", "icons/fsg-maskable-icon.svg"):
    if not (ROOT / path).exists():
        errors.append(f"PWA asset is missing: {path}")
pwa_js = (ROOT / "pwa-register.js").read_text(encoding="utf-8") if (ROOT / "pwa-register.js").exists() else ""
sw_js = (ROOT / "sw.js").read_text(encoding="utf-8") if (ROOT / "sw.js").exists() else ""
for token in ('navigator.serviceWorker.register("/sw.js"', 'beforeinstallprompt', 'fsg-pwa-dismissed'):
    if token not in pwa_js:
        errors.append(f"PWA install experience is missing: {token}")
for token in ('/api/', '/admin/', '/account/', 'request.mode === "navigate"', 'OFFLINE_URL'):
    if token not in sw_js:
        errors.append(f"PWA service worker privacy/offline guard is missing: {token}")
if 'href="/manifest.webmanifest"' not in index_text or '"/pwa-register.js?v=1"' not in index_text:
    errors.append("Homepage PWA manifest or registration script is not connected")

# Keep the previously identified EN/ES/VI destination empty-state fixes.
dd_file = ROOT / "destination-discovery.js"
fx_file = ROOT / "destination-currency.js"
if dd_file.exists() and 'if(result && !safeText(input&&input.value))result.textContent=t.empty;' not in dd_file.read_text(encoding="utf-8"):
    errors.append("Destination Discovery empty state is not refreshed in the selected language")
if fx_file.exists() and 'target.options[0].textContent=t.choose' not in fx_file.read_text(encoding="utf-8"):
    errors.append("Destination currency placeholder option is not translated")

# Global Search must be available from the single generated responsive traveler
# navigation, and every result must render a relevant thumbnail with an accessible alt label.
if ('const menuOrder=[' not in nav_js or '"search"' not in nav_js) if nav_js_file.exists() else True:
    errors.append("Generated traveler navigation is missing its Global Search menu item")
if 'search:"fgGlobalSearchButton"' not in nav_js if nav_js_file.exists() else True:
    errors.append("Generated Global Search action is not connected to its legacy feature button")
if index_text.count("FLYSMARTGLOBAL PRIMARY TRAVELER NAVIGATION") > 0:
    errors.append("Homepage still contains the duplicate hand-authored traveler navigation")
for token in ("function searchFallbackImage(", "fg-search-result__image", "image.alt = match.label",
              "image.loading = \"lazy\"", "aria-modal=\"true\""):
    if token not in index_text:
        errors.append(f"Global Search image/accessibility behavior is missing: {token}")
for token in ('id="hotelKind"', 'id="carKind"', 'id="rideKind"', 'id="airportKind"',
              'id="insuranceKind"', 'id="experienceKind"'):
    position = index_text.find(token)
    if position < 0 or '<img class="fsg-service-card-photo"' not in index_text[max(0, position-500):position]:
        errors.append(f"Travel service card is missing its photo: {token}")


# Core traveler modules should have distinct, accessible, language-aware visual headers.
for path in ("module-visuals.js", "module-visuals.css"):
    if not (ROOT / path).exists():
        errors.append(f"Traveler module visual asset is missing: {path}")
visual_js = (ROOT / "module-visuals.js").read_text(encoding="utf-8") if (ROOT / "module-visuals.js").exists() else ""
visual_css = (ROOT / "module-visuals.css").read_text(encoding="utf-8") if (ROOT / "module-visuals.css").exists() else ""
for token in ('#fsg-ai-panel', '.fg-search-box', '#fsg-buddy-content',
              '#fsg-rescue-content', '#fsg-country-content', '#fsg-partner-content',
              '#fsg-admin-content', '#fsg-trust-content', '.fsg-trips-box', '.fsg-account-box',
              '#fsg-foreigner-law-center', '#fsg-emergency-help', '#fsg-destination-v2',
              '#fsg-my-world', '#fsg-readiness-panel', '#fsg-destination-dashboard',
              'img.alt=item.alt[language()]', 'img.loading="lazy"', 'img.decoding="async"'):
    if token not in visual_js:
        errors.append(f"Traveler module imagery is missing required target or accessibility behavior: {token}")
if '.fsg-module-visual img' not in visual_css:
    errors.append("Traveler module visual styling is missing")
if 'href="/module-visuals.css?v=1"' not in index_text or 'src="/module-visuals.js?v=1"' not in index_text:
    errors.append("Traveler module visual assets are not connected to the homepage")


# My Trips account sync must be explicitly consented, authenticated and remain usable locally.
my_trips_file = ROOT / "my-trips.js"
my_trips_text = my_trips_file.read_text(encoding="utf-8") if my_trips_file.exists() else ""
for token in ('async function syncTrips()', 'window.confirm(t().syncConsent)',
              'fetch("/api/auth/me"', 'fetch("/api/trips"',
              'credentials: "same-origin"', 'remoteId', 'remoteByClientId', 'clientId: String(trip.id)', 'syncUnavailable',
              'deleting on this device does not delete the account copy',
              'async function deleteTrip(id)', 'method: "DELETE"',
              'fetch("/api/trips/" + encodeURIComponent(String(trip.remoteId))',
              'deleteSignIn', 'deleteFailed'):
    if token not in my_trips_text:
        errors.append(f"My Trips account sync/delete behavior is missing required consent or behavior: {token}")

# Travel Wallet provides a local-only budget organizer; no payment/crypto execution.
wallet_budget_file = ROOT / "wallet-budget.js"
wallet_budget_text = wallet_budget_file.read_text(encoding="utf-8") if wallet_budget_file.exists() else ""
if not wallet_budget_file.exists():
    errors.append("Travel Wallet budget planner module is missing")
for token in ('fsg_wallet_budget_v1', 'localStorage', 'en:{', 'es:{', 'vi:{',
              'Trip Budget Planner', 'Planificador del presupuesto del viaje',
              'Lập ngân sách chuyến đi', 'no bank, card, payment or exchange connection',
              'noConvert', 'cryptoTitle', 'cryptoStatus', 'id="fsg-crypto-address"',
              'disabled id="fsg-crypto-deposit"', 'disabled id="fsg-crypto-withdraw"',
              'disabled id="fsg-crypto-transfer"'):
    if token not in wallet_budget_text:
        errors.append(f"Travel Wallet budget planner is missing a localization or safety requirement: {token}")
if 'src="/wallet-budget.js?v=1"' not in index_text:
    errors.append("Travel Wallet budget planner is not loaded by the homepage")
nav_wallet_file = ROOT / "traveler-navigation.js"
nav_wallet_text = nav_wallet_file.read_text(encoding="utf-8") if nav_wallet_file.exists() else ""
if 'wallet:"fsg-account-button"' not in nav_wallet_text:
    errors.append("Travel Wallet navigation is not connected to the account panel")
account_wallet_file = ROOT / "account-wallet.js"
account_wallet_text = account_wallet_file.read_text(encoding="utf-8") if account_wallet_file.exists() else ""
if '[data-fsg-open="fsg-wallet-button"]' not in account_wallet_text:
    errors.append("Legacy Travel Wallet shortcut is not connected to the account panel")


trip_sync_migration = ROOT / "worker/migrations/0008_trip_client_sync.sql"
if not trip_sync_migration.exists():
    errors.append("Idempotent trip sync migration is missing")
else:
    migration_text = trip_sync_migration.read_text(encoding="utf-8")
    for token in ("ALTER TABLE trips ADD COLUMN client_id TEXT",
                  "idx_trips_user_client", "WHERE client_id IS NOT NULL"):
        if token not in migration_text:
            errors.append(f"Trip sync migration is missing: {token}")
# Exercise the new SQLite migration against the repository's initial schema.
try:
    connection = sqlite3.connect(":memory:")
    initial_schema = (ROOT / "worker/migrations/0001_initial.sql").read_text(encoding="utf-8")
    sync_schema = trip_sync_migration.read_text(encoding="utf-8")
    connection.executescript(initial_schema)
    connection.executescript(sync_schema)
    columns = {row[1] for row in connection.execute("PRAGMA table_info(trips)")}
    if "client_id" not in columns:
        errors.append("Trip sync migration did not create trips.client_id")
    connection.execute("INSERT INTO users(id,email,password_hash,password_salt) VALUES('u1','one@example.test','hash','salt')")
    connection.execute("INSERT INTO users(id,email,password_hash,password_salt) VALUES('u2','two@example.test','hash','salt')")
    connection.execute("INSERT INTO trips(id,user_id,client_id,destination) VALUES('t1','u1','same-client-id','Paris')")
    connection.execute("INSERT INTO trips(id,user_id,client_id,destination) VALUES('t2','u2','same-client-id','Tokyo')")
    try:
        connection.execute("INSERT INTO trips(id,user_id,client_id,destination) VALUES('t3','u1','same-client-id','Rome')")
        errors.append("Trip sync migration does not enforce per-account client ID uniqueness")
    except sqlite3.IntegrityError:
        pass
    connection.close()
except Exception as exc:
    errors.append(f"Trip sync migration SQLite test failed: {exc}")

worker_api_file = ROOT / "worker/src/index.js"
worker_api_text = worker_api_file.read_text(encoding="utf-8") if worker_api_file.exists() else ""
for token in ("SELECT id,client_id,origin,destination", "b.clientId",
              "WHERE user_id=? AND client_id=?", "client_id,origin,destination"):
    if token not in worker_api_text:
        errors.append(f"Worker trip sync API is missing idempotent client identity behavior: {token}")

# Legal-source monitoring must run on a schedule and expose freshness/error state transparently.
worker_config_file = ROOT / "worker/wrangler.toml"
worker_config_text = worker_config_file.read_text(encoding="utf-8") if worker_config_file.exists() else ""
for token in ('[triggers]', 'crons = ["0 */6 * * *"]'):
    if token not in worker_config_text:
        errors.append(f"Automatic legal-source monitoring schedule is missing: {token}")
for token in ('async scheduled(controller,env,ctx)', 'ctx.waitUntil(runLegalMonitor(env))',
              'needs_review', 'Human review is required'):
    if token not in worker_api_text and token not in (ROOT / "worker/src/legal-monitor.js").read_text(encoding="utf-8"):
        errors.append(f"Legal monitoring safety or scheduled execution is missing: {token}")
legal_ui_file = ROOT / "legal-monitor-ui.js"
legal_ui_text = legal_ui_file.read_text(encoding="utf-8") if legal_ui_file.exists() else ""
for token in ('frequency:"Check interval"', 'frequency:"Frecuencia de revisión"',
              'frequency:"Chu kỳ kiểm tra"', 'x.last_error', 'x.last_http_status'):
    if token not in legal_ui_text:
        errors.append(f"Legal source transparency UI is missing: {token}")

print(f"Checked {checked_js} JavaScript files and {checked_html} HTML pages.")
if errors:
    print("\n".join(f"ERROR: {item}" for item in errors))
    raise SystemExit(1)
print("All static site checks passed.")
