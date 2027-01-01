# FLYSMARTGLOBAL — Integrated Platform Build

Status: integration foundation / not production-ready.
Baseline snapshot: `54db512c8cca3baeae4fdd898260a430d8cffcc5`.
Protected baseline branch: `backup/pre-global-integration-2026-12-31`.
Integration branch: `build/global-integrated-platform`.

## Objective

Build one coherent, deployment-ready FLYSMARTGLOBAL platform on the existing repository and stack. This is a coordinated implementation package, not a monolithic source file. Reuse existing modules and contracts; do not replace working features without evidence.

## Integration principles

1. Keep `main` and the saved baseline unchanged while integration is in progress.
2. Consolidate overlapping work before adding new implementations. PR #239 (D1/backend/partner validation) has been merged into this integration branch only. PR #246 (15-locale translation) was reconciled file-by-file into this branch and closed as superseded; it was not merged over the newer D1/backend work.
3. Maintain one shared backend, database contract, authentication/authorization model, API conventions, localization runtime, telemetry, and test strategy.
4. Implement against the current stack and existing provider bindings. No paid provider, subscription, plan upgrade, or spend without the owner's explicit approval after exact cost, limits, and reason are disclosed.
5. Never fabricate visa rules, official sources, flight schedules, airport/airline data, partner availability, bookings, commissions, or payment results.
6. Visa/immigration records remain unverified until official evidence is captured and an authorized human/admin approves them. AI must not self-approve legal eligibility or application routes.
7. Preserve English, Spanish, and Vietnamese behavior while completing all 15 locales, including Arabic RTL and real dynamic content translation. Use existing Cloudflare Workers AI translation path; do not introduce paid Google Translation API.
8. Preserve affiliate attribution and distinguish booking transaction value from earned/approved commission. Basic safety and emergency information stays free.
9. Keep staging and production isolated. No production deployment, merge, D1 destructive recovery, or paid-plan upgrade without explicit owner approval.
10. Every feature must have acceptance criteria, regression tests, API/UI smoke coverage where applicable, and observable evidence before it is marked complete.

## Roadmap sequencing

Follow the owner's execution order exactly:

`5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B → 5.8`.

Step 5.8 is Final MVP & Global Launch and may begin only after 5.7B is accepted. The saved Step 5.8 scope includes revenue/affiliate reconciliation, membership foundations, security/privacy, end-to-end QA, deployment/operations, documentation, and ownership handover.

Use the existing `docs/MASTER_PRODUCT_ROADMAP_IMPLEMENTATION.md` as the source for documented post-Step-5 phases: Phase 6 social sharing/community; Phase 7 partner marketplace/supplier quality; Phase 7A transfer and currency-conversion referrals; Phase 8 affiliate revenue/analytics; Phase 9 AI Travel Assistant; Phase 10 currency tools and the non-custodial future-wallet boundary; Phase 11 trust/legal/privacy/support; Phase 12 SEO/destination growth; Phase 13 operations/resilience/app readiness; plus its Phase 14 growth playbook and Phase 15 free-first API policy. These phase labels are not assumed to be identical to the owner's separate Step 6–23 numbering. Detailed approved specifications for Steps 16–23 are not present in the currently inspected roadmap files; retrieve those before implementing them rather than inventing scope.


## Current integration snapshot — 2026-12-31

- Saved baseline: `54db512c8cca3baeae4fdd898260a430d8cffcc5`.
- Integration head before the system-blueprint additions: `fc29cb12331dd65e5f5f146170945f3a8de9f2cf` (refresh this line after subsequent commits).
- Integration PR: #247, draft and open; 39 files changed relative to `main` at the latest verified PR metadata check.
- PR #239 is merged into this integration branch only. PR #246 is closed as superseded and not merged; its reconciled locale changes are included in the integration branch.
- Added `config/platform-module-registry.json`, `docs/PLATFORM_SYSTEM_BLUEPRINT.md`, and `tests/platform-integration-contract.test.mjs`; CI now checks declared frontend files, Worker files and client/Worker API path references.
- Cloudflare Pages Preview tested: `https://e7a14571.flysmartglobal.pages.dev`.
- Site validation workflow: success. Visa Engine test workflow: success.
- Browser smoke checks passed for responsive layout, translation handoff, translator, Admin, destination search, My Trips, flight price alerts, pre-booking visa check, and Visa & Immigration.
- Step 5.4 Preview smoke passed: 15 locale routes, explicit English fallback behavior, and existing ES/VI pages. Workers AI language catalogue reported 102 supported model-language codes.
- Preview API visa coverage is **BLOCKED, NOT PASSED**: `/api/legal/coverage` returned HTTP 503 `D1_DAILY_ROW_READ_LIMIT`; the visa assistant correctly failed closed and did not make an eligibility decision.
- Staging D1 remote migrations 0041–0043 remain unconfirmed because the earlier mandatory migration job stopped on Cloudflare's daily row-read quota. Do not deploy the staging Worker that depends on those migrations until remote migration verification passes.
- The A2 Preview authentication integration test was skipped by its branch-specific workflow condition (`fix/a2-account-preview-integration`); it is not counted as passed.
- No Production deployment or merge to `main` has been performed.

## Consolidation work packages

### A. Baseline and existing implementation inventory
- Record the baseline SHA and retain a recoverable branch.
- Inventory current modules, routes, worker handlers, D1 migrations, secrets/bindings (names only; never expose secret values), workflows, tests, and deployment targets.
- Map each roadmap acceptance criterion to existing code, missing work, tests, and dependencies.

### B. Existing PR consolidation
- PR #239 is merged into `build/global-integrated-platform` only; `main` is unchanged.
- PR #246's 15-locale runtime, page-wide Workers AI client, browser/unit tests, quota guard, and Preview config-preservation changes were ported and reconciled on this branch; PR #246 is closed as superseded.
- Preserve the stronger bounded D1 reads and existing cache behavior from PR #239; the legal coverage cache key now varies by request Origin.
- Keep this integrated branch separate from `main` and validate it as one change set.
- Respect D1 daily quota limits. Do not blind-retry remote migrations before reset or bypass mandatory migrations.

### C. Shared platform foundation
- Unified API response/error conventions, request validation, authorization boundaries, audit logging, rate limits, and observability.
- Shared data contracts and migration discipline for D1.
- Shared locale resolution, route handling, page-wide/dynamic translation, and external website language bridge.
- Shared traveler profile/privacy context for AI and My Trip.
- Shared partner attribution, event tracking, and revenue reconciliation.

### D. Product modules
Integrate and complete the existing product areas: global travel discovery, flights and flight status, My Trip, traveler profile, visa/immigration intelligence, AI assistant/translator, destination and travel information, marketplace/partners, affiliate tracking, Admin, Partner Portal, and cross-platform mobile foundations. Build on actual provider capabilities and clearly disclose unavailable integrations.

### E. Quality gates
- Unit, integration, migration, accessibility, responsive, browser end-to-end, security, and API smoke tests.
- Verify migrations against isolated staging D1 before any Worker deployment that depends on them.
- Verify preview/staging behavior and provider health with real evidence.
- Record failed checks and root causes; fix the cause and rerun the relevant check.
- No completion claim based only on local tests or a successful static-site workflow.

## Definition of done

A module is complete only when its acceptance criteria are met, its regression tests pass, its real integration path is verified in the correct environment, its known limitations are documented, and it does not regress previously working EN/ES/VI or other accepted functionality.

The integrated branch remains separate from production until the owner reviews the evidence and explicitly approves the next release action.


## Current Traveler Profile integration slice — 5.2 dependency

- Implemented on the integration branch: Pre-Booking now retrieves the signed-in owner's saved profile through `GET /api/traveler/profile` and displays a separate **Use saved traveler profile** action.
- The action fills only blank intake fields (passport nationality/type, residence country, one additional nationality, and saved residence-document issuer/type/expiry). Existing user-entered values are preserved. The traveler reviews/edits the data before manually submitting the visa check.
- No passport/document numbers or scans are added. No browser storage or automatic submission is used. AI-sharing consent remains separate; this autofill is a user-triggered reuse of the owner's saved profile, not AI sharing.
- Added browser regression coverage for profile autofill, preservation of entered fields, residence-document mapping and signed-out behavior. Final-head Site Validation and Visa Engine workflows are running; do not count this slice as accepted until both complete successfully and any failures are fixed.
- Still open: contextual profile use in the Visa Assistant under separate AI-sharing consent, session-bound Pre-Booking ↔ AI chat, Visa Intelligence consumer wiring, My Trips, export/edit/revocation/retention UI and full cross-module privacy tests. `/api/chat` itself receives transient saved-profile context only for the authenticated owner with AI-sharing consent; do not overstate this as all AI surfaces being connected.

## Step 5.5 — Mobile-first homepage and search

The owner's previously approved mobile-first homepage/search requirements are now captured in [docs/STEP_5_5_MOBILE_FIRST_SEARCH_EXPERIENCE.md](STEP_5_5_MOBILE_FIRST_SEARCH_EXPERIENCE.md). Step 5.5 is **planned, not accepted**. It includes substeps 5.5.1–5.5.5 for current-shell audit, mobile prototype, homepage/global-search redesign, popup/navigation hardening, and responsive/browser acceptance. Existing responsive CSS and search widgets do not satisfy this step by themselves. Preserve the accepted overall execution order; implement Step 5.5 only when its place in that sequence is reached. No Production homepage replacement without owner approval.
