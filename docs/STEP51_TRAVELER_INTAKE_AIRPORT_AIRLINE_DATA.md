# Step 5.1 — Traveler intake: visa documents, airports and airline data

## Traveler workflow

The pre-booking check and the Global Visa & Immigration page must share the same profile model:
- passport nationality, alternate nationality, passport type and expiry;
- legal residence;
- destination country and destination airport (country first, then airport name, city and IATA code);
- every transit country and airport (country first, then airport name, city and IATA code), airside/landside and itinerary complications;
- purpose, travel date and stay duration;
- multiple third-country visas, residence permits and permanent-residence documents, each with issuer, type, category, issue/expiry dates, current status, single/multiple-entry permission, total entries permitted when limited, entries already used, calculated remaining validity on the planned departure date and whether it has been used to enter the issuing country;
- airline code and optional flight number.

The API accepts up to 10 third-country documents and 12 transit legs. Sensitive document numbers and images must never be requested or persisted.

## Aviation reference data and limitations

Airport picker currently consumes the public OurAirports CSV and includes records in the supported airport/heliport/seaplane facility types that have either an IATA or ICAO code. The country-first lists show both identifiers where available; an ICAO-only airport remains selectable for itinerary context, but date-specific schedule lookup is enabled only when an IATA code is available. This is a useful public reference dataset, not an official IATA location database and not a guarantee that every operational airport or code is present. Verify codes against authoritative IATA/ICAO references before operational or legal reliance.

The airline picker starts with the community-maintained OpenFlights airlines.dat active-carrier records with IATA or ICAO designators. It is a discovery/reference list, not an official complete daily airline-code feed. Both traveler forms now also provide on-demand search through the Aviationstack `/airlines` endpoint; the Worker keeps `AVIATIONSTACK_API_KEY` server-side and merges returned carrier names/codes into the dropdown. This global search remains explicitly unavailable until a commercially licensed provider plan and key are configured. ICAO identifies its API Data Service as the official source for ICAO airline designators (DOC 8585) and airport location indicators (DOC 7910); API/data downloads require an API key. IATA's Airline Coding Database states it covers over 1,100 records and is updated daily.

The traveler forms now expose a date-specific scheduled-flight selector. It queries the destination airport's scheduled arrivals for the selected travel date, then filters those records by the selected airline. The Cloudflare Worker uses the Aviationstack `/timetable` endpoint for the current date and `/flightsFuture` for future dates; it never exposes the API key to the browser and returns no fabricated flight numbers. The selector remains explicitly unavailable until the `AVIATIONSTACK_API_KEY` Worker secret is configured with a plan that includes schedule/future-flight access and commercial use. Aviationstack's published plan matrix places future schedules on paid commercial tiers; its free tier is non-commercial and does not include future schedules. A production integration therefore requires a paid commercial plan or another appropriately licensed schedule source and credentials.

The selector shows flights arriving at the chosen destination airport on the selected date for the selected carrier. It is not a global list of every flight operated by that airline, does not prove the carrier will board the traveler, and does not replace a booked itinerary or airline confirmation. The selected flight number is passed to the separate boarding-readiness check.

Aviationstack currently lists its Basic plan at US$49.99/month (US$44.99/month on annual billing), with 10,000 monthly requests, commercial use, flight schedules and future-flight access. Its timetable and future-flight endpoints are limited to one request every 10 seconds on paid plans. The Worker applies a provider-wide 10-second gate and caches successful schedule responses for five minutes. The Free plan is explicitly non-commercial and does not include future-flight schedules, so it is not suitable for FLYSMARTGLOBAL's commercial use. See [official pricing](https://aviationstack.com/pricing) and [official FAQ](https://aviationstack.com/faq). The paid plan and `AVIATIONSTACK_API_KEY` have not been purchased/configured by this change.

## Fail-closed rules

- Airline boarding readiness is separate from destination visa eligibility and border entry readiness.
- An airline code or manually entered flight number is traveler context, not proof that the carrier has approved boarding.
- Missing/unverified carrier requirements remain NOT_CHECKED / NOT_YET_VERIFIED.
- A community dataset or search result is not legal evidence.
- Missing airport, airline or schedule data must be visibly described; never silently substitute a guessed code or flight number.

## Sources

- OurAirports data: https://ourairports.com/data/
- ICAO API Data Service: https://www.icao.int/api-data-service
- IATA Airline Coding Database: https://www.iata.org/en/publications/manuals/airline-airport-location-coding-databases/airline-coding-database/
- OAG Schedules API: https://developers.oag.com/apis/schedules
- SITA Flight Schedule API: https://www.developer.aero/api-catalog/flight-schedule-overview
- OpenFlights airline data: https://github.com/jpatokal/openflights/blob/master/data/airlines.dat
