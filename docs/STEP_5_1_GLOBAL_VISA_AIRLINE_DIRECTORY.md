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

The existing Worker route `GET /api/aviation/airport-arrivals` intentionally returns `SCHEDULE_PROVIDER_NOT_CONFIGURED` until FLYSMARTGLOBAL has a schedule provider whose licence explicitly permits commercial display/use. It must not fabricate flight numbers.

FlightByte Free supports lookup of a flight the traveler already knows (120 lookups/month and 3 watched flights/month according to its published plan), but it is not a global airport-board/schedule enumeration API. It is used only for known-flight status lookups, server-side via the `FLIGHTBYTE_API_KEY` Worker secret.

OAG's publicly posted evaluation licence limits the no-charge evaluation period to internal evaluation/testing and prohibits redistribution/incorporation into third-party applications under that trial agreement. Therefore the OAG trial is not wired into the public traveler dropdown. Do not add an OAG key to production until the applicable subscription and written commercial display rights are confirmed.

To enable real flight-number dropdown results, configure a schedule provider with commercial rights to display schedule results, airport arrivals/departures by date, airline filtering, pagination and documented caching/rate limits. Store the API credential only as a Cloudflare Worker Secret.
## Sources
- https://staticdata.dev/datasets/airlines/
- https://flightbyte.dev/docs
- https://flightbyte.dev/free-flight-api
- https://www.oag.com/flight-info-api-evaluation-license-agreement
