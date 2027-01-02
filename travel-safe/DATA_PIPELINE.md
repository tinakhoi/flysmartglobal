# Travel Pack data pipeline (Step 5.0)

## Purpose

The pack builder turns **already normalized** place records into the schema-v1 JSON package consumed by \`FSGTravelSafeOffline.installPack()\`. It is not a web scraper and does not infer that a free download may be redistributed.

## Pipeline

1. Register each source and exact dataset.
2. Review the source's terms and the exact licence for commercial use, storage, modification, redistribution, attribution and share-alike duties.
3. Mark both source and licence \`review_status: approved\`, with a named reviewer and review timestamp.
4. Import source records into a normalized JSON array; retain stable IDs and original source URLs.
5. Run deduplication, coordinate/category checks and provenance review upstream.
6. Build a Global or Destination pack using \`scripts/build_travel_pack.py\`.
7. Verify the output manifest and checksum, then submit the pack for release review.
8. Publish only reviewed packs through versioned distribution. Device download/resume/signature support is a separate next milestone.

## Candidate source registry

\`registries/source-registry.json\` lists OpenStreetMap, GeoNames and Natural Earth as **pending-review candidates only**. \`registries/license-registry.json\` records candidate ODbL 1.0, CC BY 4.0 and Natural Earth public-domain terms (including commercial use, storage, modification and redistribution where permitted), but all three licence records remain `review_status: pending_review` with no reviewer identity or approval timestamp. Rights-summary booleans are not approval. This is deliberate: a source's general licence does not automatically settle every extracted dataset, attribution, share-alike or redistribution question.

No source or licence is approved by this starter registry. Therefore the builder correctly refuses to ship records referencing these candidates until a human reviewer updates the exact rights and approval evidence.

## Input contract

Input is a UTF-8 JSON array. Each place needs:
- \`id\`, \`name\`, \`category\`
- numeric \`latitude\`, \`longitude\`
- \`source_id\`, absolute \`source_url\`, \`license_id\`
- \`verification_status\`: \`verified\`, \`source_reported\`, \`unverified\`, \`outdated\`, or \`conflicting\`

A \`verified\` place additionally requires \`verified_at\`, \`verified_by\` and \`verification_method\`. Optional fields such as names, address, phone and opening hours are preserved only when present. No missing details are generated.

## Example command

\`\`\`bash
python scripts/build_travel_pack.py \\
  --input data/normalized/mx-city.json \\
  --output dist/travel-packs/mx-city-v1.json \\
  --pack-id mx-city --version 1.0.0 --scope destination \\
  --country-code MX --region "Mexico City" --language en
\`\`\`

The command exits non-zero if source/licence review is missing, a right is not explicitly permitted, a URL host is not allow-listed, a record is invalid, or IDs are duplicated.

## Test

\`\`\`bash
python tests/test_travel_pack_builder.py
python tests/test_geonames_import.py
python tests/test_osm_overpass_import.py
python tests/test_offline_route_graph_builder.py
\`\`\`

Tests use synthetic fixtures only. They do not create or publish real POI data.


## Device-side distribution manager

The PWA loads `travel-safe/pack-download.js` and reads the same-origin versioned catalogue at `travel-safe/packs/catalog.json`. The catalogue is intentionally empty until approved datasets have passed the source/licence gate. Each entry must include a stable ID/version, a same-origin URL under `/travel-safe/packs/`, exact byte size and SHA-256 file digest.

The manager stores download chunks and metadata in a separate IndexedDB database, requests HTTP byte ranges when resuming, retains partial data after an interrupted transfer, supports pause/resume/cancel, verifies the complete file digest and package identity, then hands the package to the offline search engine for its independent places checksum and atomic install. Downloads are size-limited to 512 MB. Only the same-origin distribution path is accepted by this initial PWA implementation.

Publisher signatures are verified by the offline search installer, and the pack builder can sign manifests; however, the production trusted-public-key registry is not configured. CDN/object-storage deployment, signed catalogue distribution, native Android/iOS download clients and full device storage UX remain release gates. A successful CI fixture using an ephemeral key does not establish production key custody or trust. A checksum detects corruption; it does not by itself authenticate the publisher.


## Official licensing evidence reviewed

- OpenStreetMap Foundation says OSM data is under ODbL 1.0, commercial use is allowed, attribution is required, and derived databases have share-alike obligations. This does **not** grant a licence to bulk-copy the public OSM standard map tiles; offline maps require a separately compliant self-hosted tile pipeline or a provider that explicitly permits offline distribution. See [OSMF licence FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ), [OSM copyright/licence](https://www.openstreetmap.org/copyright), and [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).
- GeoNames says its downloadable database is free under a Creative Commons Attribution licence; its terms page says commercial usage is allowed and the data is supplied as-is. The exact licence version and dataset-specific attribution still need review. See [GeoNames About](https://www.geonames.org/about.html) and [GeoNames export terms](https://www.geonames.org/export/).

These findings are recorded as evidence, not as automatic approval. The registries intentionally remain `pending_review`; the builder therefore continues to reject production-pack generation until a named reviewer records the precise approval and obligations.

## GeoNames licence clarification (2027-01-01)

The GeoNames public site now identifies its downloadable gazetteer as **Creative Commons Attribution 4.0 International (CC BY 4.0)** and its export terms state that commercial usage is allowed and the daily database extract is available for download. The registry now records the exact version and the CC BY 4.0 permissions for commercial use, storage, modification and redistribution. Attribution to GeoNames, licence notice, indication of changes and the no-additional-restrictions condition must be preserved.

Official evidence:
- [GeoNames home / download information](https://www.geonames.org/)
- [GeoNames About](https://www.geonames.org/about.html)
- [GeoNames export and terms](https://www.geonames.org/export/)
- [CC BY 4.0 legal code](https://creativecommons.org/licenses/by/4.0/)

**Important release gate:** the GeoNames source and licence registry entries intentionally remain pending_review. GeoNames aggregates third-party source material; this platform must retain record-level provenance and screen the exact extract and upstream contributions before a human reviewer approves redistribution. The registry clarification is not a publication approval. Regression tests assert both the exact rights metadata and the builder's refusal to ship while human review is pending.

### Natural Earth 10m populated-places acquisition and import

Natural Earth is registered as a public-domain candidate, but the exact layer and upstream thematic provenance remain subject to human review. The acquisition script is pinned to the official 10m Populated Places ZIP (version 5.1.2), enforces a 16 MiB download ceiling and official-host redirects, validates the archive members/CRC, refuses overwrite and records the exact archive SHA-256, retrieval timestamp, layer and version in a sidecar.

```bash
python scripts/fetch_naturalearth_extract.py --output data/source/ne_10m_populated_places.zip
python scripts/import_naturalearth.py --input data/source/ne_10m_populated_places.zip --output data/normalized/naturalearth-populated-places.json --max-records 100000
```

The importer requires the matching provenance sidecar, checks the archive SHA-256, parses the Point SHP and DBF records without third-party packages, rejects malformed geometry/record-count mismatches and emits stable Natural Earth IDs, names and ISO-2 codes where present. It intentionally omits POP_MAX because the layer documents those estimates as LandScan-derived; review LandScan's exact upstream licence and attribution separately before importing those values. Every output is categorized as `locality` and `source_reported`; this is a generalized city/town layer, not a full POI directory, current business listing or routable road network. The Travel Pack builder still refuses publication until the source and licence registry are explicitly approved by a named human reviewer.

Official layer description: [Natural Earth 10m Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/). The dataset page describes city/town points, not exhaustive settlement or POI coverage.


### GeoNames country-extract import

Download only the required country ZIP from the official GeoNames export page, record its SHA-256 and retrieval date in the import log, then normalize populated-place records:

\`\`\`bash
python scripts/import_geonames.py \\
  --input data/source/MX.zip \\
  --output data/normalized/mx-geonames.json \\
  --country-code MX \\
  --max-records 100000
\`\`\`

The importer does not fetch remote content or publish anything. It emits locality records as source-reported, retains GeoNames IDs, alternate names, feature codes and record URLs, and uses the exact CC BY 4.0 registry ID. The subsequent pack builder still rejects these records until both source and licence are human-approved. The input archive is not committed to the repository by this workflow.

### OpenStreetMap Overpass POI import

For a bounded area, obtain an Overpass JSON extract through a compliant source and retain the query, retrieval timestamp, source URL and original file checksum. The normalizer is offline-only and applies conservative category mapping:

```bash
python scripts/import_osm_overpass.py \\
  --input data/source/mexico-city-overpass.json \\
  --output data/normalized/mexico-city-osm.json \\
  --max-elements 2000000 \\
  --max-records 1000000 \\
  --country-code MX
```

The importer caps input at 256 MiB, elements at 2 million and normalized POIs at 1 million by default; it validates coordinates, deduplicates stable OSM element IDs, preserves names/addresses/phone/opening-hours/source timestamps where present, and atomically replaces output only after successful conversion. Pass `--country-code` for a country-bounded extract when OSM objects lack country tags; explicit source country tags that conflict with the requested country cause the import to fail rather than silently mislabel records. It does not query public tile servers, make network calls or publish records. Every output remains `source_reported` and is blocked by the pack builder until ODbL attribution and share-alike review is approved. OSM-derived map tiles require a separate, licensed tile-generation and distribution pipeline; this POI importer does not create PMTiles or route graphs.

### Repeatable GeoNames source acquisition and provenance

Use the acquisition adapter to fetch a country extract only from the official GeoNames HTTPS download host. It enforces a 256 MiB streamed download ceiling, validates the ZIP member and CRC, rejects redirects to other hosts, refuses overwrite, and writes a sidecar containing retrieval time, exact URL, byte count and SHA-256. The sidecar deliberately records both source and licence review as `pending_review` and publication as `not_published`; downloading data is not approval.

```bash
python scripts/fetch_geonames_extract.py --country-code MX --output data/source/MX.zip
python scripts/import_geonames.py --input data/source/MX.zip --output data/normalized/mx-geonames.json --country-code MX --max-records 100000
```

Keep the original ZIP and its `.provenance.json` sidecar together in the controlled data-ingestion store. Do not commit raw extracts or publish a pack until a named reviewer has screened the exact dataset and upstream provenance, approved the source/licence registries, and checked attribution obligations. The importer output remains `source_reported` and the pack builder remains the release gate.
