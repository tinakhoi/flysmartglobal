# FLYSMARTGLOBAL Offline Maps & Travel Search — Step 5.0

## Product behavior

Travelers use one integrated Search surface. They select a country/city/region and search for the place or service they need. The platform handles source collection, validation, compression, publication and device storage behind the scenes. A traveler should not need to understand or manually manage archive files. All published regional packs are free to download and use.

## Online and offline capabilities

- Online: show the selected map, search current online sources, and display live information only when a live provider is configured and its response is current.
- Offline: render a previously downloaded region map, search installed POI records, display local details/provenance, use device GPS when available, and calculate a route only when a compatible routing graph and offline routing engine are installed for that region.
- Never imply that live traffic, live transit departures, taxi availability, booking, opening status or provider prices are available offline.
- Missing region coverage must be explicit; do not invent places, streets, route data or map tiles.

## Map technology and archive format

- MapLibre GL JS is the renderer; PMTiles is the regional vector-tile archive format.
- A region archive is downloaded from the FLYSMARTGLOBAL-controlled distribution origin, stored as a Blob in IndexedDB, SHA-256 checked, and opened through PMTiles' browser FileSource.
- The signed region manifest includes: stable ID/version, ISO country code, bounding box, archive URL/size/SHA-256, update time, source/licence registry versions, required attribution, and an offline MapLibre style with exactly a PMTiles source placeholder.
- Ed25519 publisher-signature verification reuses the trusted key registry already used by Travel Safe POI packs. The archive checksum verifies bytes; the signature authenticates the manifest.
- The current region catalogue is intentionally empty until a real region archive and all source/licence evidence are approved. No demo map is represented as production coverage.
- Do not bulk-download from `tile.openstreetmap.org`. The OSMF public tile service explicitly prohibits prefetching and offline area downloads. Use self-hosted tiles generated from licensed extracts or a provider whose contract explicitly permits offline distribution.

## POI overlay and location

- The existing IndexedDB POI store is queried by visible map bounds and rendered as a GeoJSON overlay.
- POI search remains local and must not call an API when offline.
- GPS permission is requested only after a user action. GPS may provide a device location without mobile data, but satellite reception and device settings still apply.
- Selecting a POI opens safe text-only details; never inject untrusted place data as HTML.

## Offline routing — required next implementation gate

Map display and POI search do not themselves provide turn-by-turn directions. Offline routing now has an on-device A* engine for walking, driving and cycling over signed regional graph packs. Each graph is validated and stored locally; route calculation does not call a network API. The central graph catalogue is currently empty, so there are no real routes to calculate yet. The UI resolves endpoints from installed POI data (or device GPS for the origin), draws the route and reports a rough profile-based duration. `scripts/build_offline_route_graph.py` now converts bounded Overpass road extracts into directed walk/drive/bike graph candidates, calculates segment distances, honours one-way and access restrictions, writes graph checksums and manifest metadata, and can sign only after the OSM source and ODbL registry contain named human approval plus a documented share-alike plan. Candidate manifests remain unsigned and `pending_review` while the registry is pending. Do not label routing production-complete until a real licensed graph is published and routes are tested in airplane mode.

## Browser and PWA constraints

- This product remains the existing responsive web/PWA; no new native app framework is introduced.
- The PWA caches the pinned MapLibre/PMTiles runtime assets after first online use. Users must open the map feature once while online before expecting the renderer to be available offline.
- Browser storage is quota-limited and may be evicted by the operating system/browser. Show archive size, storage estimates, download progress and clear delete controls; never promise permanent storage.
- The web client must not cache or expose account/admin/API/private traveler responses.
- The first implementation caps an individual map archive at 24 MiB; larger regions must be split into smaller downloadable areas; this also stays below Cloudflare Pages' 25 MiB single-asset limit.

## Acceptance gates

1. A real signed PMTiles region pack with reviewed data rights, attribution, map style and matching bounds is published to the central catalogue.
2. Map archive download verifies manifest signature, exact byte count and SHA-256 before atomic activation; invalid updates preserve the previous installed version.
3. The map opens from IndexedDB via PMTiles FileSource with airplane mode enabled and no tile-server requests.
4. POI overlay and category/name search work against the installed offline database with network disabled.
5. GPS recentering works when device location is available.
6. A real offline routing engine plus region graph is installed and walking/driving/cycling route tests pass offline.
7. Storage quota, interruption, corrupted archive, wrong bounds, invalid signature, delete and update rollback are covered by automated tests.
8. Mobile browser airplane-mode tests are recorded; CI alone is insufficient.

## Current implementation status

- Implemented foundation: signed PMTiles region-manifest validation, archive download and SHA-256 verification, IndexedDB storage, PMTiles FileSource opening, MapLibre map UI, free region catalogue integration, and offline POI overlay/search.
- Not complete: map, POI and routing catalogues have no real packs; no real map tiles or route graph have passed source/licence review; the new GeoNames and OSM importers and route graph compiler have automated regression coverage but have not yet been run against a reviewed production extract; vendor assets are CDN-loaded and cached after first online use rather than fully self-hosted; real-device airplane-mode acceptance remains outstanding.
- Do not merge or deploy production until the acceptance gates above are satisfied and the user explicitly approves release.


## Offline route graph candidate build

For an already-downloaded Overpass JSON extract containing road ways and their referenced nodes:

\`\`\`bash
python scripts/build_offline_route_graph.py \\
  --input data/source/mexico-city-roads.json \\
  --graph-output dist/travel-safe/routing/mx-city-v1.json \\
  --manifest-output dist/travel-safe/routing/mx-city-v1.manifest.json \\
  --pack-id mx-city-routes --version 1.0.0 --country-code MX \\
  --bounds=-99.30,19.20,-98.90,19.60 \\
  --graph-url https://flysmartglobal.pages.dev/travel-safe/routing/mx-city-v1.json
\`\`\`

The compiler enforces bounded input/elements/nodes/ways and a 24 MiB output graph ceiling. It produces directed edges for each supported profile and applies OSM one-way/access restrictions; it does not infer live traffic or turn instructions. Unsigned output is a candidate only. Supplying an Ed25519 key is rejected unless the source and ODbL licence registry entries are human-approved, evidence-backed, and include an explicit share-alike compliance plan. The private signing key must never be committed to the repository or placed in public CI logs.
