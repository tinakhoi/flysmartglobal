# FLYSMART TRAVEL SAFE — Offline Search Foundation

This module provides a real browser-local search runtime for installed Travel Packs. It is not a live places API and it does not invent results.

## Runtime
- `offline-search.js`: IndexedDB store, pack validation, atomic pack replacement, local multilingual alias matching, category filtering, distance calculation and coverage reporting.
- `offline-search-ui.js`: adds an Offline Places mode to the existing FLYSMARTGLOBAL global-search dialog.
- Public place data is stored locally. Private passport/booking documents are deliberately outside this database.

## Travel Pack contract (schema v1)
A pack is an object with:
- `manifest`: `schema_version: 1`, stable `id`, `version`, `scope: global|destination`, `source_registry_version`, `license_registry_version`, `created_at`, `updated_at`, `language`, a 64-character `places_sha256` digest of `JSON.stringify(places)`, and non-empty `attributions`; optional `country_code` and `region`.
- `places`: records with stable string `id`, `name`, allowed `category`, numeric `latitude` / `longitude`, `source_id`, `source_url`, `license_id`, and a truthful `verification_status`. Optional `names`, `address`, `city`, `region`, `country`, `country_code`, `phone`, `opening_hours`.

Install using `FSGTravelSafeOffline.installPack(pack)`. The client verifies the SHA-256 digest before writing. Replacement is committed in one IndexedDB read-write transaction; a failed validation or aborted transaction leaves the previously installed package available. Do not ship generated/sample POIs as production data. Populate packs only from source/licence-reviewed imports.

## Current limitations
- No global or destination dataset is bundled yet. Offline search becomes populated after a compliant Travel Pack is installed.
- Search currently scans the local IndexedDB place collection. For large global indexes, migrate the same contract to SQLite FTS5 in native clients and add a compact spatial index.
- Offline map tiles, turn-by-turn routing, background/resumable network downloads and cryptographic publisher signatures are not implemented by this first browser foundation.
- Browser geolocation, phone calls and messaging are device capabilities; no live traffic or live partner availability is promised offline.
