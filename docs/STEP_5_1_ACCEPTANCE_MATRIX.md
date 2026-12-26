# Step 5.1 — Acceptance matrix and remaining work

Last reconciled: 2026-12-26  
Production: https://flysmartglobal.pages.dev/  
Worker: https://flysmartglobal-api.tinakhoi0303.workers.dev/

This is the single source of truth for Step 5.1 status. A merged PR, UI control, API route or imported reference dataset is not considered complete unless its end-to-end acceptance criteria pass.

## Implemented foundations

| Area | Implemented | Important boundary |
|---|---|---|
| Traveler visa/residence documents | Up to 10 separate documents; issuing country; document type; broad category; specific-type dropdown; status; issue/expiry; entries allowed/used; prior use to enter issuer; remaining validity | Traveler-entered data is not proof that a document is legally valid or accepted by a destination. |
| Visa document dropdown | 109 multilingual EN/ES/VI types: 48 global categories and 61 country-specific name examples across 52 issuing countries | Country picker has 248 country/territory codes, but exact country-specific legal document names are not yet catalogued for every country. |
| External visa reference matrix | TravelRequirements reference dataset: 199 destinations × 199 passport nationalities (39,601 pairs), CC BY 4.0 | Only 210 matrix rows have individual citations; 39,391 inherit destination-level policy sources. Some government-source descriptions may be secondary. This dataset is explicitly not FLYSMARTGLOBAL-verified legal advice. |
| eVisa/eTA portal reference | Passport Privilege catalogue for 97 destinations; government and third-party portals separately labelled | A portal listing is a candidate link, not proof that the portal is official, current or applicable to a traveler. |
| Airport selector | Country-first destination and transit airport selection; API pagination; airport name and IATA/ICAO codes where available | FreeAirportDB / OurAirports community data, CC BY 4.0; not an official or exhaustive IATA airport registry. |
| Airline directory | Full searchable reference endpoint and dropdown; OpenFlights-derived dataset via staticdata.dev; approximately 1,189 records in the documented snapshot; 86-carrier CC0 fallback | Community reference, not the official IATA/ICAO registry; code changes and inactive carriers may lag. |
| Flight-number dropdown | Two-stage UI: choose airline, destination airport and date; scheduled-flight select is populated from the schedule API response | The provider integration is currently disabled by default. No sample or guessed flight numbers are shown. |
| Flight status | Separate FlightByte known-flight lookup path | FlightByte free allowance supports known-flight lookup, not listing all schedules for a carrier/airport. |
| API delivery | Cloudflare Pages advanced-mode bridge routes same-origin /api/* requests to production or staging Worker | Production Pages smoke test passed after bridge deployment; continue to monitor Pages and Worker deployments together. |
| Legal governance | Human review and approval flow for legal rules, source monitoring and update candidates | AI and external datasets cannot self-publish verified legal rules. |

## Flight schedule provider gate

A FlightAware AeroAPI adapter is implemented for scheduled arrivals, with carrier and destination matching, one-page limit, short caching, rate limiting and a limited date window (today/tomorrow).

It is intentionally disabled unless both Worker secrets are set:
- `FLIGHTAWARE_API_KEY`
- `FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED=true`

Only set the license confirmation after obtaining a Standard/Premium licence that expressly permits the intended FLYSMARTGLOBAL consumer-app display. Personal/free and evaluation licences are not sufficient. FlightAware's published Standard tier has a USD 100 monthly minimum plus usage fees; Premium has a USD 1,000 monthly minimum. The API has no provider-side hard monthly spend cap. Do not enable it without explicit owner approval and the applicable commercial licence.

The current adapter is not a complete airline-wide timetable. It returns scheduled arrivals for the selected airport, carrier and supported date. Longer-range seasonal schedules require a licensed schedules product with the appropriate rights.

## Not complete — must not be marked complete

1. **Country-specific visa document names:** extend beyond the current 52 issuing-country examples to the requested 120+ countries, using each issuing authority's own terminology and a source link. Do not manufacture legal names.
2. **Official source coverage:** build and review at least one current primary government immigration/visa source for each target country. A third-party dataset link does not count as an official source.
3. **Verified visa rules:** populate and human-review passport nationality × destination × purpose × date × residence × third-country-document conditions, including visa-free, visa-required, eVisa, ETA, visa-on-arrival, transit and exceptions. The last database baseline check showed zero verified rules; re-check live D1 before publishing any new count.
4. **Third-country document recognition:** verify which Green Cards, PR cards, residence permits and third-country visas are accepted by each destination, including validity, entries, prior use and transit conditions.
5. **Application routes:** official embassy/consulate/VAC jurisdiction, forms and versions, fees, biometrics, appointments, processing times and submission/return steps. The last database baseline check showed zero verified routes and offices; re-check live D1 before publishing any new count.
6. **Legal change monitoring:** expand monitored official sources to 120+ countries, preserve version/history and require human approval before a rule is published.
7. **Traveler alerts:** complete and test trip-linked alerts when a reviewed legal change affects a saved itinerary.
8. **Source-sync operations:** the bounded 199-destination TravelRequirements source importer runs every 15 minutes (30 destinations per batch), advances past failed country records, and tracks failures across a full rotation. The same job imports provider-labelled government eVisa/eTA portal candidates from the 97-destination Passport Privilege catalogue. All imported links remain unverified candidates until human review.
9. **Final acceptance:** full EN/ES/VI desktop/mobile E2E tests against real production API data, plus negative tests proving missing or unverified legal evidence returns NOT YET VERIFIED.


## Release rule

Step 5.1 remains **IN PROGRESS** until every mandatory item above has source-backed data, an approved review record where legally required, and passing UI/API/database/desktop/mobile tests. Do not move to Step 5.2 or Step 6 before that release gate is satisfied.
