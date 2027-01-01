> **Step 5.0 scope (authoritative): Offline Search only.** This package is the existing FLYSMARTGLOBAL web/PWA offline POI search feature. It covers locally installed real POI packs, multilingual/category/alias search, optional local GPS sorting, pack download/update integrity and rollback. It does **not** include Fly Chain/blockchain (future phase), FlutterFlow, native mobile framework migration, offline maps/routing, AI translator/visual assistant, visa, flights, bookings, payments, private document vault or emergency-card features. Preserve unrelated existing modules. The current catalogue is empty and there is no approved production POI dataset; do not treat synthetic fixtures or pending source candidates as live data. Step 5.0 remains incomplete until a real dataset passes documented licence review, is published through the pack pipeline, and offline airplane-mode acceptance passes.

---

# FLYSMART TRAVEL SAFE — Offline Search Foundation

This module provides a real browser-local search runtime for installed Travel Packs. It is not a live places API and it does not invent results.

## Runtime
- `offline-search.js`: IndexedDB store, pack validation, atomic pack replacement, local multilingual alias matching, category filtering, distance calculation and coverage reporting.
- `offline-search-ui.js`: adds an Offline Places mode and destination-pack catalogue controls to the existing FLYSMARTGLOBAL global-search dialog.
- `pack-download.js`: resumable same-origin downloads, IndexedDB partial-chunk storage, pause/resume/cancel, SHA-256 verification and install handoff.
- Public place data is stored locally. Private passport/booking documents are deliberately outside this database.

## Travel Pack contract (schema v1)
A pack is an object with:
- `manifest`: `schema_version: 1`, stable `id`, `version`, `scope: global|destination`, `source_registry_version`, `license_registry_version`, `created_at`, `updated_at`, `language`, a 64-character `places_sha256` digest of `JSON.stringify(places)`, and non-empty `attributions`; optional `country_code` and `region`.
- `places`: records with stable string `id`, `name`, allowed `category`, numeric `latitude` / `longitude`, `source_id`, `source_url`, `license_id`, and a truthful `verification_status`. Optional `names`, `address`, `city`, `region`, `country`, `country_code`, `phone`, `opening_hours`.

Install using `FSGTravelSafeOffline.installPack(pack)`. The client verifies the SHA-256 digest before writing. Replacement is committed in one IndexedDB read-write transaction; a failed validation or aborted transaction leaves the previously installed package available. Do not ship generated/sample POIs as production data. Populate packs only from source/licence-reviewed imports.

## Current limitations
- The versioned catalogue at `packs/catalog.json` is currently empty; no global or destination dataset is bundled yet. Offline search becomes populated after a compliant Travel Pack is installed.
- Search currently scans the local IndexedDB place collection. For large global indexes, migrate the same contract to SQLite FTS5 in native clients and add a compact spatial index.
- Offline map tiles and turn-by-turn routing are not implemented. The PWA pack manager supports resumable HTTP Range downloads, pause/cancel and checksum validation, but cryptographic publisher signatures, production CDN storage and native Android/iOS download clients remain outstanding.
- Browser geolocation, phone calls and messaging are device capabilities; no live traffic or live partner availability is promised offline.


## Data pipeline
- `scripts/import_geonames.py` builds the Global Basic Index of populated places, names and aliases from downloaded GeoNames TSV dumps; it does not call web services.

- `scripts/import_osm_overpass.py` normalizes downloaded OSM Overpass JSON extracts into source-attributed place records; it performs no network scraping and labels records `source_reported`.

- `registries/source-registry.json` and `registries/license-registry.json` hold candidate source/licence records. Candidates are pending review and are not approved for distribution.
- `scripts/build_travel_pack.py` converts normalized JSON place records into the schema-v1 manifest consumed by this runtime.
- The builder requires explicit human approval for the source and exact licence, commercial use, storage, modification, redistribution, attribution and any share-alike compliance plan. It validates source hosts, coordinates, category, provenance, duplicate IDs and verification evidence.
- SHA-256 is generated using JSON serialization compatible with the browser's `JSON.stringify` verifier.
- Unit tests use synthetic fixtures only. No production POI data is included yet.

## Admin source and licence governance (D1)

- Migration `worker/migrations/0041_travel_safe_source_license_registry.sql` creates the D1 source, licence and immutable review-audit records.
- The Admin Console's Visa & Official Sources section includes the Travel Safe governance panel (`admin-travel-safe-registry.js`).
- Admins can inspect candidate records and request re-review/rejection. Only Super Admin can approve publication or suspend a source.
- Licence approval requires explicit affirmative evidence for commercial use, storage, modification, redistribution and implemented attribution. If share-alike is required, the compliance implementation must also be recorded before approval.
- A source cannot be approved unless its linked licence is approved. Every decision stores reviewer, timestamp, evidence URL and note in the audit table.
- OSM and GeoNames are seeded as pending candidates only. OSM remains blocked until attribution/share-alike implementation is complete; GeoNames remains blocked while redistribution rights and exact licence version are unknown.
- The D1 governance registry is currently an administrative control plane; it does not yet replace the local build registries or publish packs. Production ingestion, cryptographic signatures and pack distribution remain separate release gates.


## Ed25519 publisher signatures (release gate)

- The offline installer now requires a valid Ed25519 signature on every pack manifest; SHA-256 remains an integrity check, not publisher authentication.
- Generate and hold the Ed25519 private key outside the repository and CI logs. Build a release with `python scripts/build_travel_pack.py ... --signing-key /secure/path/private.pem --key-id flysmartglobal-pack-2027-01`.
- Configure the matching raw 32-byte Ed25519 public key in the application deployment as `window.FSG_TRAVEL_SAFE_TRUSTED_KEYS = { "flysmartglobal-pack-2027-01": "<base64-raw-public-key>" }` before `offline-search.js` loads. The private key must never be placed in browser code, Git, or a Pages variable.
- With no trusted public key configured, all packs fail closed and cannot install. Key rotation requires publishing the new public key before signing with its key ID; retain old public keys while supported installed packs need updates.
- CI uses an ephemeral keypair only for verification tests. No production key, secret, R2 bucket, or public catalogue is created by this change.
