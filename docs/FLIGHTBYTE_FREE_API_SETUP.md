# FlightByte Free API setup

FLYSMARTGLOBAL can use FlightByte for a lookup of a flight number that the traveler already knows. The integration is optional and fails closed when the key is not configured.

## Free-plan limits and permitted use

According to FlightByte's published pricing and terms (checked 26 December 2026), the Free plan is $0/month, allows 120 flight lookups and 3 watched flights per month, has a 30 requests/minute limit, and permits commercial use. The Free plan stops at its limits; it does not automatically switch to a paid plan.

- Pricing: https://flightbyte.dev/pricing
- Free-plan details: https://flightbyte.dev/free-flight-api
- API key and quota documentation: https://flightbyte.dev/docs/authentication
- Terms: https://flightbyte.dev/terms

FlightByte states that flight data may be delayed, incomplete or incorrect. Do not use it as the sole basis for safety-critical or legal decisions.

## What this integration does — and does not do

- It looks up a known carrier + flight number + date, with an optional origin airport.
- It can return live status, estimated/actual times, gates or other fields supplied by FlightByte.
- It does **not** provide a complete airport departure/arrival board or a full future schedule.
- It does **not** replace the airline directory. The local CC0 reference file currently covers 86 major carriers and is not exhaustive.
- A missing record is not proof that a flight does not exist.

## Add the key without exposing it

1. Create a FlightByte account and select the **Free** plan. The provider says a free key is available without a payment card.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Name the production secret exactly `FLIGHTBYTE_API_KEY` and paste the key into the secret value. Never put it in source code, a commit, a public issue, or this chat.
4. To use a separate staging key, add another secret named `STAGING_FLIGHTBYTE_API_KEY`. This is optional.
5. After adding a secret, run the GitHub Actions workflow **Deploy FLYSMARTGLOBAL API** on `main` with deployment enabled, or merge a subsequent Worker change. The deployment workflow syncs the secret to the Cloudflare Worker.
6. Check `/api/health`: `flightStatusLookup` becomes `true` when the Worker receives the key.

The Worker keeps the key server-side and sends it in the provider's `x-api-key` header. The browser never receives the secret.

## Current limitation

The live flight-status lookup is separate from date-specific scheduled arrivals. FlightByte's published API description says it has no airport departures/arrivals board. FLYSMARTGLOBAL will continue to show scheduled flight numbers as unavailable until a separate provider with suitable commercial-use terms is configured. No schedule or flight number is fabricated.
