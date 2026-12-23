# FLYSMARTGLOBAL affiliate growth and fare-data integration

## Verified partner links already in the project

The site may label a partner **Available** only when FSG has a partner-issued tracking URL and the redirect has been tested. Existing configured tracking links include Aviasales/Travelpayouts flight search, KKday, Klook, Tiqets, Localrent, Kiwitaxi and Airalo. This is a code inventory, not proof of live conversion attribution; partner dashboards remain authoritative.

## Hotel and insurance pipeline

The Partner Center now lists the following as **Partner Integration** (application only; no FSG-specific tracked hotel/insurance URL is active yet):

- Hotels: Agoda, Booking.com, Hotels.com and Trip.com.
- Travel insurance: VisitorsCoverage, SafetyWing and InsureMyTrip.

After each approval, add the unique FSG tracking URL supplied by that partner/network, test the redirect and attribution, then change the status. Do not copy public example URLs, generic programme pages or another publisher's tracking links into production.

## Flexible-date fare calendar

A same-origin endpoint `GET /api/flights/price-calendar` proxies the Aviasales/Travelpayouts Data API month-matrix method. It accepts IATA origin/destination, month, currency (USD/MXN/EUR/VND) and market (US/MX/ES/VN). The browser never receives the affiliate API token.

Configure this Cloudflare secret on the Pages Functions project (or the Worker if deployed separately):

- `TRAVELPAYOUTS_API_TOKEN`: the account's own API token from Travelpayouts Profile.

The endpoint requests affiliate-attributable data (`show_to_affiliates=true`) and labels the results as cached fare data. Travelpayouts documents cached prices and method-specific data age; the results are not guaranteed live inventory or a bookable quote. The user must confirm final price with the provider.

## Price alerts

Automatic alerts are not enabled by the fare calendar alone. Production alerts still require:
1. A D1 table for opt-in alert subscriptions and last observed fare.
2. A scheduled Cloudflare Worker/Pages-compatible job to poll within API limits and update alert state.
3. A verified outbound email or push provider, sender/domain setup, unsubscribe handling and notification consent.
4. Rate limiting, duplicate suppression, expiration and deletion controls.

Do not label alerts **Available** until all four are implemented and tested end-to-end.

## AI itinerary planner

The current planner calls the Pages Function `/api/chat` and requires `GEMINI_API_KEY`. It uses the traveler's entered route, dates, duration, travelers, interests and budget. AI output is planning guidance, not live supplier availability or a confirmed booking. Budget calculations use user-entered costs; any generated cost ranges must remain clearly estimates.

## Trust and legal identity

Do not invent a registered company name, registration number, physical address, phone number, support email or licensing claim. Before publishing company identity details, the owner must supply verified information. Keep affiliate disclosure, provider responsibility for bookings/payments/refunds, privacy, cookies, terms and contact channels accessible in EN/ES/VI.

## Status vocabulary

- **Available** — working feature and verified FSG integration.
- **Coming Soon** — feature is not usable yet; no working integration is implied.
- **Partner Integration** — partner application/approval or FSG tracking setup is pending.

A visible feature label must describe actual production behavior, not code presence alone.
