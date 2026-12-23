# Cloudflare activation checklist

This repository intentionally keeps production account, wallet, legal-monitoring and fare-data services inactive until the Cloudflare resources and secrets are configured. The static site can be reviewed independently; do not treat a successful Pages preview as proof that the API is live.

## 1. Create the production D1 database

From a trusted terminal with Wrangler authenticated to the correct Cloudflare account:

```bash
npx wrangler login
npx wrangler d1 create flysmartglobal
```

Copy the returned database ID into `worker/wrangler.toml`, replacing:

```toml
database_id = "REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID"
```

Do not paste database IDs, tokens, or secrets into public chat or source files.

## 2. Apply all database migrations

Run from the repository root:

```bash
npx wrangler d1 migrations list flysmartglobal --remote
npx wrangler d1 migrations apply flysmartglobal --remote
npx wrangler d1 migrations list flysmartglobal --remote
```

Confirm that every migration in `worker/migrations/` is applied, including `0008_trip_client_sync.sql` and `0009_travel_safety_official_sources.sql`, before deploying the API.

## 3. Configure the Cloudflare Pages Functions binding

In the Cloudflare dashboard:

1. Open **Workers & Pages** and select the `flysmartglobal` Pages project.
2. Open **Settings → Functions → D1 database bindings**.
3. Add a binding named exactly `DB` and select the `flysmartglobal` database created above.
4. Under **Settings → Variables and Secrets**, set the production variables:
   - `SITE_ORIGIN` = `https://flysmartglobal.pages.dev`
   - `SITE_ORIGINS` = `https://flysmartglobal.pages.dev,https://smartglobal.pages.dev`
5. Add secrets in the Pages production environment. Never put secret values in GitHub files.

The Pages API bridge at `functions/api/[[path]].js` calls the shared Worker handler. The D1 binding and required secrets must exist in the Pages Functions environment as well as in the standalone Worker environment.

### Create the first administrator safely

After the Pages Functions D1 binding and ADMIN_BOOTSTRAP_SECRET are configured, create the first super_admin account exactly once through the Pages API endpoint POST https://flysmartglobal.pages.dev/api/admin/bootstrap. Send the bootstrap secret in the X-FSG-CSRF header and the administrator email/password in the JSON body using a trusted password manager or secure API client. Do not send credentials or the bootstrap secret in public chat, commit them to Git, or share them with support. The endpoint refuses to bootstrap another administrator once one already exists. After the first administrator is created and sign-in is verified, remove the bootstrap secret from the Pages environment if no further bootstrap is needed.

## 4. Configure Worker secrets and deploy scheduled monitoring

From the repository root, set secrets using Wrangler prompts:

```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_BOOTSTRAP_SECRET
npx wrangler secret put AFFILIATE_INGEST_SECRET
```

Only configure `TRAVELPAYOUTS_API_TOKEN` if the approved Travelpayouts API access is available and the fare-data feature is intended to be enabled:

```bash
npx wrangler secret put TRAVELPAYOUTS_API_TOKEN
```

Then deploy the standalone Worker:

```bash
npx wrangler deploy
```

The Worker cron in `worker/wrangler.toml` is scheduled every six hours. It checks curated Immigration / DMV and Global Travel Safety official-source pages, records HTTP status and last-checked times, and creates a human-review queue when content changes. A page change is not automatically treated as a change in law or safety advice and is never auto-published.

## 5. Verify before enabling user-facing services

- Confirm Pages Functions can read the `DB` binding and required secrets.
- Test account registration, sign-in, sign-out and session expiry.
- Test trip sync, retry idempotency and remote deletion with test accounts.
- Confirm legal-source and travel-safety source checks write last-checked time, HTTP status, errors and human-review items; verify the `/api/travel-safety/sources` endpoint. Sign in with an authorized administrator and test the Admin Dashboard source manager: list travel-safety sources, edit audience scope, mark verified only after manual URL/content/audience review, flag for recheck, retire a source, and review detected page changes. Verify audit-log entries are created.
- Confirm fare-data requests work only when the API token is configured; do not display invented or stale prices.
- Confirm production CORS/origin allowlists contain only approved FLYSMARTGLOBAL domains.
- Keep crypto custody, transfers, deposits, withdrawals, redemption and wallet payments disabled.
- Keep location sharing opt-in and verify that no background tracking is active.

## Important separation

A Cloudflare Pages preview, a successful static validation run, and a deployed production API are three different states. Do not announce account sync, legal monitoring, fare alerts or other server-side features as live until their Cloudflare bindings, secrets, migrations and live smoke tests have all passed.
