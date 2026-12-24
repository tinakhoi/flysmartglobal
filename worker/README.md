# FLYSMARTGLOBAL backend

Cloudflare Worker API + D1 schema for authenticated accounts, cross-device trips, admin controls and partner-postback ingestion.

## Included
- Password-based account registration/login (PBKDF2-SHA-256, 210,000 iterations); HttpOnly Secure SameSite=Lax session cookie.
- User-owned My Trips CRUD in D1; records are isolated by authenticated user ID.
- Safe Trip: registered-account invitations, mutual trusted contacts, explicit GPS opt-in, live location updates, and immediate stop/revocation.
- First-admin bootstrap guarded by a one-time secret; role promotion is Super Admin only.
- Admin overview based on records actually received by the API.
- Idempotency protection for partner event IDs (provider + event ID).
- Audit records for bootstrap and role changes.

## Cloudflare Pages production binding (same-origin API)

The repository includes `functions/api/[[path]].js`, which forwards same-origin `/api/*` requests to the Worker handler. For the website to use this bridge, configure the **Pages project** as well as D1:

1. In Cloudflare Dashboard, open **Workers & Pages → flysmartglobal → Settings → Functions**.
2. Add a D1 database binding named exactly `DB`, selecting the `flysmartglobal` database.
3. Under **Settings → Variables and Secrets**, add:
   - `SITE_ORIGIN` = `https://flysmartglobal.pages.dev`
   - `SESSION_SECRET` = a randomly generated secret with at least 32 random bytes (secret)
   - `ADMIN_BOOTSTRAP_SECRET` = a separate one-time random secret (secret; remove after bootstrap)
   - `AFFILIATE_INGEST_SECRET` = a separate secret only if partner postbacks are enabled
   - `AFFILIATE_ALLOWED_PROVIDERS` = comma-separated exact provider identifiers approved for ingestion; the endpoint fails closed when this allowlist is absent
   - `TRAVELPAYOUTS_API_TOKEN` = optional secret for the cached fare calendar
   - `METNO_USER_AGENT` = identifying application string with contact details required by MET Norway (secret/config value; do not leave blank if the weather proxy is enabled)
4. Apply D1 migrations `0001` through `0015` to the same database before using account, Safe Trip, legal-source, affiliate attribution or campaign/country reporting endpoints.
5. Redeploy the Pages project after adding bindings and variables. Check `/api/health`; an `ok:true` response confirms the API handler is configured, but does not by itself prove every migration or feature works.

The Pages bridge handles browser API requests. The separate Worker deployment described below is still required for the six-hour scheduled legal-source monitor. Configure its D1 binding and secrets to the same database and values, then deploy it. Do not expose any secret in browser JavaScript or send secrets in chat.

## Required setup before deployment
1. Create a Cloudflare D1 database named `flysmartglobal`.
2. Replace `database_id` in `wrangler.toml` with the real D1 database ID.
3. Run `npx wrangler d1 migrations apply flysmartglobal --remote` from this directory after setting up Wrangler authentication.
4. Set secrets:
   - `SESSION_SECRET`: long random secret (at least 32 random bytes).
   - `ADMIN_BOOTSTRAP_SECRET`: long random one-time bootstrap secret.
   - `AFFILIATE_INGEST_SECRET`: separate secret shared only with trusted postback senders.
5. Set `SITE_ORIGIN` to the exact production website origin.
6. Deploy with `npx wrangler deploy`.
7. Route the website's same-origin `/api/*` requests to this Worker (or provide a same-site API route); the Safe Trip browser code uses `/api` and credentialed requests. Do not use a public cross-site `workers.dev` URL for the session cookie unless a same-site custom domain and cookie/CORS configuration are deliberately set up.
8. Call `POST /api/admin/bootstrap` once with header `X-FSG-CSRF: <ADMIN_BOOTSTRAP_SECRET>` and JSON `{"email":"...","password":"at-least-16-characters" }`. Then remove the bootstrap secret using `npx wrangler secret delete ADMIN_BOOTSTRAP_SECRET`.
9. Configure the website to call the Worker using credentialed requests. Do not expose any secret in browser JavaScript.

## Endpoints
- `GET /api/health`
- `GET /api/weather/forecast?lat=...&lon=...` (public, rate-limited, edge-cached MET Norway proxy; requires `METNO_USER_AGENT`)
- `POST /api/affiliate/click` (privacy-minimal click event; migration 0010 adds coarse country and UTM campaign fields)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST /api/trips`, `PUT/DELETE /api/trips/:id`
- `GET /api/safe-trip/contacts`, `POST /api/safe-trip/invite`, `POST /api/safe-trip/contacts/:id/accept`, `DELETE /api/safe-trip/contacts/:id`
- `POST /api/safe-trip/share/start`, `POST /api/safe-trip/share/location`, `POST /api/safe-trip/share/stop`, `GET /api/safe-trip/shares`
- `GET /api/admin/overview`, `GET /api/admin/users`, `POST /api/admin/users/role`
- `POST /api/partner/postback` (server-to-server only; requires a secret and an explicit approved-provider allowlist; accepts only normalized event fields and known commission states)

## Important production notes
- Safe Trip is opt-in and shares only with accepted contacts. The page must remain open and browser geolocation permission must remain available; browser GPS may pause in the background or when the screen is locked. It is not an emergency dispatch service. Removing a trusted contact revokes both reciprocal connection records, so that contact loses access to active location shares.
- Registration currently creates ordinary `user` accounts. There is no email verification, password reset or MFA yet; add an email delivery provider and abuse controls before opening public registration broadly.
- Restrict bootstrap to initial setup, then delete the bootstrap secret.
- Partner reporting is real only after each affiliate network is configured to send verified postbacks/API imports. This endpoint does not fabricate bookings or commissions and is not a substitute for partner reconciliation.
- Currency display must remain informational. Never rewrite supplier checkout amounts, provider prices, or affiliate deep-link parameters. Keep provider amount/currency as the source of truth.
- Worker API is a separate deployment; this repository change alone does not create the D1 database, secrets, DNS route, or deploy the Worker.


## Commercial-core migration 0010 and weather proxy
Migration `0010_affiliate_click_attribution.sql` adds sanitized campaign/source/medium labels and a coarse Cloudflare country code to affiliate click events. It does not persist raw IP addresses in affiliate click rows. Abuse throttling separately stores a secret-keyed HMAC derived from the Cloudflare connecting-IP header in `auth_attempts`; this is pseudonymous IP-derived data and should be disclosed as such. The FSG-generated click ID remains internal and is not a partner SubID. Apply the migration before deploying the matching Worker/Pages code; otherwise the click endpoint returns a storage-not-ready error instead of silently treating the failure as a duplicate.

The MET Norway weather endpoint is proxied through `/api/weather/forecast` so the server can send the required identifying `User-Agent`. Configure `METNO_USER_AGENT` with the FLYSMARTGLOBAL app name and a monitored contact detail in Cloudflare. The endpoint rate-limits cache misses and caches the forecast for three hours. If provider identification is missing or the upstream fails, the API returns an unavailable error; it never invents forecast data.


## Partner Hub, Customer Support and price alerts
- Partner Hub schema is applied in ordered migrations `0011_partner_hub.sql` through `0015_email_send_quota.sql`; the attribution migration `0010_affiliate_click_attribution.sql` remains first.
- `0012_flight_price_alerts.sql` stores account-scoped alerts; `0013_partner_onboarding.sql` adds verification and review fields; `0014_support_center.sql` adds support tickets; `0015_email_send_quota.sql` enforces the shared daily email cap.
- Partner onboarding and listings are not proof of a live commercial partnership. Conversions and commissions require verified provider postbacks/imports and reconciliation; no payout or payment execution is enabled by these tables.
- The public contact form stores tickets in D1. Email requires a verified Resend sender and private configuration; never place support recipient addresses or secrets in public code.
