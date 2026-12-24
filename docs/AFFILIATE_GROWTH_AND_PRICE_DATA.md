# FLYSMARTGLOBAL affiliate growth and fare-data integration

## Verified partner links already in the project

The site may label a partner **Available** only when FSG has a partner-issued tracking URL and the redirect has been tested. Existing configured tracking links include Aviasales/Travelpayouts flight search, KKday, Klook, Tiqets, Localrent, Kiwitaxi and Airalo. This is a code inventory, not proof of live conversion attribution; partner dashboards remain authoritative.


## International affiliate expansion registry

The Affiliate & Currency Partner Center groups travel partners into dedicated car-rental, ride-service, airport-transfer, travel-insurance and things-to-do sections in English, Spanish and Vietnamese.

The following requested programmes are currently **application-only**. Their public programme pages are not FSG tracking links and must never be treated as an activated integration:

- Car rental: DiscoverCars, EconomyBookings.
- Ride services: Uber Affiliate Program.
- Airport transfers: Welcome Pickups, Mozio, Airport Transfer Portal.
- Travel insurance: World Nomads, WorldTrips, IMG, IATI.
- Things to do: GetYourGuide, Viator.

Existing FSG tracking URLs remain in place for Localrent, Kiwitaxi, Klook, KKday and Tiqets. Do not replace them or create duplicate publisher accounts before checking the owner's existing dashboards.

**Travelpayouts account check is owner-gated:** FSG's existing Travelpayouts account must be checked for DiscoverCars and EconomyBookings offers before any direct programme application. Repository code cannot inspect a private Travelpayouts dashboard; no offer is marked approved or active based on a public programme page.

Uber availability must be confirmed by Uber for FSG's publisher profile and target markets. Insurance promotion must be limited to products whose customer-residence, nationality, destination and policy eligibility are confirmed by the insurer. FSG must not describe its insurance area as a global multi-provider quote comparison until comparable live quotes from multiple providers are actually connected.

For each new programme, the owner must complete account registration, accept the partner's terms, receive the FSG-owned publisher/affiliate ID and tracking URL, and provide approved API/widget credentials where applicable. Only then may a developer configure the partner-specific URL or integration. Store secrets in the approved server-side secret manager; never commit credentials or use a developer-owned affiliate account.

Partner status must distinguish: application page available; application submitted; partner approved; FSG tracking URL configured; redirect tested; booking/conversion reporting connected. Only the last relevant verified states may be described as active.

## Hotel and insurance pipeline

The Partner Center now lists the following as **Partner Integration** (application only; no FSG-specific tracked hotel/insurance URL is active yet):

- Hotels: Agoda, Booking.com, Hotels.com and Trip.com.
- Travel insurance: VisitorsCoverage, SafetyWing and InsureMyTrip.

After each approval, add the unique FSG tracking URL supplied by that partner/network, test the redirect and attribution, then change the status. Do not copy public example URLs, generic programme pages or another publisher's tracking links into production.

## Money & Payments affiliate expansion

The shared affiliate-link registry now accepts these categories: money, atm, remittance, crypto and financial, in addition to existing travel categories. The affiliate admin form exposes the same category choices. Migration `0024_expand_affiliate_categories_and_seed_links.sql` seeds the six known FSG-issued Travelpayouts short links (Klook, KKday, Tiqets, Localrent, Kiwitaxi and Airalo) as **pending**, not publicly redirectable, until an administrator re-tests each destination and attribution.

Money & Payments provider discovery must not be confused with an FSG affiliate link:
- Wise, Xe, Remitly, WorldRemit and Western Union may be investigated through their official partner/affiliate application routes where offered; acceptance and eligible country corridors must be confirmed.
- MoneyGram and Walmart Money Services are not assumed to provide an affiliate programme or an FSG tracking URL. Use official service/locator links for information only until a written referral agreement or approved publisher programme exists.
- ATM network/operator directory data is a data/API licence, not automatically an affiliate programme. Visa/ATM locator access and commercial display rights require separate approval.
- Crypto ATM and cash-out providers require separate data redistribution rights and explicit evidence of Buy versus Sell-for-Cash capability. Do not create a referral URL or claim a cash-out partner without provider approval.
- Currency conversion reference APIs are data sources, not affiliate programmes. Keep indicative rates separate from executable transfer/exchange quotes.

No partner link may be marked verified until its FSG-owned tracking URL is checked, its destination is safe, eligible market/product terms are recorded and a click test succeeds. A click test does not prove booking conversion or commission payment. Provider dashboards/postbacks remain the source of truth for conversions and payouts.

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
