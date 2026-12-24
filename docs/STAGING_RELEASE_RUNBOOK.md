# FLYSMARTGLOBAL — Staging release runbook

Status: preparation only. This document does not create Cloudflare resources, apply migrations, deploy a Worker, send email, or modify production.

## Environment separation (mandatory)

Use a separate Cloudflare D1 database named `flysmartglobal-staging`, a separate Pages preview/staging origin, and a separate Worker name. Never point staging at the production D1 database ID from `worker/wrangler.toml`.

Required staging-only configuration:

| Setting | Staging value |
|---|---|
| Pages origin | A dedicated Cloudflare Pages preview/custom staging domain |
| D1 database | `flysmartglobal-staging` |
| D1 binding | `DB` |
| Worker | `flysmartglobal-api-staging` |
| `SITE_ORIGIN` | Exact staging origin, no trailing slash |
| `SITE_ORIGINS` | Exact approved staging origins only |
| `SESSION_SECRET` | New random secret, at least 32 bytes |
| `ADMIN_BOOTSTRAP_SECRET` | Separate one-time random secret |
| `RESEND_API_KEY` | Restricted staging key |
| `FSG_AUTH_FROM_EMAIL` | Sender on a domain verified by Resend |
| `FSG_SUPPORT_FROM_EMAIL` | Approved support sender |
| `FSG_SUPPORT_ADMIN_EMAIL` | Test mailbox only |
| `AFFILIATE_INGEST_SECRET` | Separate staging-only secret if callbacks are tested |

Do not copy production session, admin, Resend or affiliate secrets into staging. Never put secrets in Git, source files, workflow logs, screenshots or chat.

## Provisioning sequence (Cloudflare account owner)

1. Create a dedicated Pages staging project or use a protected Pages preview deployment with an explicit staging hostname.
2. Create D1 database `flysmartglobal-staging` and record its database ID in the Cloudflare dashboard/secret manager. Confirm it is not the production database ID.
3. Create a dedicated staging Worker and bind `DB` to the staging database.
4. Configure the staging variables and secrets listed above in both the Pages Functions environment and standalone Worker environment if both are used.
5. Restrict CORS to the staging origin. Do not include production domains in the staging allowlist unless a separately reviewed cross-origin use case exists.
6. Verify Resend sender-domain ownership and use a test mailbox. Restrict staging email destinations if the Resend account supports it.
7. Create the staging database migration history and apply migrations in numeric order, `0001` through `0017`, only to the staging database.
8. Verify `wrangler d1 migrations list flysmartglobal-staging --remote` reports all migrations applied. Run SQLite integrity checks and the complete GitHub CI suite before UI acceptance.
9. Bootstrap one staging administrator using a trusted API client and the one-time bootstrap secret. Sign in, verify admin access, then remove the bootstrap secret from the staging environment.
10. Run the staging-only smoke workflow in GitHub Actions after setting the protected `STAGING_API_BASE_URL` secret to the exact staging origin.

Example commands (run only after the Cloudflare account owner has confirmed the target database name and ID):

```bash
# Authenticate to the intended Cloudflare account.
npx wrangler login

# Create a NEW staging database; record the returned ID securely.
npx wrangler d1 create flysmartglobal-staging

# From worker/ after confirming the staging config points only to that ID:
npx wrangler d1 migrations apply flysmartglobal-staging --remote
npx wrangler d1 migrations list flysmartglobal-staging --remote
```

Do not use `--remote` with the production database name during staging setup. Never run a production migration as a substitute for missing staging resources.

## Cloudflare Pages Preview binding (required for browser end-to-end tests)

The repository's `functions/api/[[path]].js` runs the Worker handler inside Pages Functions. Therefore a deployed `workers.dev` API alone does not connect the Pages preview UI to staging D1.

In the Cloudflare Pages project settings:
1. Open **Settings → Functions → D1 database bindings**.
2. Under the **Preview** environment only, bind variable name `DB` to the separate `flysmartglobal-staging` database.
3. Under Preview environment variables/secrets, configure the same staging-only `SESSION_SECRET`, `ADMIN_BOOTSTRAP_SECRET`, `RESEND_API_KEY`, `FSG_AUTH_FROM_EMAIL`, support email settings and the exact preview `SITE_ORIGIN` / `SITE_ORIGINS`.
4. Confirm the Production environment still points to the existing production D1 binding and production secrets; do not edit them as part of staging setup.
5. Open the Pages preview URL for this branch and verify the API bridge health route before running account and browser journeys.

Do not use the standalone staging Worker deployment as a substitute for the Pages Preview D1 binding. Both environments must point to the staging database, never the production database.

## Automated staging deployment and smoke workflows

Provision a separate Cloudflare D1 database named `flysmartglobal-staging` and configure the protected GitHub `staging` environment. The manual-only **Deploy FLYSMARTGLOBAL API to staging** workflow expects:

- Secrets: `CLOUDFLARE_API_TOKEN` (Workers + D1 edit scopes only), `CLOUDFLARE_ACCOUNT_ID`, `STAGING_D1_DATABASE_ID`, `STAGING_SESSION_SECRET`, `STAGING_ADMIN_BOOTSTRAP_SECRET`, `STAGING_AFFILIATE_INGEST_SECRET`, `STAGING_RESEND_API_KEY`.
- Variables: `STAGING_SITE_ORIGIN`, `STAGING_SITE_ORIGINS`, `FSG_AUTH_FROM_EMAIL`, `FSG_SUPPORT_FROM_EMAIL`, `FSG_SUPPORT_ADMIN_EMAIL`.

The workflow generates a temporary Wrangler config for the Worker name `flysmartglobal-api-staging` and database name `flysmartglobal-staging`. It explicitly rejects the production D1 database ID and production Pages hostnames. It applies migrations only to the staging database, configures staging-only secrets, deploys only the staging Worker, and deletes the generated config. Do not put production credentials in the staging environment.

After the Worker deploy succeeds, set the protected environment secret `STAGING_API_BASE_URL` to its HTTPS `workers.dev` origin, then run **Staging API smoke test**. The smoke workflow is manual-only and read-only. It verifies:
- API health and unauthenticated account state.
- Public destination, category, search and offer endpoints return valid JSON.
- Private trips, wallet, Safe Trip contacts and admin endpoints reject unauthenticated access.
- CORS does not reflect an arbitrary attacker origin.

It does not create accounts, send emails, write to D1, modify content or deploy anything. A passing smoke run is necessary but not sufficient for release.

## Account security acceptance (test identities only)

Follow [ACCOUNT_SECURITY_SETUP.md](ACCOUNT_SECURITY_SETUP.md) and record evidence for:
- New registration creates no session until email verification.
- Verification mail arrives in the intended staging mailbox; link is single-use and expires.
- Unverified login is rejected.
- Resend throttling and account-enumeration-safe response work.
- Password-reset requests have identical public responses for known/unknown email addresses.
- Reset link expires, is single-use, updates the password and revokes all sessions.
- Session list is owner-scoped; one-session and all-session revocation work.
- Quota exhaustion and unavailable quota storage fail closed.
- EN/ES/VI controls and recovery messages are clear.
- Test admin vs ordinary user permissions for every admin API and page.

MFA/passkeys are not implemented in this release candidate. Do not claim MFA protection or treat email verification as MFA. A launch decision must either defer public registration until a separately reviewed MFA/identity-provider implementation is complete, or explicitly accept the residual risk with compensating controls and written owner approval.

## International data acceptance

- Country selector registry is an ISO country/territory code foundation, not proof that every country has verified destination content or local listings.
- Destination seeds are limited curated starter records. Starter records are drafts until editorial review and publication.
- Immigration/DMV coverage is limited to explicitly listed jurisdictions and official sources. Do not infer countrywide/statewide coverage from a country code.
- Public business results require source provenance and an approved verification/listing status. Never fabricate contact details, ratings, hours, offers, prices or business images.
- Record provider, source URL, source checked time, permitted use/attribution, language and geographic coverage for every imported dataset.
- Respect provider terms, rate limits, attribution and privacy. Do not bulk-scrape services that prohibit it.
- No provider API key or data license is presumed available merely because a public endpoint responds.

## End-to-end acceptance matrix

| Journey | Expected evidence |
|---|---|
| Visitor opens homepage | EN/ES/VI navigation, no broken assets, responsive layout |
| Search a country/city | Only published destinations; correct translated label; no draft leakage |
| Search services manually | Location filters work without GPS permission |
| Use current location | Browser permission prompt is user-initiated; deny path remains usable |
| View map and directions | Correct pins, attribution, safe external map link |
| Open business profile | Provenance and verification status visible; no invented fields |
| Apply as partner | Authenticated application is pending; no immediate public listing |
| Partner edits profile | Owner-only changes return to moderation |
| Admin moderates | Ordinary user gets 403; action is audited |
| Register and verify | No session before verified email |
| Recover password | Single-use link, expiry and all-session revocation |
| Manage sessions | Owner-only session list and revocation |
| My Trips / Safe Trip | User-scoped data; sharing only after explicit opt-in and accepted contact |
| Affiliate referral | Approved partner link and click attribution; no invented conversion/commission |
| Legal guidance | Official source, jurisdiction, last checked/effective dates, human review |
| Mobile/desktop | Android/iOS-sized viewport and desktop keyboard/responsive pass |

Record browser, viewport, build SHA, test identity, test time and pass/fail. Do not put personal information or tokens in evidence.

## Release gate

Release candidate may be considered only after:
1. CI and staging smoke pass on the exact candidate SHA.
2. All 17 migrations are applied to staging and schema integrity passes.
3. Resend email receipt is verified by a human using a staging mailbox.
4. All end-to-end journeys above pass; no critical/high security issue remains.
5. Cloudflare Pages and Worker bindings/secrets are verified in staging.
6. Data rights, source provenance, privacy and jurisdictional legal content are reviewed.
7. Production backup/restore and rollback plan is documented.
8. Owner explicitly approves production migration, merge and deployment.

Until then PR #59 remains a draft, production remains unchanged, and no staging resource is considered provisioned merely because this runbook exists.


## Private partner verification documents (migration 0019)

The Partner Portal document API requires both staging-only Cloudflare bindings before upload can work:
- R2 binding `PARTNER_DOCUMENTS` to a dedicated private bucket such as `flysmartglobal-partner-documents-staging`; public bucket access must remain disabled.
- Service binding `DOCUMENT_SCANNER` to an internal malware scanner. The scanner must accept the file bytes and SHA-256 header and return `{ "clean": true, "sha256": "<same digest>" }` only after a successful scan.

The Worker accepts only PDF/JPEG/PNG/WebP business registration, operating licence, insurance certificate or tax registration documents, up to 8 MiB. It checks file signatures and SHA-256, fails closed if the scanner or R2 binding is absent, stores objects privately, and exposes downloads only to administrators after a clean scan. Admin review decisions are audited. No passport, identity, bank or payment documents are accepted.

Before running document tests, provision the private R2 bucket and scanner in the staging environment only. Verify clean, infected, malformed, oversized, owner-isolation, admin-only download, review, and object cleanup cases. Production R2 bindings and document migrations must remain untouched until a separate release approval.


## Browser, responsive and Google Search Console acceptance

The manual GitHub Actions workflow **Staging browser acceptance** uses Chromium viewport emulation at small-phone, large-phone, tablet and desktop widths. Configure the protected staging environment variable `STAGING_BASE_URL` to the dedicated HTTPS staging origin. Optionally set `STAGING_BUSINESS_PROFILE_SLUG` to a real, published, verified staging business fixture to test server-rendered canonical and robots metadata.

A passing Chromium run is not a physical-device certification. Before release, manually verify current Android phones, iPhone/iOS Safari, tablets and desktop browsers, including keyboard navigation, screen readers, touch targets, map interactions, third-party flight widgets, GPS permission accept/deny, slow/offline networks and language switching.

Google Search Console is owner-controlled and cannot be verified by repository CI:
1. Add/verify the production domain property using the DNS TXT method in the Google Search Console account.
2. Do not submit staging or preview URLs as production properties.
3. After the separately approved production release, submit the production sitemap URL and inspect representative homepage, destination and business-profile URLs.
4. Review Page indexing, canonical selection, hreflang, mobile usability and structured-data reports. Record the inspection date and evidence in the release checklist.
5. Do not claim a URL is indexed based only on a valid sitemap or HTTP 200; confirm its state in Search Console.
