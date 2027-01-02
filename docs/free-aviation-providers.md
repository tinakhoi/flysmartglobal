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

## OAG Flight Info API v2 — restricted Admin integration

- Endpoint: `https://api.oag.com/flight-instances`; requests use the documented `Subscription-Key` header and `version=v2`.
- Worker secret: `OAG_SUBSCRIPTION_KEY`. The key is never sent to the browser or written to logs.
- Internal endpoint: `GET /api/aviation/oag-flights`; requires an authenticated `admin` or `super_admin` session and is rate-limited before calling OAG.
- Public endpoint: `GET /api/aviation/airport-arrivals`; OAG is not used for public responses unless both `OAG_PUBLIC_REDISTRIBUTION_APPROVED=true` and a non-empty `OAG_PUBLIC_REDISTRIBUTION_LICENSE_ID` are configured after contract/legal approval. Credentials alone do not grant redistribution rights.
- Current staging verification: the secret was uploaded successfully, but OAG returned upstream HTTP 401. This means the configured key is rejected for Flight Info API v2 or the required product subscription/permission is not active. The Worker reports this without exposing the key. Do not mark OAG live-ready until an authenticated Admin staging smoke returns real OAG data.
- OAG's Developer Portal documents that each request requires a valid subscription key in the `Subscription-Key` header. A trial/full subscription to the Flight Info API must be requested/activated separately; a portal account or a subscription to a different OAG dataset is not proof of Flight Info access.
- Do not enable public redistribution, store/re-publish raw records, or purchase a paid plan until the exact OAG terms, plan limits and permitted use are reviewed and approved by the project owner.
- References: [OAG Flight Info API v2](https://developers.oag.com/apis/flight-info-v2), [Requesting a trial](https://knowledge.oag.com/docs/flight-info-api-requesting-a-trial), [Requesting a subscription](https://knowledge.oag.com/docs/flight-info-api-requesting-a-subscription).

## Explicitly disabled

- Aviationstack: paid/non-commercial free tier is not called.
- FlightAware public fallback: disabled unless its commercial licence is explicitly confirmed.
- Public OAG schedules: disabled until explicit redistribution approval; traveler flows must not infer flight numbers or schedule times.

## Security and quota handling

- Provider keys are Worker secrets only.
- Requests are validated and rate-limited before reaching the upstream provider.
- Provider responses are cached briefly; no user passport or visa data is sent to aviation providers.
- Free quota exhaustion returns a clear status; no automatic paid fallback, overage or credit purchase is enabled.
