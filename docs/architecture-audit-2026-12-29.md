# FLYSMARTGLOBAL Steps 5.1–5.4 Integration Audit
**Audit date:** 2026-12-29  
**Integration branch:** `feat/oag-flight-info-integration`  
**Production status:** No merge to `main`, no Production Worker deployment, and no D1 migration was executed during this audit.

## Executive architecture decision

Use **Cloudflare Pages Standard Mode with one root catch-all Pages Function**:
- `functions/[[path]].js` routes default-language pages and all 15 locale prefixes through the shared locale middleware.
- `functions/api/[[path]].js` is the **only API gateway**. It proxies every `/api/*` path—including `/api/chat`—to the appropriate Worker origin, with one consistent error contract and bridge marker.
- `functions/_shared/locale-middleware.js` owns locale parsing, fallback, SEO metadata, and runtime script injection.
- The redundant `functions/api/chat.js` special-case proxy has been removed so chat cannot drift from the common API gateway.

The Pages project build setting is left unchanged; the repository-root `functions/` directory is used. The Advanced Mode files `_worker.js` and `_routes.json` are removed from the integration branch. Do not reintroduce a second Pages router.

## Root causes found

1. **The earlier branch mixed Advanced Mode and Pages Functions.** The exact unique Cloudflare Preview URL for a commit still returned no `x-fsg-api-bridge` marker when the branch attempted to rely on `_worker.js`. This proved the Worker was not executing in the deployed Preview output. Testing the branch alias had also risked reading a stale deployment. The integration now uses the Standard Pages Functions runtime and resolves the exact per-commit Preview URL from the Cloudflare Pages check run.
2. **The API bridge smoke test had a malformed JSON content-type regular expression.** Over-escaped characters caused Node.js to stop parsing the test before making an API request. The expression is corrected.
3. **Static validation and the Step 5.1 chat smoke test were tied to the wrong router.** They now validate the root Pages catch-all, shared locale middleware, and one generic API bridge for every API path.
4. **The translation test required a generative fallback model.** That contradicted the no-unapproved-cost requirement. Text translation is now tested as M2M100-only and fails closed when its allowance is unavailable.
5. **Worker code imports `opencc-js`, but CI/deploy workflows did not install Worker dependencies.** Install steps have been added before Worker tests and bundling.
6. **The Production workflow could apply D1 migrations and deploy on every push to main.** That was unsafe while the free D1 quota was uncertain. Production migration and Worker deployment are now manual and gated by explicit quota confirmation.

## Module status and remaining evidence

### Step 5.1 — Visa, Traveler Profile, OAG

Implemented in the integration branch:
- Traveler Profile API and consented reuse in visa assistance.
- Migration `0039_traveler_profiles.sql`.
- OAG Flight Info v2 schedule query, response normalization, caching, and bounded result limits.
- Fail-closed visa evidence checks: a source URL alone is not treated as a verified legal rule.
- Optional OAG secret synchronization for Production, if the GitHub Actions secret `OAG_SUBSCRIPTION_KEY` is explicitly configured.

Still not accepted:
- Migration 0039 has not been applied to staging or Production.
- The last recorded coverage audit showed a 185-country inventory but only 45 countries with source records (94 source entries in that report). The 120-country official-source target is not demonstrated.
- Candidate links from third-party indexes are not equivalent to verified government evidence. Live source synchronization and provenance must be rechecked.
- Secret presence does not prove OAG authentication. The staging workflow has an optional one-request OAG test, but it has not been run. Production OAG remains disabled unless its secret is configured separately.

The OAG request shape was checked against official Flight Info v2 documentation: `Subscription-Key`, `version=v2`, `DepartureDateTime`, `CodeType`, `FlightType`, and `Limit` are documented. The OAG Developer Portal currently advertises a free tier of 1,000 Flight Info calls per month and 10 results per call, with no credit card required to start. This provides a no-new-purchase test path, but does not prove this account's subscription entitlement or successful live access.

### Step 5.2 — AI Translator / Visual Assistant

- Android build and browser smoke checks exist; an earlier integration commit passed the Android build.
- Real-device acceptance remains outstanding: offline language-pack download/use without network, voice input/output, live conversation, camera/image/document translation, permissions, and recovery after quota/network failure.
- A successful build is not equivalent to device acceptance.

### Step 5.3 — Admin

- Admin authorization guard is integrated into the shared Worker route before role-specific checks.
- Tests cover seven protected Admin endpoints: anonymous users must receive JSON 401; ordinary signed-in users must receive 403.
- Production post-deploy smoke checks are included.
- The security fix is not yet deployed to Production.

### Step 5.4 — 15 languages

Integrated into the Pages Functions architecture:
- One shared route handles all 15 locale prefixes; no duplicated locale router per page.
- EN/ES/VI native dictionaries are retained; secondary pages use the shared DOM localization runtime when no native page dictionary exists.
- M2M100-only Workers AI translation, shared cache support, language normalization, Simplified/Traditional Chinese mapping, Arabic RTL, canonical and hreflang metadata.
- No Google Translation API or paid translation fallback was added. Cloudflare documents a Free Workers AI allocation of 10,000 Neurons per day; on Free, requests over the allowance fail with a quota error rather than silently becoming billable.

Still not accepted:
- The 12 extended locales rely on Workers AI for page text not present in static dictionaries. When the free allowance or service is unavailable, original text remains and the UI reports partial/unavailable status. This is not proof of complete 15-language content coverage.
- Staging must prove actual non-English page content for representative pages in all 15 locales, including dynamic widgets and forms.

## Latest CI evidence (29 Dec 2026, approximately 16:03 UTC)

On the latest consolidated integration SHA `fc77aedfdba4c4bb67b4a514c25febdc31cb3d85`:
- Static site / JavaScript validation passed.
- Responsive browser smoke passed.
- Step 5.2 translator browser smoke passed.
- Step 5.3 Admin browser smoke passed.
- Destination search, My Trips, flight price alerts, pre-booking visa and Visa & Immigration browser smoke passed.
- Step 5.1 Worker visa-engine regression suite passed.
- Android Translator build passed.
- The combined workflow then failed only at resolving the exact Cloudflare Pages Preview URL because the Cloudflare Pages check itself reported **Build failed**. This means API/locale end-to-end behavior on the real Pages Preview is still unverified. The private Cloudflare build log is not exposed through the GitHub check summary, so the precise Pages build error cannot be responsibly inferred from CI alone.

The Step 5.5 prototype's local responsive browser smoke also passed at 320px, 390px, 768px and desktop. Its Cloudflare Pages Preview build likewise reported **Build failed**. It is not the live homepage.

Cloudflare Pages deployment details for the latest consolidated PR #205 commit:
https://dash.cloudflare.com/?to=/bdb61a124a3e20def19dccb8814f99df/pages/view/flysmartglobal/903f795d-9abf-47c2-970d-936ddbbca9dd

The GitHub integration only reports the generic "Build failed" summary. The deployment's private build log is required to identify the actual failing build step.

## Infrastructure safety

- The D1 Time Travel workflow verified that Time Travel metadata is available. Its restore steps were skipped; no data was restored and this does **not** prove that the D1 daily read quota has reset.
- Staging migration workflow requires explicit quota-reset confirmation.
- Production migration and Worker deployment are manual and gated. No plan upgrade or paid API is authorized by this branch.

## Acceptance gates before merge/deployment

1. All CI checks green on the latest integration SHA, including Worker tests, site validation, responsive browser smoke, the exact Pages Preview API bridge, 15-locale route tests, and Android build.
2. Confirm D1 free-tier quota has reset before applying migration 0039 to staging.
3. Deploy the integration Worker to staging; verify health, Traveler Profile persistence/consent, and Admin 401/403 behavior.
4. Run exactly one bounded OAG lookup in staging and record whether authentication is accepted; do not infer it from secret presence.
5. Verify live visa source counts, source provenance, and verified-evidence status; do not claim 120-country coverage until measured.
6. Verify real translated content for EN/ES/VI and the 12 extended locales, including Arabic RTL and dynamic UI; record quota-related partial states honestly.
7. Perform real Android device checks for offline, voice, camera, and document flows.
8. Only after all acceptance gates pass: approve the consolidated PR, then perform the separately authorized Production migration and Worker deployment. Cloudflare Pages Production deployment remains a separate verification.

## Related pull requests

- PR #205: consolidated integration branch.
- PR #206: source of the 5.4 locale middleware and DOM localization changes, now integrated through one Pages catch-all.
- PR #207: source of the Admin authentication guard and Production smoke checks, now integrated.
- PR #204: Step 5.1 hero visual change, ported into this branch.

No API keys or secret values are recorded in this audit.
