> **SCOPE CORRECTION — authoritative as of 2027-01-01:** Step 5.0 is **FLYSMART TRAVEL SAFE — Integrated Offline Maps + Location Search**, built inside the existing FLYSMARTGLOBAL responsive web/PWA. This replaces the earlier Offline Search-only restriction. Travelers use one Search surface to choose an area and find places; the platform centrally collects, validates, compresses, publishes and stores free regional data packs. No paid dataset/API or commercial map provider may be added without explaining exact cost, limits and reason and obtaining explicit user approval.
>
> **In scope:** online map/search; downloadable offline vector maps using MapLibre + PMTiles; regional POI packs and offline search/overlays; all traveler-first POI categories; multilingual aliases; on-device GPS and nearest-place search when location is available; archive catalogue/download/storage/update/delete with signed manifests and SHA-256; offline routing as a required deliverable gated on a real browser-compatible engine and route graph; provenance, attribution, freshness and licence state; integration with existing global Search.
>
> **Out of scope:** Fly Chain/blockchain (future phase), FlutterFlow, separate native Android/iOS app or framework migration, AI Visual Assistant/Translator, visa/immigration, flights, bookings, payments, private document vault, emergency card and unrelated modules. Preserve existing functionality.
>
> **Map data rules:** never prefetch or distribute tiles from `tile.openstreetmap.org`; its published tile policy prohibits offline area downloads. Use self-hosted PMTiles generated from reviewed open datasets or a provider explicitly allowing offline redistribution. OpenStreetMap geodata is available under ODbL with attribution and share-alike obligations; tile servers are a separate service and are not a free bulk-download source. Keep attribution visible and retain source/licence evidence.
>
> **Required offline Location/POI categories:** localities; restaurants, cafes, bakeries and dietary options; food markets, general/farmers/street/night markets; hotels, hostels, resorts, guest houses, motels, serviced apartments and vacation rentals; hospitals, medical centres, clinics, urgent care, pharmacies (including 24-hour/emergency pharmacies) and dentists; police/police stations, fire stations, ambulance stations, rescue stations, emergency shelters and emergency services; government and immigration offices, border crossings, embassies and consulates; airports/terminals/shuttles, taxi stands/services/companies and ride-hailing pickup points, bus stops/stations, tram/metro/subway/train/railway stations, transit hubs, ferry terminals/services, ports/marinas/cruise terminals, public transport, car/bicycle rental, fuel and EV charging; supermarkets, groceries, convenience stores, malls, department stores, shopping streets, outlets, souvenir and mobile/SIM shops, laundry; ATMs, banks and currency exchange; tourist attractions, landmarks, viewpoints, scenic/historic/religious sites, temples/churches/mosques, cinemas, theatres, stadiums, sports centres, swimming pools, parks/national parks, playgrounds, botanical gardens, zoos, aquariums, amusement parks, beaches/beach resorts, campgrounds, hiking trails, waterfalls, lakes, mountains, islands, diving/surf sites, ski/golf facilities, concert/event venues and nightlife; visitor centres/information, travel agencies/ticket offices, luggage storage, lockers, public toilets/showers, drinking water, rest/picnic areas, parking, Wi-Fi, libraries and post offices. A category in code does not imply real-world coverage.
>
> **Current status:** offline POI search/pack foundation exists. The new PMTiles archive store and MapLibre UI foundation have been added, but the central map catalogue and POI catalogue remain empty. No real map/POI dataset has passed licence review; the A* routing engine and graph-pack contract are integrated, but the real routing graph catalogue is empty; vendor assets are cached after first online use; real-device airplane-mode acceptance remains outstanding. Step 5.0 is NOT complete.
>
> **Acceptance/release gate:** publish at least one real signed regional PMTiles map and licensed POI pack; verify manifest signature, byte count and checksum; open the map and search POIs in airplane mode with no map/API network calls; validate GPS; integrate and test real offline walking/driving/cycling routing where data supports it; test interrupted/corrupt updates and rollback, quota handling and delete; record mobile airplane-mode tests. Do not merge/deploy production until these gates pass and the user explicitly approves.

---

# Step 5.0 — FLYSMART TRAVEL SAFE: Repository Audit & Architecture Blueprint

**Product:** FLYSMART TRAVEL SAFE — YOUR WORLD. YOUR GUIDE. EVEN OFFLINE.  
**Status:** Repository audit plus initial offline search runtime and licence-gated Travel Pack builder implemented on a draft branch; real datasets, distribution, native clients and device acceptance remain release gates.  
**Audit base:** `main` at `c1c1749e6343fa49f5c2d0550347ebdf22bbb4d1`  
**Scope:** Integrate a genuine offline-first travel safety module into FLYSMARTGLOBAL. This is not a separate demo app and is not the FLY Chain blockchain repository.

## 0.1 Implementation progress (draft branch)

The first implementation slice now exists in `travel-safe/offline-search.js` and `travel-safe/offline-search-ui.js`: IndexedDB-backed local POI search, category/alias matching, optional device-local distance sorting, global/destination package scopes, SHA-256 verification and atomic replacement. The homepage loads the module and the service worker caches the application shell for offline relaunch after an initial successful online visit.

The data-control-plane starter now exists:
- `travel-safe/registries/source-registry.json` and `license-registry.json` list candidate sources and licences as pending review, not approved.
- `scripts/build_travel_pack.py` builds schema-v1 packs only after explicit source and licence approval, rights for commercial use/storage/modification/redistribution, attribution and share-alike compliance evidence.
- `tests/test_travel_pack_builder.py` tests the synthetic builder fixtures and rejection gates.
- CI runs the builder tests and browser offline-search smoke tests.

No real POI dataset is included or published. No real-world emergency data, opening hours or phone numbers are claimed. Pack distribution/download management, native Android/iOS integration, offline maps/routing and physical-device airplane-mode acceptance remain incomplete.

## 1. Executive audit

The application repository is `tinakhoi/flysmartglobal`. It is a web-first static application deployed through Cloudflare Pages, with a Cloudflare Worker API and D1 database. The repository also contains a separate native Android Kotlin application focused on AI translation.

The repository root contains HTML/CSS/JavaScript application assets and feature modules. Relevant existing files include:

- `safe-trip.js`
- `emergency-help.js`
- `emergency-resources.js`
- `my-trips.js`
- `fsg-i18n.js`, `fsg-language-switcher.js`
- `sw.js`, `offline.html`, `manifest.webmanifest`, `pwa-register.js`
- `worker/src/index.js`
- `worker/migrations/`
- `android/` (native Kotlin translator)

The repository has an `android/` project but no `ios/` project and no Flutter `pubspec.yaml` at the audited root. Do not assume the existing Android translator is a complete mobile app or that a native iOS app already exists.

### Current capability boundary

| Capability | Audit finding | Consequence |
|---|---|---|
| Web application | HTML/CSS/JS, static multi-page site | Preserve existing site and integrate through module boundaries |
| Backend | Cloudflare Worker | Reuse for source registry, pack catalogue, update manifests and ingestion control plane |
| Database | Cloudflare D1 migrations | Reuse for metadata and server-side operational records, not as the only offline store |
| PWA | Web manifest, service worker, offline fallback | Useful shell foundation, not a travel-data offline engine |
| Service worker | Caches offline page/icon and same-origin static assets; excludes API/admin/account paths | Does not yet cache place records, emergency datasets, map regions or travel packs |
| Offline data store | No dedicated offline place/travel-pack database verified in the audited structure | Must be designed and implemented |
| Offline maps/routing | No MapLibre offline region, vector tile package or offline routing engine verified | Must be designed and licensed before promising offline navigation |
| Emergency directory | Existing emergency and consular browser modules exist | Audit data provenance and online dependencies; do not treat current listings as verified offline emergency data |
| Android | Kotlin native translator with on-device ML Kit capabilities | Reuse translation/phrasebook learnings and evaluate integration; not a Travel Safe application |
| iOS | No iOS project found | iOS implementation and device acceptance are new deliverables |
| Multilingual | Existing EN/ES/VI site runtime; Android translator supports on-device ML Kit language models | Extend architecture to locale packs and localized place-name indexing |

**Critical finding:** Existing PWA offline behavior is shell resilience only. The current offline page explicitly says travel tools and live partner services need Internet. It is not evidence of offline search, offline maps, offline emergency directories or downloaded trip packs.

## 2. Architecture objectives and non-negotiable rules

1. Offline-first for data explicitly downloaded or saved to the device.
2. Emergency Help opens from local data without waiting for API calls or authentication.
3. No fabricated emergency telephone numbers, facilities, addresses, opening hours, routes or availability.
4. Every distributed dataset records source, licence, attribution, version, collection time, update time, verification state and expiry policy.
5. Free-first is subject to legal reuse, commercial use, storage, modification and redistribution rights. Free-to-access does not automatically mean free-to-redistribute.
6. Public place data and private traveler documents use separate stores and security boundaries.
7. Passport, visa, residence cards, tickets and bookings are encrypted locally; no default upload to backend.
8. The app must explicitly disclose when calling, messaging, location sharing or contacting authorities requires cellular service or Internet.
9. No blockchain/FLY Chain dependency for search, maps, phrasebook or emergency functionality.
10. Do not remove or regress existing FlySmartGlobal services, language behavior, authentication, trips or affiliate tracking.

## 3. Target system architecture

Use a modular client plus a data-distribution control plane.

```mermaid
flowchart TB
  subgraph Clients["FLYSMARTGLOBAL clients"]
    WEB["Existing web / PWA"]
    AND["Android native client"]
    IOS["iOS native client"]
  end
  subgraph Device["On-device Travel Safe runtime"]
    CORE["Travel Safe domain modules"]
    DB["Local public-data DB: SQLite"]
    SEC["Encrypted private vault + OS keystore"]
    MAP["Offline map package + local renderer"]
    ROUTE["Offline routing graph (only downloaded regions)"]
    SEARCH["Local multilingual search index"]
    CORE --> DB
    CORE --> SEC
    CORE --> MAP
    CORE --> ROUTE
    CORE --> SEARCH
  end
  subgraph Cloud["Cloudflare data control plane"]
    API["Versioned Travel Safe API"]
    REG["Source + licence registry"]
    ING["Collector / normalizer / validator"]
    REVIEW["Human verification workflow"]
    PACK["Travel Pack builder + manifest"]
    CDN["Versioned pack distribution"]
    D1["D1 metadata / audit records"]
    ING --> REG
    ING --> REVIEW
    REVIEW --> PACK
    PACK --> CDN
    REG --> D1
    PACK --> D1
    API --> D1
    API --> CDN
  end
  WEB --> CORE
  AND --> CORE
  IOS --> CORE
  Clients --> API
  CDN --> DB
```

The diagram is a logical target, not a claim that these components are already implemented. Web/PWA and native apps may use different storage adapters, but they must follow the same versioned data contracts and acceptance rules.

### Client responsibilities

- **Travel Safe domain layer:** universal search, category filters, saved places, trip context, emergency workflows and language/phrasebook selection.
- **Local public-data database:** normalized places, aliases, category tags, source provenance, freshness state and package metadata.
- **Private vault:** user documents and personal emergency details, encrypted with keys protected by Android Keystore / iOS Keychain. Keep private records out of public place tables, analytics and logs.
- **Map runtime:** offline map rendering from a licensed package. GPS positioning may work without Internet when the device has satellite reception and location permission.
- **Offline routing:** only enabled when a compatible routing graph for the requested region and mode is installed. Never imply live traffic while offline.
- **Search:** local full-text/geo search with locale-aware aliases and explicit coverage boundaries.

### Server responsibilities

- Source and licence inventory, ingestion orchestration, quality checks and duplicate resolution.
- Official-source evidence and human approval for safety-critical facts.
- Travel Pack generation, immutable manifests, versioning, checksums and CDN distribution.
- Update metadata and telemetry that excludes private documents and unnecessary precise location.
- D1 stores operational metadata and server records; it is not the device's offline database.

## 4. Mobile framework decision gate

The repository does not currently establish a shared Flutter or React Native application. The existing Android project is Kotlin and the website is vanilla JavaScript. Do not select a mobile framework from preference alone.

Evaluate these candidates in a small technical spike before building screens:

| Candidate | Advantages | Risks / validation required |
|---|---|---|
| React Native + Expo (with native modules / development build) | Aligns with existing JavaScript skills and API contracts; one iOS/Android product | Native offline maps, background downloads, secure storage, SQLite and ML Kit may require native modules; Expo Go alone is insufficient |
| Flutter | Strong cross-platform UI and consistent rendering | No existing Dart project; new codebase and plugin validation required; existing JS modules are not directly reusable |
| Kotlin Multiplatform / native clients | Reuse Android Kotlin knowledge and share domain/data logic | iOS UI and integration still require work; more native platform expertise and separate UX implementation |

**Provisional recommendation:** run a time-boxed architecture spike comparing React Native + Expo development builds with Flutter for the actual offline requirements. Prefer the option that passes Android and iOS proof tests for SQLite transactions, encrypted document storage, background/resumable pack download, MapLibre offline rendering, GPS and offline phrasebook. Existing Android ML Kit code can be retained behind a native capability adapter if it is stable and legally/technically suitable. Do not port the translator wholesale or build full UI before this decision.

Decision deliverable: ADR with measured APK/IPA footprint, package size, offline startup/search performance, map support, plugin maturity, maintenance status, accessibility, licensing and iOS parity.

## 5. Domain modules

1. Travel Safe Home and connectivity state.
2. Universal Search and local multilingual place index.
3. Restaurants & Food.
4. Hotels & Accommodation.
5. Healthcare: hospitals, emergency rooms, clinics, pharmacies, dentists.
6. Police & Government.
7. Embassy & Consulate.
8. Transportation: airports, public transport, taxi, rental, fuel and EV charging.
9. Shopping & Essential Services — **explicitly includes supermarkets, grocery stores, food markets, convenience stores, shopping malls, department stores, pharmacies, laundry, ATMs and banks**. Shopping and supermarket are first-class search categories, not a later add-on.
10. Tourism and personal services.
11. Emergency Help and offline emergency card.
12. Offline Language Assistant and reviewed phrasebook.
13. My Offline Trip and Saved Places.
14. My Travel Documents encrypted vault.
15. Travel Pack Download & Update Manager.

Universal Search must query only records present in the local package when offline. A zero-result response must state that the requested category/area is not included in downloaded data; it must not synthesize a result.

## 6. Initial data model

Separate canonical places, source assertions and localized names. Do not flatten multiple sources into a single untraceable place record.

### `places`

- `place_id` (stable canonical ID)
- `country_code`, `region_id`, `city_id`
- `category`, `subcategory`
- `latitude`, `longitude`
- `address_components`, `postal_code`
- `phone`, `website`, `email` (nullable and source-backed)
- `opening_hours` (nullable, with timezone and source)
- `accessibility_json`
- `created_at`, `updated_at`

### `place_names`

- `place_id`, `language_tag`, `name`, `normalized_name`, `name_type` (official/local/alternate/transliteration)
- composite index on locale + normalized name

### `place_sources`

- `place_id`, `source_id`, `source_record_id`, `source_url`
- `licence_id`, `attribution_text`, `source_updated_at`, `collected_at`
- `verification_status`, `verification_method`, `verified_by`, `verified_at`
- `confidence_score`, `conflict_group_id`

### `emergency_facts`

- `fact_id`, `country_code`, `service_type`, `phone_number` or `instruction_key`
- `source_id`, `source_url`, `verification_status`, `verified_at`, `expires_at`
- `language_tag`, `reviewer_id`, `change_reason`

Emergency facts are publishable only after an approved evidence/review path. Missing facts remain missing and display an explicit unknown state.

### `source_registry` and `licence_registry`

Capture publisher, dataset, access method, licence name/version/URL, commercial-use rights, modification rights, redistribution rights, attribution, share-alike obligations, geographic scope, restrictions, review date and approval status. Block package publication when legal review is unresolved.

### `travel_packs` and `pack_files`

Capture pack ID, destination/region, locale coverage, category coverage, version, schema version, creation time, source snapshot, total size, file paths, SHA-256 checksums, licence manifest, minimum app version, expiry/review date and publication state.

### `private_trip_records`

Stored only in the encrypted local vault by default. Include owner, trip ID, record type, encrypted payload, creation/update time and user-controlled deletion. Cloud sync is a separate opt-in feature and must not be enabled by default.

## 7. Travel Pack and update protocol

1. Client selects destination, geographic boundary, language and categories.
2. API returns a signed/validated manifest with exact size, file list, checksums, schema version, licences and freshness.
3. Client checks storage capacity and user confirmation.
4. Download to a temporary version directory; support pause/resume/cancel and retry.
5. Verify every file checksum and manifest before activation.
6. Build/validate local indexes in a staging database.
7. Atomically switch the active pack pointer only after full validation.
8. Keep the previous known-good pack until the new pack is confirmed usable.
9. If download, validation, migration or activation fails, retain the previous pack and report the precise failure.
10. Deletion removes only the selected pack and associated indexes, not private documents or other packs.

Never update the live database in place with a partially downloaded pack. Define rollback and crash-recovery tests before release.

## 8. Offline maps and routing policy

- Evaluate MapLibre Native with a legally distributable tile source and a dedicated offline tile/package pipeline.
- OSM data may be used only with ODbL compliance, attribution and applicable database/share-alike obligations.
- Do not bulk-download public OSM raster tiles or use public tile servers contrary to their usage policy.
- Evaluate vector tiles, regional extracts and storage size before committing to package sizes.
- Evaluate Valhalla or another routing engine using actual mobile build support, routing graph generation, licensing and memory footprint.
- GPS is a device sensor capability; map tiles and routing graph are separate downloadable datasets.
- Walking and driving route support must be tested separately. No live traffic or current road closure claims offline.

## 9. Emergency safety and privacy boundaries

- Emergency home screen reads from local storage first and never blocks on an API call.
- Show country, source, verified timestamp, freshness and limitations beside every emergency number or critical contact.
- Distinguish official verified, trusted source-reported, unverified, outdated and conflicting records.
- Display a clear warning when no verified number is packaged.
- Offline instructions and phrasebook content must be reviewed and versioned; AI online is not a prerequisite.
- Call actions are handed to the operating system and may fail without cellular service, supported SIM/eSIM, permissions or coverage.
- GPS display may work offline with satellite reception; sharing coordinates to another person still requires a communication channel.
- Documents use encrypted storage, OS-protected keys, biometric/device credential gate where supported, no default cloud upload, no logging of document contents and explicit deletion.
- Emergency access to already downloaded public information must not require a fresh server login. Private document access follows the local device security policy.

## 10. Data source and licence review

Initial candidates only; inclusion in a package requires a recorded legal review:

| Source | Potential use | Gate |
|---|---|---|
| OpenStreetMap | Roads, POIs, amenities and place coordinates | ODbL, attribution, derived database and redistribution obligations; separate tile-hosting policy |
| GeoNames | Place names, alternate names, coordinates | Verify selected dataset licence and attribution for commercial redistribution |
| Wikidata | Entity identifiers, links and structured attributes | CC0 basis and property-level provenance checks |
| Wikivoyage | Travel guide content | CC BY-SA obligations and attribution/share-alike handling |
| GTFS / Mobility Database | Public transport schedules and stops | Each feed has its own licence and update cadence; do not infer rights from catalogue membership |
| GBFS | Shared mobility availability/station data | Provider-specific feed terms and freshness; live availability is not an offline guarantee |
| Government / embassy sites | Emergency numbers, consular addresses and official instructions | Site terms, copyright/reuse policy, source snapshots and human verification |
| Official tourism / transport authorities | Visitor information and transport facts | Source-specific permission and update cadence |
| Open-Meteo | Weather context | Check current API terms, attribution and redistribution before caching in packs |

A Source Registry record is mandatory before ingestion. Data with unresolved commercial or redistribution rights is excluded from downloadable packs.

## 11. Phase plan and gates

### Phase 0 — Audit and architecture (this Step 5.0 foundation)
- Confirm repository, deployment, runtime, current native projects and current offline boundaries.
- Map reusable modules and dependencies.
- Complete architecture decision record and threat/privacy model.
- Approve data schema, source/licence policy, pack protocol and mobile framework spike.
- No large-scale UI implementation in this phase.

**Exit:** architecture review accepted; framework decision evidence attached; no critical unknown that would invalidate offline storage, maps or iOS parity.

### Phase 1 — Offline foundation
- Implement shared domain contracts and local SQLite storage adapter.
- Define schema migrations, search indexes, pack manifest and atomic activation.
- Implement offline state detection and local-only search against an explicitly seeded test pack.
- Implement Shopping & Supermarket category taxonomy and multilingual alias model.
- Saved Places and minimal Travel Safe entry point integrated into the existing application.

**Exit:** airplane-mode local search returns only installed records; shopping/supermarket queries pass; no network requests are required for local reads; failed update preserves old pack.

### Phase 2 — Data infrastructure
- Source/licence registry, collectors/importers, normalizer, duplicate detection, validation, review workflow and pack builder.
- No unreviewed emergency facts can be published.

### Phase 3 — Maps and navigation
- Licensed downloadable map package, local renderer, GPS and supported offline routing regions.
- Explicit coverage and storage disclosures.

### Phase 4 — Emergency assistant
- Verified emergency facts, hospitals/pharmacies/police/consular directory, offline card, lost-passport guidance and reviewed phrasebook.

### Phase 5 — Multilingual expansion
- Target locales: English, Vietnamese, Spanish, French, German, Simplified Chinese, Traditional Chinese, Japanese, Korean, Thai, Indonesian, Portuguese, Arabic, Hindi, Italian and Russian.
- Localized place names, search normalization, RTL, offline language packs and verified phrasebook translations.

### Phase 6 — Smart assistant and release integration
- On-device intelligence only where supported and tested; online AI remains optional.
- Android/iOS integration, accessibility, performance, security, store release readiness and support procedures.

## 12. Mandatory acceptance matrix

| Test | Required evidence |
|---|---|
| Install and launch | Physical Android and iPhone build evidence |
| Download pack | Manifest, size, pause/resume, checksum and activation logs |
| Airplane mode | App opens and local search succeeds without API access |
| Local categories | Hospital, pharmacy, restaurant, hotel, supermarket, grocery and convenience store results from installed data |
| Missing data | Explicit no-coverage state; no fabricated result |
| Maps | Previously downloaded region renders with no Internet |
| GPS | Device location obtained with permission and satellite reception; limitations recorded |
| Routing | Only downloaded region/mode returns a route; unsupported area explains limitation |
| Emergency | Local emergency facts and instructions load without network; source and verification timestamp visible |
| Contacts/calling | OS handoff and no-network limitation accurately disclosed |
| Private documents | Encryption, device-key protection, no default upload, delete and log-redaction tests |
| Pack failure | Corrupt checksum / interrupted download does not replace active pack |
| Stale data | Expired and conflicting records visibly disclosed |
| Localization | Supported locales, aliases, RTL and offline phrasebook tests |
| Resilience | API timeout does not block offline functions |
| Security | Threat review, storage inspection, network inspection and dependency/license review |

No real-device test can be claimed until a physical Android device and iPhone have actually been tested. CI emulators and browser tests are useful but do not replace that evidence.

## 13. Immediate next actions

1. Review this architecture blueprint against the current Step 5.7A / 5.3 integration work so the new module does not duplicate or conflict with existing platform contracts.
2. Inspect the complete Android translator module and its test coverage; keep its scope distinct from Travel Safe.
3. Complete framework proof-of-concept and select the shared mobile runtime.
4. Review source and licence terms before building the first downloadable dataset.
5. Only then implement Phase 1, beginning with schema and offline storage—not a full screen collection.

**Scope note:** Step 5.0 is inserted before Step 5.7 in the master roadmap. It is a cross-cutting mobile/offline foundation and must not be used to bypass the existing 5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B delivery order. Parallel architecture preparation is allowed; shared production contracts and release dependencies must be reconciled before integration.


## Integrated-branch reconciliation — 2027-01-02

The standalone Step 5.0 implementation has now been ported into the unified `build/global-integrated-platform` candidate. The integrated slice includes the source/licence registry Admin panel and Worker API, migrations 0047 (OSM/GeoNames registry candidates) and 0048 (Natural Earth candidate), dataset import/build scripts, offline POI search, MapLibre/PMTiles map UI, routing graph loader, signed pack download/verification, catalogues and PWA Service Worker integration. Source and licence records remain pending human review; no dataset is auto-approved.

Exact-head candidate `dc3c0d2b3960945457223df23d9d2941961ae871` passed Travel Safe Python pipeline tests, offline contract tests, browser offline-search smoke, full Worker regression and isolated D1 migration smoke, responsive/browser smokes, and Pages Preview deployment/route checks. The exact Preview was `https://7e99e540.flysmartglobal.pages.dev`. The same Preview returned HTTP 503 `D1_DAILY_ROW_READ_LIMIT` for live legal coverage; visa eligibility therefore remains unverified and the assistant fails closed. A2 Preview authentication was explicitly skipped for the same staging quota exhaustion.

**Acceptance remains PARTIAL / NOT ACCEPTED.** The public map, POI and routing catalogues are intentionally empty. No real regional PMTiles/POI pack has passed source/licence/provenance review, no owner-controlled Ed25519 trust anchor is configured, no real signed pack has been installed, and no real-device airplane-mode map/search/routing test has passed. The passing CI slice proves code contracts and integration behavior only; it does not prove real data coverage or offline device acceptance. No Production deployment or paid dataset/provider activation occurred.
