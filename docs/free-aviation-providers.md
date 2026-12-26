# FLYSMARTGLOBAL free aviation providers

This implementation uses only sources with published free/commercial-use terms and preserves attribution.

## Airport directory — FreeAirportDB / OurAirports

- API: https://api.freeairportdb.com/v1/airports
- No API key.
- 1,000 upstream requests/hour per IP; 100 records per page.
- Data licence: CC-BY-4.0. The visible attribution is rendered beside the destination airport selector.
- The data is community-maintained and is not an authoritative IATA certification feed.
- Worker endpoint: GET /api/aviation/airports?country=US&offset=0
- The browser loads all pages for the selected country and caches them in memory for the current page session.

## Flight status — FlightByte Free

- API: https://api.flightbyte.dev/v1/flights/{carrier}/{flightNumber}/{localDepartureDate}
- Free plan: 120 lookups/month, 3 watched flights/month, 30 requests/minute; provider states commercial use is allowed.
- This implementation performs single-flight lookups only. It does not create watched-flight subscriptions or webhook alerts yet.
- A lookup is not a schedule search: the traveller must already know the airline, flight number and departure date. Records cover only a short live window around the travel date.
- The free key is not committed to GitHub or exposed to browsers.
- Production API requests execute through the Cloudflare Pages Function in `functions/api/[[path]].js`. Add `FLIGHTBYTE_API_KEY` as a **Production secret** in Cloudflare Dashboard → Workers & Pages → Pages → `flysmartglobal` → Settings → Variables and Secrets. Do not place it in browser code or GitHub.
- Pages Preview requests proxy to the separate staging Worker; a preview key, if needed, must be configured as a secret on that staging Worker, not the production Pages secret.
- Do not configure a paid plan or prepaid credits. The Worker adapter maps HTTP 402 and 429 to explicit no-paid-use states.
- Worker endpoint: GET /api/aviation/flight-status?carrier=AA&flightNumber=123&date=2027-01-15

## Explicitly disabled

- Aviationstack: paid/non-commercial free tier is not called.
- Airport-arrivals / global future schedules: unavailable; do not invent flight numbers.
- OAG: not connected. Its current terms allow commercial use subject to plan limits but prohibit raw-data resale/redistribution and impose storage/use restrictions. Do not expose OAG records in this consumer-facing product without a specific compliant design and confirmation of plan entitlements.

## Security and quota handling

- Provider keys are Worker secrets only.
- Requests are validated and rate-limited before reaching the upstream provider.
- Provider responses are cached briefly; no user passport or visa data is sent to aviation providers.
- Free quota exhaustion returns a clear status; no automatic paid fallback, overage or credit purchase is enabled.
