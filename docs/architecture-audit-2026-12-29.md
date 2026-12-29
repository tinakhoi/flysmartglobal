# FLYSMARTGLOBAL Steps 5.1–5.4 Integration Audit
**Audit date:** 2026-12-29  
**Integration branch:** `feat/oag-flight-info-integration`  
**Production deployment:** Not changed by this audit. No merge to `main`, no production Worker deploy, and no D1 migration was executed.

## Executive decision

Use **Cloudflare Pages Standard Mode with `functions/_middleware.js` and `functions/api/[[path]].js` as the single Pages Functions routing layer**. The current Pages project setting is retained; Pages Functions are discovered from the repository-root `functions/` directory. A parallel Pages Functions API bridge was being added in another branch, while Pages Functions continued to intercept requests. That made CI demand a Pages Functions marker even though the active runtime was the Pages Functions. It also left duplicate, inactive API handlers in `functions/api/`.

The integration branch now:
- Uses one global Pages middleware for default-language pages, locale-specific middleware for the 15 locale prefixes, and one API catch-all for `/api/*`.
- Removes the duplicate `functions/api/*` routes from this branch.
- Adds an explicit `x-fsg-api-bridge` marker to API responses from the active Pages Functions routes.
- Makes static validation and preview smoke tests assert the same runtime.
- Ports the visa/OAG, admin-auth, and multilingual Worker changes into one Worker source.

Do not merge the separate Pages Functions architecture from PR #206 on top of this branch. It is an alternative router design, not an additive feature.

## Root causes found

1. **Two Pages routing models were mixed.** `_worker.js` Pages Functions was active, but new code and CI expected `functions/api/[[path]].js` to run. This was an architectural mismatch, not an API purchase issue.
2. **The API bridge smoke test had a malformed JSON content-type regular expression.** The over-escaped character class caused Node.js to stop parsing the test before making any API request.
3. **The static validator and Step 5.1 smoke test hard-coded Pages Functions paths.** They were inconsistent with the actual Pages Functions router.
4. **The translation test required a generative fallback model.** The 5.4 implementation intentionally removes that fallback so translation cannot silently switch to a separately priced model. The test has been aligned with M2M100-only translation.
5. **Worker code imports `opencc-js`, but CI/deploy workflows did not install Worker package dependencies.** This caused `ERR_MODULE_NOT_FOUND` across otherwise unrelated Worker tests. Install steps have been added.
6. **Production deploy workflow could apply D1 migrations and deploy on every push to main.** That is unsafe while the free D1 quota is uncertain. Production migration and Worker deployment are now manual and gated by explicit quota confirmation.

## Module status and remaining evidence

### Step 5.1 — Visa, Traveler Profile, OAG

Implemented in the integration branch:
- Traveler Profile API and consented reuse in visa assistance.
- Migration `0039_traveler_profiles.sql`.
- OAG Flight Info v2 query route, response normalization, cache, and bounded lookup limits.
- Fail-closed visa evidence checks: a source URL alone is not a verified legal rule.
- OAG secret synchronization support for Production, if the GitHub Actions secret `OAG_SUBSCRIPTION_KEY` is explicitly configured.

Still not accepted:
- Migration 0039 has not been applied to staging or Production.
- The recorded coverage audit showed a 185-country inventory but only 45 countries with source records (94 source entries in that report); the 120-country official-source target is not demonstrated.
- Candidate source links from third-party indexes are not equivalent to verified government evidence. Live source synchronization and provenance must be rechecked.
- OAG secret configuration does not prove authentication. The staging workflow now has an optional, single bounded live lookup, but it has not been run. Production OAG remains disabled unless its secret is configured separately.

OAG request contract checked against the official Flight Info v2 documentation: `Subscription-Key`, `version=v2`, `DepartureDateTime`, `CodeType`, `FlightType`, and `Limit` are documented. The OAG Developer Portal currently advertises a free tier of 1,000 Flight Info calls per month and 10 results per call, with no credit card required to start. This confirms a no-new-purchase test path, not the user's subscription entitlement or successful live access.

### Step 5.2 — AI Translator / Visual Assistant

- Android build and browser smoke checks exist.
- A successful Android build was recorded on an earlier integration commit.
- Real-device acceptance remains outstanding: offline language-pack download/use without network, voice input/output, live conversation, camera/image/document translation, permissions, and recovery after quota/network failure.
- Do not mark this module complete based on a build alone.

### Step 5.3 — Admin

- Admin authorization guard is integrated into the shared Worker route before role-specific checks.
- Tests cover seven protected Admin endpoints: anonymous users must receive JSON 401; ordinary signed-in users must receive 403.
- Production post-deploy smoke tests are included.
- The security fix is not yet deployed to Production.

### Step 5.4 — 15 languages

Integrated into the Pages Functions architecture:
- 15 locale route prefixes and locale metadata.
- EN/ES/VI native dictionaries retained; secondary pages use the shared DOM localization runtime when no native page dictionary exists.
- M2M100-only Workers AI translation, shared cache support, language normalization, Simplified/Traditional Chinese mapping, Arabic RTL, canonical and hreflang metadata.
- No Google Translation API or paid translation fallback was added. Cloudflare documents a Free Workers AI allocation of 10,000 Neurons per day; on Free, requests over the allowance fail with a quota error rather than silently becoming billable. The current M2M100 translation route stays on the selected model; the Travel Intelligence fallback models are from Cloudflare's Free-access model list.

Still not accepted:
- The 12 extended locales rely on Workers AI for page text not present in static dictionaries. When the free Workers AI allowance or service is unavailable, original text remains and the UI reports partial/unavailable status. This is not proof of complete 15-language content coverage.
- Staging must prove actual non-English page content for representative pages in all 15 locales, including dynamic widgets and forms.

## Infrastructure safety

- The D1 Time Travel workflow verified that Time Travel metadata is available. Its restore steps were skipped; no data was restored and this does **not** prove that the D1 daily read quota has reset.
- Staging migration workflow requires an explicit quota-reset confirmation.
- Production migration and Worker deployment are manual and gated. No plan upgrade or paid API is authorized by this branch.

## Acceptance gates before merge/deployment

1. All CI checks green on the latest integration SHA, including Worker tests, site validation, responsive browser smoke, 15-locale route tests, and Android build.
2. Confirm D1 free-tier quota has reset before applying migration 0039 to staging.
3. Deploy the integration Worker to staging; verify health, Traveler Profile persistence/consent, and Admin 401/403 behavior.
4. Run exactly one bounded OAG lookup in staging and record whether authentication is accepted; do not infer it from secret presence.
5. Verify live visa source counts, source provenance, and verified-evidence status; do not claim 120-country coverage until measured.
6. Verify real translated content for EN/ES/VI and the 12 extended locales, including Arabic RTL and dynamic UI; record quota-related partial states honestly.
7. Perform real Android device checks for offline, voice, camera, and document flows.
8. Only after all acceptance gates pass: approve the consolidated PR, then perform the separately authorized Production migration and Worker deployment. Cloudflare Pages Production deployment remains a separate verification.

## Related pull requests

- PR #205: consolidated integration branch (being used as the single candidate).
- PR #206: source of the 5.4 localization changes; its Pages Functions routing model is not to be layered over Pages Functions.
- PR #207: source of the Admin authentication guard and production smoke checks, now ported into the consolidated branch.
- PR #204: Step 5.1 hero visual change, ported into the consolidated branch.

No API keys or secret values are recorded in this audit.
