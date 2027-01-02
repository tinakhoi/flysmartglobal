# OpenStreetMap POI import adapter

\`scripts/import_osm_overpass.py\` converts an **already downloaded** Overpass JSON extract into normalized Travel Safe place records. It makes no network requests and does not scrape the public Overpass endpoint.

Supported tags include hospitals, clinics, pharmacies, dentists, police, embassies/consulates, restaurants, halal/vegan/vegetarian cuisine, cafes, hotels, food markets, supermarkets, groceries, convenience stores, malls, laundry, ATMs, banks, currency exchange, fuel, car rental, taxi, bus/train stations, parking and public toilets.

The importer preserves OSM element IDs, source URLs, multilingual name aliases, coordinates, address/city/region/country code, phone and opening hours when present. Every imported place is marked \`source_reported\`, never \`verified\`. Unnamed or invalid-coordinate records are skipped; no values are fabricated.

Example:

\`\`\`bash
python scripts/import_osm_overpass.py --input data/raw/osm-mexico-city.json --output data/normalized/osm-mexico-city.json
python scripts/build_travel_pack.py --input data/normalized/osm-mexico-city.json --output dist/travel-packs/mx-cdmx.json --pack-id mx-cdmx --version 1.0.0 --scope destination --country-code MX --region "Mexico City"
\`\`\`

The second command remains blocked until the OSM source and ODbL obligations have a named human approval in the registries. ODbL requires attribution and share-alike compliance for qualifying adapted databases. Do not use the public OSM standard tile service as a bulk offline tile source. Review the official OSMF licence FAQ and attribution guidelines before release.

Overpass JSON is expected to have been acquired through a compliant provider or a self-hosted extract workflow. This adapter does not grant permission to bulk query public Overpass infrastructure.
