# FLYSMARTGLOBAL — Integrated Module Inventory

Snapshot date: 2026-12-31
Repository: `tinakhoi/flysmartglobal`
Integration branch: `build/global-integrated-platform`
Saved baseline: `54db512c8cca3baeae4fdd898260a430d8cffcc5`

This inventory prevents duplicate rewrites. “Present in source” means code or a project structure exists in Git; it does **not** mean the feature has passed production acceptance.

## Existing web application modules

| Area | Existing source entry points | Integration status |
|---|---|---|
| Flight search and price alerts | `flight-search.js`, `flight-price-alerts.js`, Worker `aviation.js`, `price-alerts.js`, FlightByte modules | Present; provider data and scheduled delivery require environment-specific verification |
| Destination discovery | `destination-discovery.js`, `destination-dashboard.js`, `destination-picker.js`, `destination-currency.js`, `destination-local-time.js` | Present; only provider-returned facts may be described as live |
| My Trips and planning | `my-trips.js`, `trip-planning.js`, `traveler-navigation.js`, Worker account/trip handlers | Present; cross-device, ownership, retention and notification acceptance must be verified |
| Safe Trip and emergency | `safe-trip.js`, `emergency-help.js`, `emergency-resources.js`, `safety-guidance.js` | Present; consent, expiry, revocation, stale-location and local emergency data require end-to-end checks |
| Visa and immigration / AI Travel Intelligence | `visa-immigration.js`, `traveler-profile-ui.js`, `pre-booking-visa-check.js`, `prototypes/ai-travel-intelligence/index.html`, `visa-application-guide.js`, `global-country-law-search.js`, Worker legal/visa modules | Existing intake remains live; new AI Travel Intelligence UI/UX is an isolated Phase 1 prototype pending owner approval. Official evidence capture, human review, D1 availability and verified coverage remain release gates |
| Localization and language bridge | `fsg-i18n.js`, `fsg-language-switcher.js`, `fsg-text-translation.js`, `fsg-form-translation.js`, `universal-website-language-bridge.js`, `locales/manifest.json` | 15 locale routing; native EN/ES/VI dictionary protection; 12 additional locales receive Workers AI translation for dynamic text and form attributes (placeholders, options, ARIA, alt/title, submit values). Full browser quality, RTL/date/currency and partner-by-partner acceptance remain open. |
| Affiliate and partner operations | `affiliate-center.js`, `affiliate-tracking.js`, `affiliate-click-tracking.js`, `affiliate-journey.js`, Admin partner/source tools | Present; approvals, postbacks, commissions and payout truth must be verified from partner evidence |
| Admin and operations | `admin-bootstrap.html`, `admin-*.js`, `legal-monitor-ui.js`, Worker audit/admin routes | Present; A2 Preview auth integration runs, but D1 quota-dependent staging checks may be explicitly SKIPPED; credentialed role matrix remains a release gate |
| Wallet and budget | `account-wallet.js`, `wallet-budget.js`, related travel-money modules | Organizer/referral foundations only; no customer funds custody, settlement, crypto custody or active token functionality |

## Unified integration foundation added

- `config/platform-module-registry.json` is the machine-readable map for 12 platform domains, their frontend entry points, Worker modules, client API paths, Worker API paths, provider dependencies, cross-module dependencies and known limitations.
- `docs/PLATFORM_SYSTEM_BLUEPRINT.md` documents the target whole-platform architecture, shared identity/traveler/trip/locale/evidence/consent contexts, five end-to-end journeys, integration boundaries and release gates.
- `tests/platform-integration-contract.test.mjs` is included in the site CI workflow. It verifies that registered frontend/Worker source files exist and that declared client API paths and Worker route paths are present in the referenced source.
- This is a structural contract check only. HTTP methods, authentication/authorization, payload schemas, D1 execution and live provider connectivity remain in the detailed connection audit.

## Shared backend and data

- Cloudflare Worker entry point: `worker/src/index.js`.
- Worker modules currently listed under `worker/src`: 16 files, including aviation, affiliate events, FlightByte webhook/trip watches, global news, global visa catalogue, legal monitoring/evidence, price alerts, source discovery, translation languages, finance reconciliation, visa engine and website translation.
- D1 migration files: 43, numbered `0001` through `0043`.
- Migration files in Git are not proof that the same migrations are applied remotely. Staging migrations 0041–0043 remain unconfirmed after the mandatory remote apply hit Cloudflare's daily row-read quota.
- Keep one D1 data model and the existing Cloudflare Worker/Pages architecture. Do not introduce another database or migrate stacks without a documented reason, backup, rollback and owner approval.

## Mobile projects

### Android

- A native Gradle Android project exists under `android/`.
- Current native package is `com.flysmartglobal.translator`, with `MainActivity.kt`.
- `android/README.md` documents online Cloudflare Workers AI translation/visual assistance, on-device ML Kit language identification and translation, downloadable offline language packs, speech modes, local TTS, OCR/image labels, local PDF OCR and TXT reading.
- The Android README explicitly lists limitations including no DOCX layout-preserving translation, no PDF layout reconstruction and no live-video OCR.

### iOS

- No iOS project directory or native iOS app target is present at the inspected repository root.
- Do not mark iOS implemented or store-ready. A shared API contract can be reused when an approved iOS implementation is added.

## Roadmap source of truth

The inspected `docs/MASTER_PRODUCT_ROADMAP_IMPLEMENTATION.md` documents Phase 6 social sharing/community, Phase 7 partner marketplace, Phase 7A transfer/currency referrals, Phase 8 affiliate revenue/analytics, Phase 9 AI Travel Assistant, Phase 10 currency tools and future-wallet boundary, Phase 11 trust/legal/privacy/support, Phase 12 SEO/destination growth, Phase 13 operations/resilience/app readiness, and separate Phase 14 growth and Phase 15 free-first API policy.

Those are documented *phases*, not assumed to be identical to the owner's separate Step 6–23 numbering. The detailed approved specifications for Steps 16–23 were not present in the roadmap files inspected for this integration snapshot. Retrieve those exact specifications before adding scope; do not invent them.

## Current validation boundary

- Site validation and Step 5.1 Visa Engine workflows passed for the integrated code snapshot.
- Browser checks passed for responsive layout, translation handoff, translator, Admin, destination search, My Trips, flight price alerts, pre-booking visa check and Visa & Immigration.
- Step 5.4 Preview smoke passed for 15 locale routes, explicit English fallback behavior and existing ES/VI pages.
- The Workers AI catalogue endpoint returned 102 supported model-language codes.
- The Pages Preview API returned HTTP 503 `D1_DAILY_ROW_READ_LIMIT` for legal coverage. The workflow recorded legal coverage as BLOCKED, NOT PASSED; the visa assistant failed closed. This is not a visa-coverage acceptance pass.
- The A2 Preview authentication integration test was skipped because its workflow is restricted to `fix/a2-account-preview-integration`.
- No Production merge or deployment is included in this integration snapshot.

## Next integrated work

1. Reconcile the remaining Step 5 acceptance matrix against these source modules, without rewriting working components.
2. After Cloudflare's D1 quota reset, verify remote migrations 0041–0043 and re-run only the failed mandatory staging migration job; then verify the staging Worker and API smoke.
3. Complete the required Step 5 sequence and close its acceptance gaps before progressing to documented post-Step-5 phases.
4. Map the owner's exact Steps 16–23 once their approved source specification is available.


## AI Travel Intelligence — Phase 1 prototype

- UI/UX prototype: `prototypes/ai-travel-intelligence/index.html`.
- Field redundancy audit and Phase 1 acceptance checklist: `docs/AI_TRAVEL_INTELLIGENCE_PHASE1_UX_SPEC.md`.
- The prototype is not connected to live APIs and does not replace the existing Pre-Booking Check. Owner approval is required before replacement or Phase 2 backend implementation.


## Traveler Profile
- Multilingual profile editor on /visa-immigration/ supports passport expiry, multiple additional nationalities and up to 10 visa/residence documents.
- Backend stores the profile with AES-256-GCM, owner scope and separate revocable AI-sharing consent; /api/chat receives profile context only after explicit consent.
- Pre-Booking offers user-triggered blank-field autofill and a link to manage the saved profile. Passport/document numbers and document images are not collected.
- Remaining: Visa Assistant context, My Trips/export integration, retention controls and full runtime acceptance.


## 2027-01-02 integration update

- Added module `travel-safe-governance` to `config/platform-module-registry.json` (13 registered modules), with the offline client, Admin governance panel, Worker registry service and two admin API contracts.
- Added Travel Safe migrations 0047 and 0048 after the existing 0041–0046 integrated sequence. The source/licence seeds for OpenStreetMap, GeoNames and Natural Earth remain pending candidates.
- Worker route inventory now records 89 literal route matchers (82 exact, 6 prefix, 1 regex), including the two Travel Safe admin routes.
- Exact candidate `dc3c0d2b3960945457223df23d9d2941961ae871`: Site Validation, Worker/isolated D1 migration tests and Android translator build all succeeded. Pages Preview browser checks passed for responsive layout, translation, translator, Admin, destination/Travel Safe offline search, My Trips, flight alerts, Pre-Booking, Visa & Immigration, Preview API bridge, AI chat and locale routing.
- Live visa coverage and A2 auth verification remain BLOCKED/SKIPPED by Cloudflare D1 daily row-read quota code 7500. This is not a code pass and must be retried after reset.
- Travel Safe remains partial until a real licensed regional pack, owner-controlled signing trust anchor and real-device airplane-mode acceptance are completed. No Production release is included.
