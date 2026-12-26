# Step 5.1 — Global visa documents and airline directory

## Traveler document selector
- `data/visa-document-types-global.json` is a multilingual EN/ES/VI document-type catalogue.
- Global categories use `countries: ["*"]` and are available regardless of issuing country. The current catalogue contains 109 document types: 48 global categories and 61 country-specific examples.
- The country selector is generated from ISO 3166-1 region codes supported by the browser's `Intl.DisplayNames`; it is not restricted to a 45-country list.
- After an issuing country is selected, the selector adds country-specific examples relevant to that issuer.
- Categories include visitor/tourism, business, employment, study, transit, family/dependant, temporary residence, permanent residence/Green Card, investor/entrepreneur, digital nomad, working holiday, medical, humanitarian/refugee, crew/seafarer, re-entry and other classes.
- US Green Card, Canada PR Card, UK ILR and equivalent permanent-residence classes are selectable. The global "Permanent Residence Card / Permit / Green Card (any country)" option supports countries that use a different legal name.
- Each document entry has its own status, issue/expiry dates, entry count, entries permitted/used and prior-use flag. Status options include unknown, valid, pending, expired, refused, suspended, revoked and lost/stolen.
- These are traveler-entered document classifications, not legal determinations. A named visa class is not proof of eligibility or validity for a particular destination.

## Airline directory
- Public Worker route: `GET /api/aviation/airlines`; optional `?search=` filters by airline name, IATA/ICAO designator, country or callsign.
- Upstream: staticdata.dev airline dataset, derived from OpenFlights; 1,189 records in the published snapshot, with active flag and valid IATA or ICAO designator.
- Licence: Open Database License (ODbL) 1.0. Attribution is displayed in the app and API response; derived database use must comply with ODbL share-alike terms.
- This is a community reference, not an official IATA/ICAO registry. The upstream documentation notes that its base dataset is a historical OpenFlights snapshot and may lag mergers, rebrands, suspensions and code reassignment. Confirm critical carrier details with IATA or the airline.
- The airline dropdown is populated from the full active directory; the search box filters the list. Selecting a carrier triggers a schedule lookup for the chosen destination airport and date.

## Flight-number schedule limitation
The airline directory and a flight schedule are different datasets. A list of carrier names and IATA/ICAO codes cannot establish every flight number, airport pair, operating date or seasonal timetable.

The Worker route `GET /api/aviation/airport-arrivals` now contains a guarded FlightAware AeroAPI scheduled-arrivals adapter. The UI sequence is airline dropdown → destination airport → travel date → scheduled flight-number dropdown. Results are filtered by carrier and destination airport; the adapter requests one result page, normalizes and rechecks the carrier/airport match, and never fabricates flight numbers.

**The FlightAware adapter is disabled by default.** It requires both Worker secrets:
- `FLIGHTAWARE_API_KEY`
- `FLIGHTAWARE_COMMERCIAL_LICENSE_CONFIRMED=true`

The second flag must only be set after FLYSMARTGLOBAL has obtained a FlightAware Standard or Premium licence that explicitly permits the intended consumer-app display. Personal/free API access is not sufficient. FlightAware's published Standard tier lists a USD 100 monthly minimum plus usage fees; Premium lists a USD 1,000 monthly minimum. Usage fees are charged per result set (up to 15 records), so a strict request/page limit and caching are in place, but the provider does not offer a hard monthly spend cap. Do not enable this adapter unless the owner has approved the commercial licence and billing.

FlightAware's scheduled-arrivals endpoint is constrained by its date-window rules; this integration requests one local calendar day at a time and currently permits today and tomorrow only. A schedule for dates farther in the future cannot be fabricated or guaranteed through this endpoint. The provider must be replaced or supplemented by a licensed timetable/schedules product if FLYSMARTGLOBAL requires long-range seasonal schedules or a complete network-wide list of every flight number for each airline.

FlightByte Free supports lookup of a flight the traveler already knows (120 lookups/month and 3 watched flights/month according to its published plan), but it is not a global airport-board/schedule enumeration API. It remains separate for known-flight status lookups, server-side via the `FLIGHTBYTE_API_KEY` Worker secret.

OAG's publicly posted evaluation licence limits the no-charge evaluation period to internal evaluation/testing and prohibits redistribution/incorporation into third-party applications under that trial agreement. Therefore the OAG trial is not used for the public traveler dropdown.
## Sources
- https://staticdata.dev/datasets/airlines/
- https://flightbyte.dev/docs
- https://flightbyte.dev/free-flight-api
- https://www.oag.com/flight-info-api-evaluation-license-agreement
- https://www.flightaware.com/commercial/aeroapi/
- https://www.flightaware.com/commercial/aeroapi/AeroAPI_Standard_License_Mar2025.pdf
