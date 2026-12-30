# FLYSMARTGLOBAL Steps 5.1–5.5 clean rebuild architecture

Status: architecture decision and first regression guard; implementation and production acceptance remain in progress.

## Canonical deployment model

The clean rebuild uses **Cloudflare Pages Advanced Mode** because the current production branch already owns the request lifecycle in the root `_worker.js`. Do not mix this with Pages Functions route handlers.

- `_worker.js` is the only Pages request router.
- `env.ASSETS.fetch()` serves static site assets.
- `/api/*` is proxied by the Pages router to `flysmartglobal-api` in production.
- Pages branch previews proxy `/api/*` to `flysmartglobal-api-staging`.
- The Worker remains the owner of D1, secrets, API validation, authentication, and provider integrations.
- Locale routing is handled by the same Pages router and shared browser locale runtime; no second Pages Functions middleware is introduced.

The redundant `functions/api/[[path]].js` handler is removed from this rebuild branch to prevent competing API routing definitions. The root router is covered by automated tests for production routing, preview-to-staging routing, request body/header/query preservation, and upstream failure handling.

## Non-negotiable safety boundaries

1. No Production deployment, D1 migration, schema mutation, or secret change is performed as part of branch work.
2. No paid API/provider is enabled without the user's explicit approval after provider, price, limits, and reason are disclosed.
3. Visa source discovery is not legal verification. A public visa result must remain fail-closed unless the rule and application route have separately captured evidence, reviewer identity, and verification timestamps.
4. Flight schedules/status must come from licensed, live provider responses. Never synthesize flight numbers or schedules.
5. Existing EN/ES/VI journeys and partner tracking must remain regression-tested while the 15-locale system is expanded.
6. UI availability labels must reflect tested capability; a visual prototype or compile success is not proof of live service availability.

## Step acceptance gates

| Step | Required evidence before acceptance |
| --- | --- |
| 5.1 Visa intelligence | Source evidence workflow; verified rule/application-route/consular-office counts; traveler-profile privacy and persistence; airport/transit/airline/flight inputs; fail-closed eligibility; OAG live entitlement/auth and real response test; 120+ reference catalogue clearly separated from verified-law coverage. |
| 5.2 AI translator | Text translation API contract; EN/ES/VI regression; 15 locale coverage; no-cost provider policy; offline pack, voice, camera/OCR and network recovery tested on supported real devices. |
| 5.3 Admin | Server-side role enforcement, Super Admin protections, authenticated admin APIs, audit trail, authorization and browser tests. |
| 5.4 Language bridge | 15 locale routing, complete shared dictionaries, RTL Arabic, date/currency/SEO metadata, translated internal dynamic text, safe external partner translation without losing affiliate parameters, and explicit fallback disclosure. |
| 5.5 Homepage | Responsive mobile/desktop acceptance, fixed five-item mobile navigation, Explore directory, floating assistant, truthful service status, accessibility/performance, SEO/analytics, and licensed/approved imagery. |

## Execution order

1. Stabilize router, deployment configuration, and CI root cause.
2. Verify shared API/auth/data/config contracts.
3. Complete and test one module at a time, starting with Step 5.1 blockers.
4. Run static/unit/browser tests and staging API/D1/Worker checks.
5. Review diff and acceptance evidence before proposing merge.
6. Production verification is a separate gate after explicit deployment approval.
