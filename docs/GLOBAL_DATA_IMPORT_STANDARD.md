# FLYSMARTGLOBAL marketplace data import standard

Status: validator and governance controls; no global POI feed is licensed or connected by this document.

## Required record provenance

Every imported business record must include:
- Legal business name, ISO alpha-2 country code and city.
- Source type (partner, data provider or editorial), source/provider name and HTTPS evidence URL.
- A reviewed, explicit data licence or permission statement and required attribution text.
- UTC source-checked date no more than 180 days old.
- English display name; Spanish and Vietnamese translations should be supplied where available.
- Optional coordinates as a valid latitude/longitude pair.

## Import safety

Run the read-only validator before any import:

    node scripts/validate_marketplace_import.mjs ./path/to/source-backed-records.json

Input may be a JSON array or JSONL. The validator checks required provenance, HTTPS evidence, freshness, ISO country codes, coordinates, duplicate name/country/city identities and translation basics.

The validator deliberately refuses:
- Unknown, unchecked or unlicensed sources.
- HTTP evidence URLs.
- Stale evidence older than 180 days or future timestamps.
- Duplicate normalized business/country/city keys.
- Attempts to set verified, rejected or published states in an import file.

Imported records must enter as unverified/pending_review and draft/pending. Human reviewers must inspect the original source and licence, confirm the business is real and currently operating, resolve duplicates, and explicitly approve publication. Import validation is not proof of legal rights, business existence or current availability.

## Prohibited shortcuts

- Do not scrape websites where terms or licence do not permit it.
- Do not use Google Maps/Places content outside the applicable licence and display/storage rules.
- Do not infer opening hours, phone numbers, prices, ratings, availability or business status.
- Do not create sample businesses to make the directory look populated.
- Do not equate the 249 ISO country selector entries with 249 countries having verified listings.

## Current data coverage

The country/territory registry is a selector foundation only. Starter destination records are drafts. No comprehensive licensed worldwide business/POI source has been configured. Initial destination packs should be sourced, licensed and manually reviewed country by country before publication.
