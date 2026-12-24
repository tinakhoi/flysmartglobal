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

The repository includes `functions/api/[[path]].js`, which forwards same-origin `/api/*` requests to the Worker handler. The scheduled Worker must use the same D1 database and relevant secrets as the Pages API. For the website to use this bridge, configure the **Pages project** as well as D1:

1. In Cloudflare Dashboard, open **Workers & Pages → flysmartglobal → Settings → Functions**.
2. Add a D1 database binding named exactly `DB`, selecting the `flysmartglobal` database.
3. Under **Settings → Variables and Secrets**, add:
   - `SITE_ORIGIN` = `https://flysmartglobal.pages.dev`
   - `SESSION_SECRET` = a randomly generated secret with at least 32 random bytes (secret)
   - `ADMIN_BOOTSTRAP_SECRET` = a separate one-time random secret (secret; remove after bootstrap)
   - `AFFILIATE_INGEST_SECRET` = a separate secret only if partner postbacks are enabled
   - `TRAVELPAYOUTS_API_TOKEN` = optional secret for cached fare calendar and scheduled flight-price checks
   - `RESEND_API_KEY` = optional Resend API key for price-alert email delivery (secret)
   - `FSG_ALERT_FROM_EMAIL` = verified sender address configured in Resend (variable)
   - `PARTNER_POSTBACK_ROOT` = strong random secret for signed direct-partner postbacks (secret)
4. Apply D1 migrations `0001` through `0014` to the same database before using account, Safe Trip, legal-source, affiliate analytics, Partner Hub or flight price-alert endpoints.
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
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST /api/trips`, `PUT/DELETE /api/trips/:id`
- `GET /api/safe-trip/contacts`, `POST /api/safe-trip/invite`, `POST /api/safe-trip/contacts/:id/accept`, `DELETE /api/safe-trip/contacts/:id`
- `POST /api/safe-trip/share/start`, `POST /api/safe-trip/share/location`, `POST /api/safe-trip/share/stop`, `GET /api/safe-trip/shares`
- `GET /api/admin/overview`, `GET /api/admin/users`, `POST /api/admin/users/role`
- `POST /api/partner/postback` (server-to-server only)

## Important production notes
- Safe Trip is opt-in and shares only with accepted contacts. The page must remain open and browser geolocation permission must remain available; browser GPS may pause in the background or when the screen is locked. It is not an emergency dispatch service.
- Registration currently creates ordinary `user` accounts. There is no email verification, password reset or MFA yet; add an email delivery provider and abuse controls before opening public registration broadly.
- Restrict bootstrap to initial setup, then delete the bootstrap secret.
- Partner reporting is real only after each affiliate network is configured to send verified postbacks/API imports. This endpoint does not fabricate bookings or commissions and is not a substitute for partner reconciliation.
- Currency display must remain informational. Never rewrite supplier checkout amounts, provider prices, or affiliate deep-link parameters. Keep provider amount/currency as the source of truth.
- Worker API is a separate deployment; this repository change alone does not create the D1 database, secrets, DNS route, or deploy the Worker.


## Flight discovery and price alerts

- `GET /api/flights/price-calendar` reads Travelpayouts Aviasales month-matrix data. The documented response shape is `data: [...]`; the API also tolerates a `prices: [...]` compatibility shape. Results are cached partner fares, not guaranteed live quotes.
- `GET/POST /api/flights/price-alerts` and `DELETE /api/flights/price-alerts/:id` require a signed-in account and are scoped to that account.
- Migration `0011_flight_price_alerts.sql` must be applied before using the alert endpoints.
- The six-hour scheduled Worker checks alerts only when `TRAVELPAYOUTS_API_TOKEN` is configured. Email additionally requires `RESEND_API_KEY` and a verified `FSG_ALERT_FROM_EMAIL` sender in Resend.
- Configure the same `TRAVELPAYOUTS_API_TOKEN` in both the Pages Functions environment (for the interactive calendar) and scheduled Worker environment (for alerts). Configure email secrets only on the scheduled Worker unless the Pages API needs to report readiness.
- Never ask a user to paste API keys into chat. Add secrets in Cloudflare Dashboard → Workers & Pages → the relevant Pages/Worker project → Settings → Variables and Secrets.
- Multi-city route builder currently organizes a multi-stop itinerary for the AI planner. It does not create a single multi-city ticket or booking.

## Contact Center configuration
Set these as private Cloudflare secrets/variables (never commit values):
- FSG_SUPPORT_ADMIN_EMAIL: internal support notification recipient supplied by the operator.
- RESEND_API_KEY: Resend API key.
- FSG_SUPPORT_FROM_EMAIL: verified sender address/domain in Resend.
Apply migration 0013_support_center.sql to the D1 database bound to Pages Functions and the standalone Worker. The Admin Support Dashboard is /admin-support/ and requires an existing admin/super_admin session. The public form is /contact/. Email delivery is optional until Resend is configured; database ticket creation is independent of email delivery.

## Contact Center release checklist
- Configure FSG_SUPPORT_ADMIN_EMAIL, RESEND_API_KEY and FSG_SUPPORT_FROM_EMAIL as private Cloudflare secrets/variables in both Pages Functions and the standalone Worker if both runtimes serve the API. Never commit actual values.
- The owner-provided internal recipient must remain server-side only. Do not add it to frontend HTML, JavaScript, source maps, public API responses, logs or public documentation.
- Apply migration 0013_support_center.sql to the correct D1 database only after a backup and staging validation. Pages Functions and Worker must bind the same D1 database.
- Verify Resend sender domain, test both customer confirmation and internal notification, and check provider delivery/bounce events. API acceptance alone is not final delivery.
- Contact page translations are interface translations; obtain native-language review. Legal/privacy text requires qualified counsel.


## Free-tier transactional email guard

All platform email paths use `src/email.js`, which reserves each send against the D1 daily quota before calling Resend. Migration `0014_email_send_quota.sql` is required; if the table is missing, email sending fails closed. The FLYSMARTGLOBAL application cap is 70 attempts per UTC day across Partner Hub, Customer Support and flight alerts. See `docs/FREE_EMAIL_GUARDRAILS.md` for the provider Free-plan limit, safety margin and no-paid-overage policy. Do not configure billing or enable overages.
