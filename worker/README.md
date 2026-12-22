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
