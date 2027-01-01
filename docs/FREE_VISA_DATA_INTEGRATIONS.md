# Step 5.1 — Free visa reference integrations

## Zero-cost policy\n\nThe visa knowledge base is built from free public government sources. No paid visa database or paid visa API is used. The third-party catalogues below are optional discovery indexes with their own open licences; they are not legal authorities and cannot drive a verified visa decision. Direct government source capture and human review remain mandatory. The legacy paid Brave Search discovery path is disabled.\n\n## Integrated read-only discovery indexes

### TravelRequirements.info Entry Requirements Dataset
- Endpoint in FLYSMARTGLOBAL: `GET /api/visa/reference-data?destination=MX`
- Provider manifest: https://travelrequirements.info/data/index.json
- Dataset documentation: https://travelrequirements.info/en/data/
- Licence: CC BY 4.0
- Required attribution: `TravelRequirements.info — Entry Requirements Dataset, AXG Sp. z o.o., https://travelrequirements.info/data/ (CC BY 4.0)`
- Published scope: 199 passports, 199 destinations, 39,601 matrix rows.
- The dataset itself documents important limitations: some facts are based on policy-level sources rather than individually cited passport/destination rows; some sources are second-hand government sources; some sources could not be read by the provider's crawler.
- FLYSMARTGLOBAL returns the destination record and provenance metadata as an external reference. It does not import these rows into `visa_rules`, does not mark them verified, and does not use them as a legal decision.

### Passport Privilege official eVisa/eTA catalogue
- Endpoint in FLYSMARTGLOBAL: `GET /api/visa/official-portals?country=MX`
- Data: https://passportprivilege.co/data/official-visa-sites.json
- Documentation: https://passportprivilege.co/data/official-visa-sites
- Licence: CC BY 4.0
- Required attribution: `Passport Privilege, https://passportprivilege.co/data/official-visa-sites`
- Published catalogue scope: 97 destinations, including government-operated sites and third-party portals. The source explicitly labels third-party portals and includes the source page supporting a portal link.
- FLYSMARTGLOBAL displays the government/third-party distinction and supporting source link. A portal candidate is not automatically an authorized portal in the FSG legal registry.

### Canada IRCC official Atom feed
- Registered in `legal_sources` and monitored by the existing scheduled legal-source monitor.
- Feed: https://api.io.canada.ca/io-server/gc/news/en/v2?dept=departmentofcitizenshipandimmigration&sort=publishedDate&orderBy=desc&pick=50&format=atom&atomtitle=Immigration%20Refugees%20and%20Citizenship%20Canada
- Publisher: Immigration, Refugees and Citizenship Canada.
- Updates detected by the monitor remain review candidates; AI cannot publish legal updates.

### Expato public visa guides
- Developer catalogue: https://expato.ai/developers
- Free read-only MCP / open data; no API key; provider documents a 21-country scope and 120 requests/minute.
- Registered as a source for change monitoring. It is not currently used to create FSG verified rules or to submit applications.

- Migration `0028_require_human_review_for_published_updates.sql` moves legacy published records without an explicit reviewer and review timestamp back to draft. Public feeds and coverage counts include only updates with reviewer attribution and a review timestamp; internal reviewer IDs are not exposed to the public API.

### Global country and passport catalogue
- Endpoint in FLYSMARTGLOBAL: `GET /api/visa/global-catalogue`
- Combines the TravelRequirements destination manifest and passport nationality list with the Passport Privilege eVisa/eTA catalogue.
- Returns the full country/territory list with ISO-2 code, display name, region, whether a destination reference exists, whether a passport-nationality record exists, per-country portal candidates, government-vs-third-party classification, link-check status, last-checked date and supporting source URL.
- Current upstream declared coverage: 199 destinations, 199 passport nationalities and 97 destinations in the separate eVisa/eTA portal catalogue. These counts are read from upstream data at request time; the API fails closed if the first two catalogues return fewer than 120 entries.
- The existing country selector in the Visa & Immigration directory is global; selecting a country loads its destination-specific reference record and any matching portal candidates.
- The destination endpoint also returns the selected passport's `visaPolicy.byPassport` assessment, only the matching visa categories, each destination's primary government/intergovernmental source references, and entry-requirement evidence. The directory renders these source links and the selected passport assessment, including source verification dates where supplied.
- A missing passport-specific row is explicitly reported as missing; it is never converted into a visa-free result. The FSG visa engine continues to use only its own human-reviewed `visa_rules` records.
- The 199 x 199 matrix is an independent third-party reference, not 39,601 individually FSG-reviewed legal decisions. The provider's README states 210 rows have an individual row-level citation and 39,391 inherit destination-level policy sources; some source URLs are second-hand government sources. Dataset caveats and attribution are returned by the API and displayed in the UI.

## Classification and publication policy
- `EXTERNAL_REFERENCE_NOT_FSG_VERIFIED`: reference data from a licensed third party. Display its source, licence, attribution, caveats and verification dates.
- `PORTAL_LINK_CANDIDATE_NOT_FSG_VERIFIED`: application link candidate. Government and third-party portals remain visibly distinct.
- Only a human-reviewed record with an FSG reviewer and verification timestamp may be promoted to the verified rule, application-route or consular-office registry.
- Never infer visa-free entry from a missing record, a third-party matrix, an eVisa portal listing, an AI summary or a search result.
- No paid provider or paid API is introduced by these integrations.

## User setup
No API key, account, credit card or paid subscription is required for the integrations above. Cloudflare Worker deployment and D1 migration application are required before they appear in production.


## Government portal candidate source sync

The source rotation may use entries marked `site_type=government` from the Passport Privilege CC BY 4.0 catalogue as unverified discovery candidates. Third-party portals and `coming_soon` entries are excluded. Each URL must be independently fetched and reviewed against the issuing authority. This catalogue is optional and must not be the sole source of country coverage.
