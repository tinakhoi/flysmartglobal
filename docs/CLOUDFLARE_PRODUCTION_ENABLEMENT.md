# FLYSMARTGLOBAL — Cloudflare production enablement

This checklist is required before enabling account-backed My Trips, Safe Trip live sharing, or the AI Travel Assistant in production. Source code in GitHub does not automatically create Cloudflare resources or secrets.

## 1. Create and bind the D1 database

1. Open the Cloudflare dashboard and select the Pages project that serves the FLYSMARTGLOBAL production domain.
2. Create a Cloudflare D1 database named `flysmartglobal` if it does not already exist.
3. In the Pages project, open **Settings → Functions → D1 database bindings**.
4. Add a binding with variable name exactly `DB`, pointing to the `flysmartglobal` database.
5. Save the setting and redeploy the Pages project so Functions receive the binding.

The Pages API bridge at `functions/api/[[path]].js` imports the shared handler from `worker/src/index.js`. The Pages binding is therefore required even if the standalone Worker is not deployed.

## 2. Apply database migrations

The standalone Wrangler configuration is in `worker/wrangler.toml`. Replace its placeholder `database_id` with the real D1 database ID before running Wrangler commands.

From the repository root, apply all migrations to the same remote database:

```bash
npx wrangler d1 migrations apply flysmartglobal --remote --config worker/wrangler.toml
```

Confirm that migrations `0001` through `0005` are recorded as applied. Do not run only migration `0005`; it depends on the earlier account, contacts, and live-sharing tables.

## 3. Configure Pages variables and secrets

In **Pages → Settings → Variables and Secrets**, configure these for the Production environment:

| Name | Type | Value |
|---|---|---|
| `SITE_ORIGIN` | Plain-text variable | `https://flysmartglobal.pages.dev` |
| `SITE_ORIGINS` | Plain-text variable | `https://flysmartglobal.pages.dev,https://smartglobal.pages.dev` |
| `SESSION_SECRET` | Secret | A newly generated, high-entropy random secret (at least 32 random bytes) |
| `GEMINI_API_KEY` | Secret | The private key from the approved Gemini API project, if AI chat is to be enabled |

Only include domains actually controlled by FLYSMARTGLOBAL in the origin allowlist. If the production domain changes, update this allowlist to the exact HTTPS origins and redeploy. Never put secrets in HTML, JavaScript, Git commits, or public issue comments.

## 4. Deploy and verify

After configuring bindings, variables, secrets, and migrations:

- Trigger a fresh Pages deployment from the reviewed production branch.
- Check `/api/health` on the production domain; it must return `ok: true`.
- Create two test accounts using separate devices or private browser profiles.
- Invite and accept a trusted contact in both directions as required.
- Start a short Safe Trip session, verify the second account sees the latest location and manually entered ride details, then stop sharing.
- Confirm the session expires server-side and the last location is no longer visible.
- Test My Trips save/edit/delete while signed in on both devices.
- Test AI chat in English, Spanish, and Vietnamese after the Gemini secret is set.
- Test the homepage language selector and confirm the Aviasales widget receives `locale=en/es/vi` and `currency=usd/mxn/vnd`. The provider controls its own embedded wording and supported currencies; confirm rendered prices rather than assuming the query parameter guarantees VND availability.

## 5. Safety and launch limitations

- Safe Trip GPS sharing is opt-in and requires browser location permission. Keep the page open; mobile browsers may pause GPS in the background or when the screen is locked.
- Ride details are traveler-entered. FLYSMARTGLOBAL does not fetch Uber driver identity, vehicle details, or trip status directly from Uber.
- Safe Trip is not emergency dispatch and does not replace local emergency services.
- Do not claim account sync, live location, AI chat, or verified prices are operational until the checks above pass on production.
- Keep cryptocurrency custody, transfers, redemptions, and payment execution disabled until the necessary licensed partners and legal controls are in place.
