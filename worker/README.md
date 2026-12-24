# FLYSMARTGLOBAL backend

Cloudflare Worker API + D1 schema for accounts, trips, opt-in Safe Trip, affiliate attribution, official-source monitoring, Destination Marketplace, partner applications and customer support.

## Implemented foundations

- Password-based registration/login (PBKDF2-SHA-256, 210,000 iterations), email verification, password reset, owner-scoped session review/revocation and Secure, HttpOnly, SameSite=Lax session cookies.
- User-owned My Trips CRUD and opt-in Safe Trip sharing with accepted contacts.
- First-admin bootstrap guarded by a one-time secret; privileged actions require server-side roles.
- Privacy-minimal affiliate click records and idempotent partner postback ingestion.
- Jurisdiction-scoped official legal/travel-safety source records and scheduled monitoring.
- Destination Marketplace search, nearby search, business records, services, offers and partner applications.
- Marketplace publication requires an approved source state (`verified` or `data_provider_listed`), a source URL, a valid source-check date, an English name and a location. Unverified/rejected/expired records cannot remain publicly listed.
- Contact Center with D1 tickets, validated optional attachments, administrator-only inbox/replies and Resend email delivery.
- Resend sends are fail-closed behind an application quota of 70 per UTC day.

These are code-level foundations. They do not mean every external provider, database, email domain, partner callback or production workflow is configured or live.

## Cloudflare Pages same-origin API bridge

The repository includes `functions/api/[[path]].js`, which forwards same-origin `/api/*` requests to the Worker handler.

For an intended environment, configure a D1 binding named exactly `DB` and the required environment variables/secrets in Cloudflare Pages → Settings → Functions / Variables and Secrets. The Pages binding and the separately deployed Worker must point to the same environment-specific database and use compatible secrets.

Required settings:
- `SITE_ORIGIN`: exact website origin, for example `https://flysmartglobal.pages.dev`.
- `SESSION_SECRET`: secret with at least 32 random bytes.
- `ADMIN_BOOTSTRAP_SECRET`: separate one-time secret; remove immediately after the first administrator is created.
- `AFFILIATE_INGEST_SECRET`: optional, only for trusted server-to-server partner postbacks.
- `TRAVELPAYOUTS_API_TOKEN`: optional secret for the cached fare calendar.
- `RESEND_API_KEY`: secret for support email delivery.
- `FSG_SUPPORT_ADMIN_EMAIL`: private internal notification destination; backend only.
- `FSG_SUPPORT_FROM_EMAIL`: sender address on a domain verified with Resend.
- `FSG_AUTH_FROM_EMAIL`: sender address for account verification and password-reset messages, on a domain verified with Resend.

Never put secrets or the private support address in browser JavaScript, public HTML, client-readable variables or chat messages.

## Database migrations and environment safety

Migrations are ordered from `0001` through `0017` in `worker/migrations/`. The later migrations add legal-source monitoring, Destination Marketplace and its country registry, Support Center tables, the email-send quota, partner-owned business profile linkage, and single-use email verification/password-reset tokens.

**Do not apply migrations to the production D1 database as part of ordinary development.** Create a dedicated staging D1 database and staging Pages/Worker bindings first. Apply all migrations `0001`–`0017` to staging in numeric order, then run the staging API and UI acceptance tests. Production migration and deployment require a separate explicit approval.

The checked-in `worker/wrangler.toml` contains an environment database identifier. Do not repoint or run remote migration commands against it unless the target environment has been positively confirmed and production approval has been given.

## Account security setup

See [STAGING_RELEASE_RUNBOOK.md](../docs/STAGING_RELEASE_RUNBOOK.md) for isolated environment provisioning and the read-only staging smoke workflow.\n\nSee [ACCOUNT_SECURITY_SETUP.md](../docs/ACCOUNT_SECURITY_SETUP.md) for staging-only email verification and password-reset configuration, token lifetimes, and acceptance tests.

## Support Center setup

See [CONTACT_CENTER_SETUP.md](../docs/CONTACT_CENTER_SETUP.md) for the staging-only Resend configuration and acceptance test. The sender domain must be verified by Resend. A provider response of `accepted` is not proof of inbox delivery; verify receipt in the destination mailbox.

Support endpoints:
- `POST /api/support/tickets` — public, consent-required, rate-limited ticket submission.
- `GET /api/admin/support/tickets` — administrator-only ticket list.
- `GET /api/admin/support/tickets/:id` — administrator-only ticket and conversation.
- `PATCH /api/admin/support/tickets/:id` — administrator-only status/priority update.
- `POST /api/admin/support/tickets/:id/reply` — persist a reply and attempt email delivery.
- `GET /api/admin/support/tickets/:id/attachments/:attachmentId` — administrator-only attachment retrieval.

## International data coverage\n\nSee [INTERNATIONAL_DATA_COVERAGE.md](../docs/INTERNATIONAL_DATA_COVERAGE.md) for the exact 249-code country registry, six-country draft destination seed, 49-category taxonomy, legal-source coverage limits and source/licensing requirements. A country selector entry is not evidence of a published destination or available local businesses.\n\n## Destination Marketplace endpoints

Public:
- `GET /api/marketplace/categories`
- `GET /api/marketplace/destinations`
- `GET /api/marketplace/search`
- `POST /api/marketplace/nearby` — coordinates are supplied by the browser only after user action; the search does not persist the visitor's coordinates.
- `POST /api/marketplace/geocode`
- `GET /api/marketplace/offers`
- `GET /api/marketplace/business/:slug`

Partner application:
- `POST /api/partner/apply` — authenticated account required; creates a pending application linked to that account.
- `GET /api/partner/dashboard` — returns only the signed-in partner's applications and owned business profiles.
- `POST /api/partner/businesses` — creates one profile from an approved application; starts as pending / pending verification.
- `PUT /api/partner/businesses/:id` — edits an owned profile and automatically returns it to administrator review.
- `POST /api/partner/businesses/:id/services` — submits a service for review; it is not published automatically.
- `DELETE /api/partner/businesses/:id/services/:serviceId` — deletes only an owned, non-published service.

The self-service UI is at `/partner/` (noindex). Partner writes are owner-scoped in the Worker; partners cannot set verification or publication states. A profile or service edit returns the business to pending review. Public visibility still requires a separate administrator action and valid source evidence. See [PARTNER_PORTAL_SETUP.md](../docs/PARTNER_PORTAL_SETUP.md) for the partner journey, ownership controls, staging test plan and current account-security limitations.

Administrator-only:
- `GET/POST /api/admin/marketplace/businesses`
- `PUT /api/admin/marketplace/businesses/:id/status`
- `GET/POST /api/admin/marketplace/offers`
- `PUT /api/admin/marketplace/offers/:id/status`
- `GET /api/admin/marketplace/partner-applications`
- `PUT /api/admin/marketplace/partner-applications/:id`

Only source-backed and explicitly approved business records/offers may be public. Do not seed invented names, addresses, ratings, phone numbers, offers or prices. Partner approval does not automatically publish a listing.

## Account, trip and wallet endpoints

- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/request-password-reset`, `POST /api/auth/reset-password`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/account/sessions`, `POST /api/account/sessions/revoke`, `POST /api/account/sessions/revoke-all`
- `GET/POST /api/trips`, `PUT/DELETE /api/trips/:id`
- `GET /api/safe-trip/contacts`, `POST /api/safe-trip/invite`, `POST /api/safe-trip/contacts/:id/accept`, `DELETE /api/safe-trip/contacts/:id`
- `POST /api/safe-trip/share/start`, `POST /api/safe-trip/share/location`, `POST /api/safe-trip/share/stop`, `GET /api/safe-trip/shares`
- `GET /api/wallet`, `POST /api/wallet` — informational fiat display accounts only; no deposits, withdrawals, transfers, payments or crypto.
- `GET /api/admin/overview`, `GET /api/admin/users`, `POST /api/admin/users/role`
- `POST /api/partner/postback` — server-to-server only.

## Local Worker checks

Run `npm --prefix worker run check` from the repository root. This performs a Worker syntax check and Node.js regression tests for same-origin CORS, rejected origins, cookie-authenticated CSRF attempts, and the 1 MiB JSON request-body limit. These tests do not replace staging D1 ownership and role-isolation tests.

## Deployment controls

The GitHub Actions API deployment workflow runs validation on pushes to `main`, but its migration and Worker deployment steps are guarded by manual `workflow_dispatch` inputs. Keep both inputs disabled unless the target environment, database, secrets and release have been explicitly approved.

The separate six-hour scheduled legal-source monitor requires a deployed Worker and correctly configured environment. A successful static CI run does not prove that it is deployed or that its source checks are current.

## Important limitations before public launch

- Email verification and password-reset flows are implemented in migration `0017`; configure `FSG_AUTH_FROM_EMAIL` and verify delivery in staging before opening registration. MFA is not implemented and remains a launch limitation.
- Admin pages and APIs require an active administrator session; test that ordinary accounts receive 403 and unauthenticated users cannot read private data.
- Partner reporting is real only after affiliate networks configure verified postbacks/API imports. Do not infer bookings or commissions from outbound clicks.
- Safe Trip is opt-in and shares only with accepted contacts. The page must remain open and browser geolocation permission available; background tracking is not guaranteed. It is not an emergency dispatch service.
- Legal/immigration/DMV guidance must remain jurisdiction-specific, linked to official sources, dated and clearly separated from legal advice. Never guarantee entry, visa eligibility or legal outcomes.
- Currency display is informational. Never rewrite supplier checkout amounts, provider prices or affiliate deep-link parameters.
- Worker code, CI and preview checks do not create the D1 database, configure secrets, verify an email domain, test a live partner callback or deploy the production API.
