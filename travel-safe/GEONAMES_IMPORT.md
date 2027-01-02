# GeoNames Global Basic Index importer

\`scripts/import_geonames.py\` reads an already-downloaded GeoNames TSV dump and streams populated-place records to a normalized JSON array. It does not call GeoNames web services. It filters to populated-place feature codes (\`PPL*\`), defaults to a minimum population of 5,000, supports a country filter and preserves the GeoNames ID, alternate names, WGS84 coordinates, country code, population, feature code, timezone and source modification date.

These records form the **Global Basic Index** for finding cities/towns and resolving destination names. They are not a replacement for detailed destination POIs such as hospitals, restaurants or supermarkets; those are imported separately from OSM or other approved local datasets.

Example:

\`\`\`bash
python scripts/import_geonames.py --input data/raw/allCountries.txt --output data/normalized/global-localities.json --min-population 5000
python scripts/build_travel_pack.py --input data/normalized/global-localities.json --output dist/travel-packs/global-v1.json --pack-id global-basic --version 1.0.0 --scope global
\`\`\`

GeoNames' public pages describe the dump as free under a Creative Commons Attribution licence and say commercial use is allowed. The the exact licence version and redistribution conditions for the selected dump remain pending internal review. The registry uses `cc-by-unspecified` rather than assuming CC BY 4.0. The builder will reject these records until the registry has explicit human approval.
