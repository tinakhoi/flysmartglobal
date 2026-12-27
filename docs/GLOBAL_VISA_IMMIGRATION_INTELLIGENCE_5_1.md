# FLYSMARTGLOBAL — Global Visa & Immigration Intelligence
## Step 5.1 foundation and implementation contract

**Product promise:** Know Before You Go. Check Before You Book.  
**Homepage headline:** Before You Book, Know If You Can Go.

## Purpose
Make visa, immigration and complete-route transit checks a first-class part of the flight discovery journey. This domain is shared by the website, future mobile application, My Trips, admin tools and scheduled monitoring.

## Existing foundation to reuse
- `immigration-dmv-center.js`: official-source navigation and jurisdiction caveats; limited guide, not a global visa rules engine.
- `global-country-law-search.js` and `global-jurisdiction-expansion.js`: curated country/jurisdiction source discovery.
- `legal-monitor-ui.js`: source freshness and reviewed legal updates.
- `worker/src/legal-monitor.js`: scheduled official-page fingerprint monitoring, change queue and human review before publication.
- `worker/migrations/0007_legal_source_monitor.sql`: legal sources, detected changes and reviewed updates.
- API: `GET /api/legal/sources`, `GET /api/legal/updates`, protected admin source/change/review endpoints.
- Existing `travel-readiness.js` is a general checklist. Step 5.1 adds a separate pre-booking visa/transit intake; it is not an eligibility decision.

## Step 5.1 user experience
A prominent check appears immediately before flight search:
- Headline: “Before You Book, Know If You Can Go.”
- CTA: “Check visa & transit requirements.”
- Inputs: passport nationality/type, legal residence country, destination, departure date, third-country visas/residence permits, transit countries/airports and route conditions.
- No passport number, document scan, card data or identity-document upload.
- Intake details remain in the open browser session only; this foundation does not persist or transmit them.
- Until a verified rules-engine match exists, show **NOT YET VERIFIED** separately for visa eligibility, airline boarding readiness and border entry readiness.
- Source-catalogue health/count is never represented as proof of personal eligibility.

## Target domain architecture
1. **Traveler & Passport Profile** — nationality, passport type, legal residence, dual nationality and traveler-declared visa/residence metadata, with consent, minimization, encryption and deletion controls before account persistence.
2. **Third-Country Recognition Rules** — issuer, document class, visa category, residence-permit class, validity, remaining validity, entry count, used/unused condition, eligible nationality, destination, purpose, stay limit, effective interval and exceptions.
3. **Destination Entry Rules** — nationality-based visa-free, third-country-visa exemption, residence-permit exemption, eVisa, ETA, visa on arrival, visa required, special conditions and unconfirmed.
4. **Multi-Leg Route & Transit Engine** — every country/airport, airside/landside, terminal or airport change, overnight transit, baggage collection/re-check, self-transfer, separate tickets and travel dates.
5. **Airline Document Readiness** — licensed/authorized airline-document data or directly verified carrier policy only; never imply carrier approval without evidence.
6. **Visa Application Guide** — correct category, application jurisdiction by legal residence, embassy/consulate/VAC, official portal, mandatory vs application-specific vs border-may-request vs recommended documents, fees and processing-time provenance.
7. **AI Immigration Assistant** — conversational layer over retrieved, current, versioned rules; cannot answer legal eligibility from model memory alone and asks for missing facts one at a time.
8. **Travel Readiness Report** — separate visa eligibility, airline boarding readiness and border entry readiness, with conditions, missing information, sources, effective dates and last-verified timestamps.
9. **My Trips & Alerts** — save traveler-approved itinerary and report references; notify only when a verified change affects a saved trip.
10. **Source Monitoring & Admin Review** — reuse the current legal monitor; add source categories, scheduled/event-driven jobs, extraction, conflict detection, human approval, audit history and versioned publication.

## Canonical rule record (target schema)
- rule_id, version, status, effective_from, effective_to
- issuing_authority, source_url, source_type, source_published_at, last_verified_at, reviewer_id
- passport_nationality, passport_type, residence_country (when relevant)
- destination_country, destination_jurisdiction, travel_purpose, max_stay_days
- recognition_basis: nationality | third_country_visa | residence_permit
- recognized_issuer, recognized_document_type, visa_category, residence_permit_category
- validity_required, minimum_remaining_validity_days, single_or_multiple_entry, must_be_used, used_or_unused_conditions
- transit_country, airport_code, airside_or_landside, overnight_allowed, airport_change_allowed, baggage_recheck_required, separate_ticket_condition, self_transfer_condition
- passport_validity_days, required_documents, exceptions, notes
- verification_status: verified | future_effective | licensed_provider | monitored_only | pending_review | conflicting | expired | unsupported
- provenance and supersedes_rule_id

Rules are versioned, auditable and jurisdiction-aware. Do not collapse distinct visa categories or infer one country's benefit from another country's visa.

## Future decision API contract
A future `POST /api/visa/check` must:
- validate a complete traveler + document + destination + date + all-leg route profile;
- return a structured result per destination and transit leg;
- return independent statuses: `visa_eligibility`, `airline_boarding_readiness`, `border_entry_readiness`;
- include matched rule IDs/versions, official source URLs, effective dates, last-verified dates, assumptions and missing fields;
- return `unconfirmed` for no match, incomplete itinerary, stale/expired evidence, conflicting rules or unsupported jurisdiction;
- never convert AI confidence into a legal status or return “safe” from destination-only eligibility.

Do not expose this endpoint as operational until rules storage, validation, tests, privacy review and authoritative coverage exist.

## Monitoring and source governance
- Reuse the existing scheduled source monitor; scheduled/event-driven jobs are not an always-running AI process.
- A hash change creates a private review item only. It does not publish a new legal rule.
- Distinguish law currently in force, official future-effective notice, licensed-provider update and unconfirmed report.
- Prioritize government immigration departments, foreign ministries, embassies/consulates, border and airport authorities, official eVisa/ETA portals, authorized VACs and licensed providers.
- Evaluate IATA Timatic and Sherpa for API access, legal/commercial terms, nationality/country coverage, update cadence, redistribution and cost before integration.
- Do not scrape sources contrary to terms. Maintain a per-country/per-jurisdiction coverage matrix.

## Initial coverage truth
The existing legal monitor has a limited curated starting inventory including Mexico, U.S. federal sources, Canada, UK, Spain and Vietnam, plus some jurisdictional driving sources. This is **not** global visa-rule coverage and does not currently establish third-country visa recognition or personalized eligibility.

## Acceptance gates for Step 5.1
- Homepage banner is visible above flight search in EN/ES/VI and responsive on narrow mobile screens.
- Intake validates nationality, passport type, destination and departure date; accepts third-country documents and route-risk conditions.
- No passport number, image, payment data or identity-document upload is requested.
- User intake is not persisted or transmitted by this foundation UI.
- Submit shows three distinct **NOT YET VERIFIED** statuses; no fabricated visa decision.
- Official-source catalogue is fetched only as a source-monitor health/count indicator and is explicitly not eligibility proof.
- Modal supports keyboard, Escape, focus, validation and language switching.
- Existing flight search, Travel Readiness checklist, immigration law center and legal monitor remain unchanged.
- Browser regression covers desktop/mobile, localization, incomplete form, route flags, source API failure and no false positives.
- Full rules engine and global coverage remain dependent implementation work.

## Ownership and boundaries
FLYSMARTGLOBAL controls its source code, schema, business logic and curated metadata. Official-source content and licensed feeds remain subject to their reuse terms. FSG is not an immigration authority, airline or legal representative; border authorities decide admission and carriers decide boarding.

## Country-specific visa law directory (Step 5.1)

The Immigration Intelligence country selector now drives a dedicated country-law panel. For the selected destination it filters the existing legal-source registry to that country's visa, immigration, border-entry, and legislation sources. Each source card shows the issuing agency/jurisdiction, topic, original source link, monitor state, last checked time, and human-verification timestamp when present. The official consular/VAC directory and fee/processing-time sources remain separate panels. Published legal updates are filtered to the selected destination as well.

This is a jurisdiction-first legal-source directory, not a generated summary of law and not a legal verdict. Imported government / intergovernmental source candidates remain labelled as not human-verified until an administrator verifies them with the required evidence. A country with no registered link is shown as "no source registered", never interpreted as visa-free or as having no immigration law. The traveler eligibility engine continues to use only exact, human-verified rules for passport type, nationality, residence, purpose, date and route.

### Free-data policy for country laws

- Prefer each destination's own immigration authority, Ministry of Foreign Affairs, official gazette / legislation database, and government-operated eVisa portal.
- Keep one source record per issuing jurisdiction and topic; do not substitute another country's embassy summary for the destination's own law where a primary source exists.
- Free third-party reference datasets are discovery/cross-check layers only, with licence, snapshot date, per-row source and verification date preserved.
- PassportBase advertises a no-card sandbox of 100 requests/month, but production starts at USD 99/month; it is not treated as a permanently free production API.
- Visa Map publishes a free attributed dataset, but the published snapshot is May 2026 and includes Wikipedia-derived rows. It is not promoted to verified legal rules.
- No third-party source is automatically promoted into FLYSMARTGLOBAL's verified rule registry.


## Online country-law and flight-data integrations (2026-12-26)

### Country-by-country online visa references

- The Worker scheduled task runs `syncGlobalVisaSources` every 15 minutes. It rotates through the upstream destination index in batches (up to 60 destinations per run), imports provider-labelled government / intergovernmental primary-source links from TravelRequirements.info (CC BY 4.0), and separately imports only government-labelled eVisa/eTA portal records from Passport Privilege (CC BY 4.0). Imported links remain source candidates / monitored references; registration never verifies a legal rule.
- `GET /api/visa/global-catalogue` exposes the merged country and passport directory and portal classifications.
- `GET /api/visa/reference-data?destination=MX&passport=CA` returns the selected destination's visa-policy reference, matching passport assessment (when present), country-specific visa categories and linked primary-source metadata. It is explicitly `EXTERNAL_REFERENCE_NOT_FSG_VERIFIED`; missing data never means visa-free.
- `GET /api/visa/document-types?issuer=MX` returns destination-specific visa/document type names and primary-source links, explicitly labelled external reference.
- `GET /api/legal/sources` and `GET /api/legal/updates` remain the monitored source and human-reviewed update registries. The legal monitor stores snapshots and creates review candidates; it does not silently convert page changes into law.
- Optional DoINeedVisa cross-check: `GET /api/visa/crosscheck?destination=TH&passport=CA`. It requires the Worker secret `DOINEEDVISA_API_KEY`, caches country-pair responses for 24 hours, and protects the free-tier usage with a daily request cap. The provider currently documents 300 free requests per calendar month and source-linked rows. Its commercial API terms expressly prohibit using the data for compliance, boarding, admission or visa-eligibility determinations; therefore FSG displays it only as a non-decisional secondary reference and never feeds it into the visa engine. Preserve the MIT attribution notice when redistributing substantial data. The endpoint returns a not-configured status until the administrator supplies a key.

### Flight availability, schedules, status and price data are distinct

- `GET /api/aviation/providers` reports configuration without exposing secrets. It distinguishes FlightByte known-flight status, FlightAware airport schedules and cached Aviasales fares. It explicitly does not claim that a seat is still available for sale.
- FlightByte known-flight status is already integrated at `GET /api/aviation/flight-status?carrier=XX&flightNumber=123&date=YYYY-MM-DD`. The new `refresh=1` option bypasses the Worker cache and asks the provider to refresh. The provider's published free plan documents 120 lookups and 3 watched flights per month, with commercial use allowed; it is for flights whose carrier, number and date are already known, not airport departure boards, future full schedules or bookable seat inventory. FlightByte supports change webhooks at provider level, but FSG webhook subscription/receiver integration is not yet implemented; the current integration is lookup plus manual refresh only. A key must be set as Worker secret `FLIGHTBYTE_API_KEY`.
- FlightAware scheduled arrivals remain optional and require both a commercial licence confirmation and `FLIGHTAWARE_API_KEY`; personal/evaluation keys must not be used for this commercial affiliate product.
- Travelpayouts Aviasales Data API remains cached fare discovery data, not live inventory. The current partner documentation distinguishes it from Aviasales Flights Search API, which returns current offers and is available only to projects meeting the provider's 50,000 monthly-active-user threshold. The existing Aviasales affiliate search widget remains the current live-search/booking handoff; the final fare and inventory are confirmed by the booking provider.
- Aviationstack's 100-request free plan is marked non-commercial, so it is not used for FLYSMARTGLOBAL's commercial affiliate website. OpenSky's live API is research/non-commercial and requires written permission for commercial or operational use; it is not used as a shortcut for live schedules.

### Operational setup still required

1. Add `DOINEEDVISA_API_KEY` as a Cloudflare Worker secret to enable the optional 300/month secondary cross-check.
2. Add `FLIGHTBYTE_API_KEY` as a Cloudflare Worker secret to enable the free commercial known-flight status lookup and manual refresh (120 lookups / 3 watched flights per month according to current provider terms).
3. Do not add an Aviationstack/OpenSky personal or research key to production. Do not describe FlightByte or cached fares as bookable-seat availability.
4. Continue human verification of each country's law text, legal instrument, articles, publication/effective dates, amendments, nationality scope and exceptions before creating or publishing a visa rule. Global source-link coverage is not global legal-rule coverage.


### Operational source-capture cadence update

- The Worker runs the official-source capture queue every five minutes in bounded batches of up to 60 due pages. The six-hour cycle remains responsible for AI-assisted change triage; the 15-minute cycle continues global source registration/discovery/news work. This shortens the initial 390-source baseline sweep to approximately seven capture batches while keeping outbound concurrency bounded and keeping capture distinct from legal verification.
- A successful page capture stores a timestamped content excerpt and SHA-256 hash only. HTTP errors, blocked pages, rate limits and timeouts remain visible as monitoring failures and never become verified legal content.
