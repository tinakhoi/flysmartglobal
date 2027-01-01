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

\`registries/source-registry.json\` lists OpenStreetMap and GeoNames as **pending-review candidates only**. \`registries/license-registry.json\` records candidate ODbL and CC BY 4.0 entries with permissions intentionally unset. This is deliberate: a source's general licence does not automatically settle every extracted dataset, attribution, share-alike or redistribution question.

No source is approved by this starter registry. Therefore the builder correctly refuses to ship records referencing these candidates until a human reviewer updates the exact rights and approval evidence.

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
\`\`\`

Tests use synthetic fixtures only. They do not create or publish real POI data.


## Device-side distribution manager

The PWA loads `travel-safe/pack-download.js` and reads the same-origin versioned catalogue at `travel-safe/packs/catalog.json`. The catalogue is intentionally empty until approved datasets have passed the source/licence gate. Each entry must include a stable ID/version, a same-origin URL under `/travel-safe/packs/`, exact byte size and SHA-256 file digest.

The manager stores download chunks and metadata in a separate IndexedDB database, requests HTTP byte ranges when resuming, retains partial data after an interrupted transfer, supports pause/resume/cancel, verifies the complete file digest and package identity, then hands the package to the offline search engine for its independent places checksum and atomic install. Downloads are size-limited to 512 MB. Only the same-origin distribution path is accepted by this initial PWA implementation.

Publisher signatures, CDN/object-storage deployment, catalogue signing, native Android/iOS download clients and full device storage UX remain release gates. A checksum detects corruption; it does not by itself authenticate the publisher.
