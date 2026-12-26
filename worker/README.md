# FLYSMARTGLOBAL backend

Cloudflare Worker API + D1 schema for authenticated accounts, cross-device trips, admin controls, server-side partner applications, partner-postback ingestion and opt-in flight price alerts.

## Included
- Password-based account registration/login (PBKDF2-SHA-256, 210,000 iterations); HttpOnly Secure SameSite=Lax session cookie.
- User-owned My Trips CRUD in D1; records are isolated by authenticated user ID.
- Safe Trip: registered-account invitations, mutual trusted contacts, explicit GPS opt-in, live location updates, and immediate stop/revocation.
- First-admin bootstrap guarded by a one-time secret; role promotion is Super Admin only.
- Admin overview based on records actually received by the API.
- Partner applications stored in D1 with consent, rate limiting, duplicate-email protection, honeypot handling and admin-only review states.
- Idempotency protection for partner event IDs (provider + event ID).
- Account-owned flight price alerts with explicit email consent, 30-day expiry, cancellation, scheduled cached-fare polling, one-time notification and duplicate-send idempotency.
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
   - `TRAVELPAYOUTS_API_TOKEN` = optional secret for the cached fare calendar and scheduled price alerts
   - `RESEND_API_KEY` = Resend API key for opted-in alert email delivery
   - `RESEND_FROM` = sender address on a domain verified in Resend (configure as a GitHub Actions secret; never guess a sender)
4. Apply D1 migrations `0001` through `0012` to the same database before using account, Safe Trip, legal-source or affiliate analytics endpoints.
5. Redeploy the Pages project after adding bindings and variables. Check `/api/health`; an `ok:true` response confirms the API handler is configured, but does not by itself prove every migration or feature works.

The Pages bridge handles browser API requests. The separate Worker deployment is required for the six-hour scheduled legal-source monitor and flight-price alert polling, and the `workers.dev` API. The same production D1 database is used by the Pages API bridge and scheduled Worker. Backend changes under `worker/**` trigger GitHub Actions to apply pending D1 migrations and deploy the Worker on `main`. Repository Actions secrets must include `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `SESSION_SECRET` (at least 32 characters). For scheduled flight price alerts, also set `TRAVELPAYOUTS_API_TOKEN`, `RESEND_API_KEY`, and `RESEND_FROM` as GitHub Actions secrets; the Worker `SESSION_SECRET` must exactly match the Pages project's value so sessions and signatures remain consistent. Optional `ADMIN_BOOTSTRAP_SECRET`, `AFFILIATE_INGEST_SECRET`, and `RESEND_API_KEY` and `RESEND_FROM` are synced when present. Never expose secret values in browser JavaScript or chat. Configure `TRAVELPAYOUTS_API_TOKEN`, `RESEND_API_KEY`, and `RESEND_FROM` in both Pages Functions variables/secrets and GitHub Actions secrets so the request API and scheduled Worker share the same integrations.

## Required setup before deployment
1. Create a Cloudflare D1 database named `flysmartglobal`.
2. Replace `database_id` in `wrangler.toml` with the real D1 database ID.
3. Add the GitHub Actions deployment secrets described above. A merged change under `worker/**` automatically applies pending D1 migrations `0001`–`0012` and deploys the Worker; the workflow also runs a Worker health/capability smoke test.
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
- `POST /api/partner/applications` (public intake; consent required; rate limited; stores a pending application in D1)
- `GET /api/admin/partner-applications` and `POST /api/admin/partner-applications/:id/review` (administrator-only)
- `GET/POST /api/flight-price-alerts` and `DELETE /api/flight-price-alerts/:id` (authenticated; explicit email consent; maximum 10 active alerts per account)
- `POST /api/partner/postback` (server-to-server only)

## Important production notes
- Safe Trip is opt-in and shares only with accepted contacts. The page must remain open and browser geolocation permission must remain available; browser GPS may pause in the background or when the screen is locked. It is not an emergency dispatch service.
- Registration currently creates ordinary `user` accounts. There is no email verification, password reset or MFA yet; add an email delivery provider and abuse controls before opening public registration broadly.
- Restrict bootstrap to initial setup, then delete the bootstrap secret.
- Partner applications are not partnership approvals. The public intake stores business/contact details for manual review; do not submit passwords, passport details or payment-card data. Admin review endpoints require an authenticated `admin` or `super_admin` account.
- Partner reporting is real only after each affiliate network is configured to send verified postbacks/API imports. This endpoint does not fabricate bookings or commissions and is not a substitute for partner reconciliation.
- Currency display must remain informational. Never rewrite supplier checkout amounts, provider prices, or affiliate deep-link parameters. Keep provider amount/currency as the source of truth.
- Worker API is a separate deployment; this repository change alone does not create the D1 database, secrets, DNS route, or deploy the Worker.


## Global Travel Intelligence

The public `POST /api/chat` and `POST /api/destination/intelligence` routes use the Cloudflare Workers AI binding (`AI`) with public Wikimedia (Wikipedia/Wikivoyage) and Open-Meteo evidence. Brave Search is an optional additional source when `BRAVE_SEARCH_API_KEY` is configured; it is not required for the basic destination intelligence path. The API returns source URLs, provider names, source status, AI status, destination context, weather context and a checked timestamp. It must not claim live fares, inventory, opening hours, legal eligibility or timetables unless a connected authoritative provider supplies those facts.

The API health endpoint reports `capabilities.travelIntelligence` when the Workers AI binding is active. Deployment smoke tests require that capability and verify a real destination answer with source links. If adding Brave Search, set `BRAVE_SEARCH_API_KEY` as a Worker secret in both staging and production. Never expose the key in browser JavaScript or commit it to the repository.

## Global Search & scheduled news intelligence

- `POST /api/global-search` performs an on-demand, rate-limited web/news search using the existing `BRAVE_SEARCH_API_KEY` Worker secret. Results include original HTTPS URLs and are always marked unverified until a separate source-review workflow confirms their authority.
- `GET /api/global-news?limit=20` returns the latest scheduled travel and immigration news references. These remain news references, not verified visa rules.
- The Worker runs scheduled global news collection across five world regions every six hours. If the Brave key's plan does not include the dedicated News Search product, collection falls back to the existing Brave Web Search endpoint with a news-focused query. Results and query history are persisted in D1 tables `global_search_queries` and `global_search_results`.
- The existing 15-minute cron checks retry deadlines. Transient provider failures use exponential backoff and are surfaced in the admin official-source dashboard.
- The country-by-country law search retains direct Google Search and Google News links for browser-based discovery. Server-side results use Brave Search because the Google Custom Search JSON API is not available for new customers.
- D1 migrations `0036`–`0038` add retry state, search history and scheduled news collection state. Apply migrations through the Worker deployment workflow before enabling the new API routes.
