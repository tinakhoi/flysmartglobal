# Step 5.1 — Free visa reference integrations

## Integrated read-only sources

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

## Classification and publication policy
- `EXTERNAL_REFERENCE_NOT_FSG_VERIFIED`: reference data from a licensed third party. Display its source, licence, attribution, caveats and verification dates.
- `PORTAL_LINK_CANDIDATE_NOT_FSG_VERIFIED`: application link candidate. Government and third-party portals remain visibly distinct.
- Only a human-reviewed record with an FSG reviewer and verification timestamp may be promoted to the verified rule, application-route or consular-office registry.
- Never infer visa-free entry from a missing record, a third-party matrix, an eVisa portal listing, an AI summary or a search result.
- No paid provider or paid API is introduced by these integrations.

## User setup
No API key, account, credit card or paid subscription is required for the integrations above. Cloudflare Worker deployment and D1 migration application are required before they appear in production.
