# GeoNames destination data source

**Selected source:** GeoNames daily database extracts  
**Official source:** https://www.geonames.org/export/  
**Download host:** https://download.geonames.org/export/dump/  
**Licence:** Creative Commons Attribution 4.0 International (CC BY 4.0)  
**Commercial use:** GeoNames states that commercial use is allowed. Attribution is required.  
**Source limitations:** GeoNames provides the data as-is, without warranty of accuracy, timeliness or completeness.

## Initial destination import

The importer is deliberately limited to populated-place records, initially for MX, US, JP, FR, ES and TH, with a minimum population threshold of 15,000. It imports city names, country codes and WGS84 coordinates only. It does not import businesses, hotels, attractions, ratings, opening hours, prices or availability.

Download and extract these files from the official GeoNames dump:
- `cities15000.zip` → `cities15000.txt`
- `countryInfo.txt`
- Optional: `alternateNamesV2.zip` → `alternateNamesV2.txt` (used only for existing Spanish and Vietnamese names supplied by GeoNames; no machine translations are fabricated).

Generate a review-only SQL file and provenance manifest:

```bash
python scripts/import_geonames_destinations.py \
  --cities /path/to/cities15000.txt \
  --country-info /path/to/countryInfo.txt \
  --alternate-names /path/to/alternateNamesV2.txt \
  --country-codes MX,US,JP,FR,ES,TH \
  --min-population 15000 \
  --output-sql /tmp/geonames-destinations.sql \
  --output-manifest /tmp/geonames-manifest.json \
  --output-rollback-sql /tmp/geonames-rollback.sql \\
  --output-reconciliation-sql /tmp/geonames-reconciliation.sql
```

The optional reconciliation file is read-only. Run it after import to inspect the batch status, source candidate count, inserted destination/translation counts, non-draft rows and missing EN/ES/VI translations. It does not modify records. Re-running an import SQL file is idempotent while its batch remains `applied`; after a batch is marked `rolled_back`, the import preflight aborts rather than silently recreating data under a rolled-back audit record.\n\nThe optional rollback file is tied to the deterministic batch ID and must be reviewed before use. It runs transactionally and refuses to proceed unless the batch is still marked `applied` and no destination in the batch has child destinations or business, location, service, or offer references outside the batch. It removes only translations and destination rows tagged with that batch, then retains the batch audit row with status `rolled_back`. Run it only against the same isolated database where that exact batch was applied. A failed guard aborts the transaction; investigate references instead of bypassing the guard.

The importer:
- records input SHA-256 checksums, source URL, licence, attribution, countries, threshold and checked date;
- deduplicates using stable GeoNames IDs and country parents;
- preserves existing translated records with `INSERT OR IGNORE`;
- creates only `draft` destination records;
- never modifies a database or publishes data automatically.

## Required review before staging import

1. Review the generated SQL and JSON manifest.
2. Confirm the source and licence metadata still match the official GeoNames terms.
3. Review country/city parent relationships, coordinates, duplicate names and language alternates.
4. Run the generated SQL only against the isolated staging D1 database after explicit release approval.
5. Keep all imported destinations in draft until human editorial review is complete.
6. Display attribution in the destination marketplace: “Geographical names and populated-place coordinates © GeoNames, licensed under CC BY 4.0.”

Do not use this dataset as a source for business identities, provider availability, prices, opening hours, safety ratings or legal advice.
