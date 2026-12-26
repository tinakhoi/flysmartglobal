# Step 5.1 — Traveler intake: visa documents, airports and airline data

## Traveler workflow

The pre-booking check and Global Visa & Immigration page share one traveler profile:
- primary and alternate passport nationality, passport type and expiry;
- legal residence;
- destination country and airport (country first, then airport name, city and IATA / ICAO code);
- every transit country and airport, airside / landside, airport change, separate tickets, baggage recheck, self-transfer and overnight transit;
- purpose, travel date and stay duration;
- up to 10 third-country visas, residence permits and permanent-residence documents, each with issuer, type, category, issue / expiry dates, status, single / multiple-entry permission, permitted / used entries, remaining validity at planned departure and prior use to enter the issuing country;
- airline designator and optional flight number.

The API accepts up to 12 transit legs. Passport numbers, document numbers, scans and payment-card data must not be requested or persisted in the public intake.

## Airport reference

The airport picker consumes the public OurAirports / FreeAirportDB-derived reference catalogue and presents country-first choices. It is community reference data, not an official IATA registry and not a guarantee that every operational airport or code is present. ICAO-only airports may be useful for itinerary context; date-specific schedule queries require a supported IATA code. Confirm critical codes with the airport, airline or authoritative aviation source.

### Free route-distance search — integrated in the Trip Planner

The Flexible-date price calendar now also looks up the selected IATA airport pair through `https://airportmiles.com/api/v1/routes/{iata}-{iata}.json` (codes are sent in alphabetical order). It displays the route's published distance when that pair has a route record. If no route record exists, it fetches the two airport coordinate records and calculates a great-circle distance, clearly labelled as straight-line distance rather than an actual flown route. The lookup is independent of fare search: a missing fare result does not suppress the distance result.

AirportMiles publishes 4,032 airport records and 20,947 route records without an API key or stated quota. Airport, city and distance fields are CC0 and explicitly permitted for commercial use. Other route statistics retain their underlying source licences and must not be reused without following the per-field source terms. The API is refreshed monthly and is not a live flight, schedule, availability or ticket-price provider. The UI links to the provider's API/licence documentation. Source: https://airportmiles.com/api.

## Airline directory — current implementation

The public Worker endpoint is `GET /api/aviation/airlines`.
- Upstream primary directory: `https://staticdata.dev/v1/airlines.json`, an OpenFlights-derived community dataset.
- The endpoint normalizes active records with a valid IATA (two-character) or ICAO (three-letter) designator, supports name / code / country / callsign search, and caps dropdown results.
- The endpoint response carries ODbL 1.0 attribution and a share-alike notice. Any redistributed or adapted database must comply with that licence.
- A local CC0 fallback file at `data/airlines-cc0.json` contains a limited set of 86 carrier records. It is a fallback only, not the full global directory.
- The community upstream is not an official IATA / ICAO registry. Names, active status and codes can lag. Confirm critical carrier details with the airline or authoritative registry.

**Important correction:** the older implementation notes below that described Aviationstack `/airlines` as the live directory are obsolete. Current `worker/src/index.js` fetches staticdata.dev; the current schedule adapter is FlightAware AeroAPI. Do not configure Aviationstack credentials expecting them to power the current airline or schedule routes.

## Flight schedules and flight-number selector

The current Worker exposes:
- `GET /api/aviation/schedule-provider-status` — reports whether the FlightAware adapter is configured; it does not perform a live lookup.
- `GET /api/aviation/airport-arrivals` — scheduled arrivals at a selected destination airport for a supported date, filtered by selected carrier.

The FlightAware AeroAPI adapter is deliberately disabled unless both are present:
- Worker secret `FLIGHTAWARE_API_KEY`;
- `FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED=true`, set only after the owner has obtained and confirmed a licence that permits the intended public consumer-app display.

Do not add personal / evaluation credentials or turn on the confirmation flag without the applicable commercial licence. The current endpoint limits its lookup window to today and tomorrow, applies request limits and caching, and returns an explicit unavailable status when not configured. It is not a global list of every flight operated by an airline and does not prove boarding approval. Long-range seasonal timetables require a separately licensed schedule product and implementation.

Known-flight status lookup is separate: FlightByte status requires its own `FLIGHTBYTE_API_KEY`. A flight-status lookup is not a schedule feed.


## Free external reference and API options evaluated (26 Dec 2026)

### Visa reference matrix — free, but not an authoritative decision API

Candidate: `https://raw.githubusercontent.com/maxix7/visa-requirements-dataset/main/data/visa-requirements.json`
- Public JSON, no API key; CC BY 4.0 with attribution to VisaChecker.org.
- Snapshot/version: 2026-08-11 (data snapshot 2026-08-10); covers ordinary passports, tourism, single entry, direct arrival only.
- The dataset describes six categories and optional maximum stay. Its metadata says the `verified` date is populated only when a human re-read the primary source; many base-snapshot pairs have no individual verification date or source URL.
- **Do not load this into `visa_rules` or count it as FLYSMARTGLOBAL-verified.** It excludes transit, business, work, study, diplomatic/service passports, residence permits and third-country document recognition, and its snapshot is already several months old. It may be used only as a clearly labelled external comparison after freshness and pair-level source checks.
- Repository and licence: https://github.com/maxix7/visa-requirements-dataset

Candidate API: Declaroad public JSON API / dataset (CC BY 4.0) is another external reference, but its own documentation says it covers only the countries/passports it maintains and that some entries are unverified. It is not a substitute for FSG human review: https://github.com/kalimit/travel-entry-rules and https://declaroad.com/v1/.

The existing TravelRequirements.info reference integration remains a separate external comparison layer. None of these third-party datasets may automatically promote records into the human-verified rule engine.

### Flight schedule API — free evaluation is not necessarily free commercial production

- OAG advertises a no-card free access tier with monthly test quotas (Flight Info: 1,000 calls; Connections: 1,000; Master Data: 100). This is a viable provider to evaluate after creating an account and reviewing the exact API subscription terms for the intended public commercial app. Do not assume the evaluation quota grants unrestricted production/commercial redistribution rights: https://developers.oag.com/.
- Aviationstack Free explicitly says personal use / non-commercial and 100 requests; it is not acceptable for a commercial affiliate platform without a paid commercial licence: https://aviationstack.com/pricing/.
- FlightAware AeroAPI is usage-priced, not a permanent free production schedule API. Keep the current commercial-licence gate: https://www.flightaware.com/commercial/aeroapi/.
- Flight status for a known flight (FlightByte) and scheduled-flight search are separate capabilities. A free status allowance must never be described as a global schedule feed.

### Implementation decision

Use free, openly licensed static/reference data for airports and airline selectors where licence obligations are met. For visa rules, preserve source-level verification and freshness; external datasets are comparison hints only. For public flight schedules, evaluate OAG's free quota and written commercial terms before adding a provider adapter. No API key, commercial licence, visa rule or schedule is assumed to exist until the owner configures and verifies it.

## Fail-closed and legal-data boundaries

- Airline directory records are reference data, not proof that an airline operates a particular route or date.
- A flight number entered by a traveler is context, not proof of carrier approval or boarding eligibility.
- A community dataset or search result is not legal evidence.
- Missing or unverified visa / transit / carrier requirements remain `NOT_CHECKED`, `NOT_PROVIDED` or `NOT_YET_VERIFIED`.
- Never invent flight numbers, schedules, visa exemptions, fees, processing times, documents or application procedures.
- Source discovery and monitoring counts are not counts of verified visa rules.
- Human review against current official evidence is required before a legal source, visa rule, application route or consular office is published as verified.

## Sources

- OurAirports data: https://ourairports.com/data/
- staticdata.dev airline dataset: https://staticdata.dev/datasets/airlines/
- OpenFlights source data: https://github.com/jpatokal/openflights/blob/master/data/airlines.dat
- FlightAware AeroAPI: https://www.flightaware.com/commercial/aeroapi/
- FlightAware data products: https://www.flightaware.com/commercial/data/
- FlightByte API documentation: https://flightbyte.dev/docs
