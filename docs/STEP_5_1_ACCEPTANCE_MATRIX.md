# Step 5.1 — Acceptance matrix and remaining work

Last reconciled: 2027-01-02 (staging evidence snapshot)  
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

- OAG Flight Info API v2 is integrated behind the authenticated Admin endpoint `GET /api/aviation/oag-flights`. The route requires an Admin/Super Admin session, validates query parameters, rate-limits before provider calls and keeps the `OAG_SUBSCRIPTION_KEY` server-side.
- The public `/api/aviation/airport-arrivals` route will not call OAG unless `OAG_PUBLIC_REDISTRIBUTION_APPROVED=true` and a non-empty `OAG_PUBLIC_REDISTRIBUTION_LICENSE_ID` are configured after written contract/legal approval. An API key alone is not redistribution permission.
- Latest staging live smoke: OAG returned upstream HTTP 401 after the GitHub Actions secret was uploaded successfully. This is an external subscription/key permission blocker, not a successful live-data check. Verify that the secret belongs to an active Flight Info API v2 subscription in the OAG Developer Portal; do not substitute a key for a different OAG dataset.
- OAG requests use the documented `Subscription-Key` header and `version=v2`. No schedule is considered live until the authenticated Admin staging smoke receives a real OAG response.
- FlightAware AeroAPI remains a separately licensed fallback and is intentionally disabled unless both `FLIGHTAWARE_API_KEY` and `FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED=true` are configured after the project owner confirms the exact commercial display rights and cost. No paid fallback or automatic purchase is enabled.
- The traveler schedule selector may accept a flight number entered from the user's ticket, but it must not invent a flight number or expose OAG data without redistribution approval.


## Latest staging evidence snapshot — 2027-01-02 04:02 UTC

This is staging-only evidence from the authenticated staging diagnostics run, not a Production coverage claim.

| Measure | Staging result |
|---|---:|
| Monitored legal sources | 420 |
| Countries with monitored sources | 198 |
| Sources with captured snapshots | 347 |
| Captured snapshots | 369 |
| Sources awaiting initial capture | 73 |
| Global reference source links | 326 |
| Countries represented in global reference links | 192 |
| Changes awaiting human review | 21 |
| Verified visa rules | 0 |
| Verified application routes | 0 |
| Verified consular offices | 0 |
| Legal sources with recorded fetch/content errors in the diagnostic sample | 89 |

The staging sync reported 199 destinations in its rotation, next index 164 and 12 cycle failures; the cycle had not completed. The staging diagnostics also showed 12 recorded sync-failure rows and 0 currently open failure rows. None of the monitored-source or reference-catalogue counts should be described as verified legal coverage.

## Not complete — must not be marked complete

1. **Country-specific visa document names:** extend beyond the current 52 issuing-country examples to the requested 120+ countries, using each issuing authority's own terminology and a source link. Do not manufacture legal names.
2. **Official source coverage:** build and review at least one current primary government immigration/visa source for each target country. A third-party dataset link does not count as an official source.
3. **Verified visa rules:** populate and human-review passport nationality × destination × purpose × date × residence × third-country-document conditions, including visa-free, visa-required, eVisa, ETA, visa-on-arrival, transit and exceptions. The last database baseline check showed zero verified rules; re-check live D1 before publishing any new count.
4. **Third-country document recognition:** verify which Green Cards, PR cards, residence permits and third-country visas are accepted by each destination, including validity, entries, prior use and transit conditions.
5. **Application routes:** official embassy/consulate/VAC jurisdiction, forms and versions, fees, biometrics, appointments, processing times and submission/return steps. The last database baseline check showed zero verified routes and offices; re-check live D1 before publishing any new count.
6. **Legal change monitoring:** expand monitored official sources to 120+ countries, preserve version/history and require human approval before a rule is published.
7. **Traveler alerts:** complete and test trip-linked alerts when a reviewed legal change affects a saved itinerary.
8. **Source-sync operations:** the bounded 199-destination TravelRequirements source importer runs on a separate six-hour Worker cron with a default batch of 12 destinations per invocation, advances past failed country records, and tracks failures across a full rotation. The same job imports provider-labelled government eVisa/eTA portal candidates from the 97-destination Passport Privilege catalogue. All imported links remain unverified candidates until human review.
9. **Final acceptance:** full EN/ES/VI desktop/mobile E2E tests against real production API data, plus negative tests proving missing or unverified legal evidence returns NOT YET VERIFIED.


## Release rule

Step 5.1 remains **IN PROGRESS** until every mandatory item above has source-backed data, an approved review record where legally required, and passing UI/API/database/desktop/mobile tests. Do not move to Step 5.2 or Step 6 before that release gate is satisfied.
