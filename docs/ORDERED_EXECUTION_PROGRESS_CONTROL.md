# FLYSMARTGLOBAL — Ordered Execution & Acceptance Control

Last reconciled: 2027-01-01 / exact integration candidate e7a90630c54fd03fadec248f60dad25ffee81aa6.
Integration PR: #247 — Draft, not merged.
Execution branch: build/global-integrated-platform.
Release boundary: no merge to main, Production deployment, paid provider activation, paid-plan upgrade, destructive D1 operation or real-money movement without explicit owner approval.

This is the single progress-control document for the owner's required execution order. It supplements, and does not override, detailed module acceptance documents. Status words are strict:
- **PASS** — exact acceptance criterion has reproducible test/runtime evidence on the current candidate commit.
- **PARTIAL** — code or static contracts exist, but at least one required acceptance criterion is missing.
- **BLOCKED** — cannot safely verify because a named external/system dependency is unavailable (e.g. D1 quota).
- **FAIL** — a check ran and failed; root cause and fix must be recorded, then rerun.
- **NOT STARTED** — no implementation evidence.
- **NOT ACCEPTED** — all or some implementation exists but owner/module acceptance is not complete.

A source file, route, UI, successful syntax check, mocked test, source discovery, Preview deployment or previous commit's CI does not by itself prove runtime integration. Every status must be tied to the current candidate SHA and workflow/evidence.

## 1. Mandatory execution order

5.0 → 5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B

Do not start the next step until the current step's required acceptance gate is PASS, or the owner explicitly changes the order. If a test fails, stop, inspect its exact log and code path, fix the evidenced root cause, add/adjust regression coverage, and rerun. If a live check is blocked by quota or an expired/unavailable provider, record it as BLOCKED with evidence and continue only with non-dependent work; do not bypass the limit or mark it passed.

## 2. Current overall position

**Current working step: 5.0 — FLYSMART TRAVEL SAFE (PARTIAL / NOT ACCEPTED).** The approved execution order is `5.0 → 5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B`; Step 5.0.1 Smart Alert/AI Price Intelligence and Step 5.0.2 FLYSMART CONNECT remain scoped workstreams and do not reorder this sequence. Travel Safe code includes map/POI import and offline map/search/routing foundations, but map, POI and routing catalogues remain empty; no real licensed regional pack has passed human review and been published; the Ed25519 publisher trust anchor is not configured; and real-device airplane-mode acceptance has not passed. Do not disable signature verification or substitute mock data. Step 5.7A work may continue on independent architecture/security tasks while Step 5.0 data, signing and offline acceptance gates remain open. On integration candidate `e7a90630c54fd03fadec248f60dad25ffee81aa6` (PR #247 Draft), Visa Engine and Android AI Translator workflows completed SUCCESS; Site Validation was CANCELLED and its exact job `164530038357` has been submitted for rerun. A prior Production deployment run `53013443438` failed at `Apply D1 migrations` because Cloudflare D1 returned code 7500 (`D1_DAILY_ROW_READ_LIMIT`); this is a quota block, not a code regression. Do not bypass migrations, upgrade to a paid plan, or deploy Production to get around it. Remote D1 parity, live provider verification and backup/restore/rollback drill remain open; quota-dependent checks stay BLOCKED/SKIPPED, never PASS.

The architecture inventory and module/path registry exist. The integration branch contains the unified blueprint, route audit, module registry and Draft PR #247. Route audit snapshot: 87 matcher rows representing 85 distinct route-path strings; all 87 rows have source plus static/regression-test evidence (69 PARTIAL_SOURCE_AND_TEST_EVIDENCE, 15 PARTIAL_SOURCE_TEST_EVIDENCE, 2 SOURCE_AND_TEST_REVIEWED, 1 PARTIAL_SOURCE_TEST_AND_PREVIEW_EVIDENCE). One matcher has partial Preview evidence; 86 have no Preview evidence, and no matcher has full direct Preview security certification. These counts are evidence coverage, not acceptance. Full credentialed role/owner matrix and remote D1 migration parity remain outstanding. Cloudflare D1 daily quota 7500 / D1_DAILY_ROW_READ_LIMIT blocked some live checks; those are explicitly BLOCKED/SKIPPED, never PASS.

Step 5.1 now also includes the multilingual Traveler Profile editor, expanded encrypted profile validation and consent-aware Pre-Booking autofill; exact-head CI passed 314/314 Worker tests and Site Validation. Step 5.1 remains NOT ACCEPTED because verified legal coverage, live D1 capture and other substeps remain incomplete. Step 5.4 Preview smoke passed its 15-locale route/fallback checks, but full language completeness and real-time website bridge acceptance remain open. Step 5.2 Android compile/unit tests passed; physical-device/offline acceptance remains open.\n\nStep 5.5: the current Preview run `53117916239` succeeded on HEAD `cbf67c5cbeca2872319d00b25bf01719a2a9785f`; integrated homepage smoke and prototype smoke passed, as did existing site browser smokes. Latest hardening adds contextual mobile-nav active state, a global Explore anchor and mobile dock geometry regression checks; its new CI run is pending. Preview log explicitly reports visa coverage and A2 authentication integration as BLOCKED/SKIPPED by `D1_DAILY_ROW_READ_LIMIT` (Cloudflare code 7500). Visa assistant correctly fails closed; no eligibility decision is returned. No paid quota was enabled. Step 5.5 remains PARTIAL until latest CI, complete regression matrix, screenshots and owner visual review pass.

## 3. Step-by-step progress and required frameworks

### Step 5.7A — Master Platform Architecture / Core Systems / Database Foundation
**Status: PARTIAL; live acceptance BLOCKED by remote D1 quota/parity evidence.**

Owner-approved scope: modular, scalable, API-driven master architecture joining accounts, Traveler Profile, search, Destination Hub/maps, My Trips, Wallet/budget, AI, community, providers, notifications, CMS, localization, Admin and merchant/partner capabilities. Maintain one canonical database/API/auth/RBAC model; prevent duplicate entities/services; track provider/source/licensing/cost/status; produce architecture, ERD/data domains, stack/infrastructure, dependency and delivery/cost records.

Substeps:
- [x] 5.7A.1 — Protect baseline and consolidate source branches into one integration branch; keep main/Production isolated.
- [x] 5.7A.2 — Create system blueprint, module registry and client-to-Worker path contract test.
- [x] 5.7A.2a — Generate a route-by-route audit worksheet for all 87 literal route matcher rows in docs/API_ROUTE_SECURITY_AUDIT.csv. This is an audit worklist only; auth/method/ownership/runtime cells remain open until reviewed.
- [x] 5.7A.2b — Review source and existing regression evidence for 87 route matcher rows (including partial source/test evidence; not full runtime certification): registration/login/session/logout, Traveler Profile CRUD, AI-sharing consent, AI chat context gating, Visa Assistant quota fail-closed behavior, FlightByte signed webhook, health, emergency geocode/nearby, affiliate click ingestion, public legal sources and legal coverage, known-flight status, airline reference search, scheduled arrivals, website translation, global visa reference catalogue, reviewed legal update feed, bounded travel-safety source registry and bounded verified visa office directory, and admin visa-office/application-route role gates, public visa intelligence validation, document-type catalogue status, external visa reference/official portal host validation and non-verification labels, atomic first-Super-Admin bootstrap, public partner onboarding submission, administrator-only partner application list/review (including partner-role denial), account-owned flight-price alert CRUD with active/daily account caps, authenticated affiliate partner postback ingestion with duplicate-safe retries, and trusted-contact relationship reads with atomic recipient-only acceptance, and the non-custodial fiat-only wallet contract, plus admin user directory pagination/filter controls and Super Admin-only role/status changes with self-change and protected-Super-Admin guards. Admin audit-log search/pagination, per-admin notifications/read markers and Super Admin-only system settings were source-reviewed; dedicated role-matrix and runtime tests remain open. Evidence is recorded in docs/API_ROUTE_SECURITY_AUDIT.csv. This is PARTIAL source/test review, not complete route security certification or remote D1 parity.
- [ ] 5.7A.3 — Complete API inventory: every client call ↔ Worker route, HTTP method, request/response schema, status/error, validation, rate limit, CSRF/CORS and timeout/retry.
- [ ] 5.7A.4 — Complete route-by-route authentication, RBAC, owner/tenant isolation, negative tests and audit-log verification. Current audit worksheet records source plus static/regression-test evidence for 87 of 87 matcher rows, source-only review for 0, and 0 OPEN worksheet rows; every route still requires applicable direct Preview evidence, and credentialed role/owner matrix plus remote D1 parity remain outstanding. Recent additions include Airport Directory, OAG/provider readiness, admin analytics/notification markers and admin Visa Rule and application-route authoring/review tests, public visa coverage/check, language catalogue, translation and vision-assistant tests, global news/search/destination intelligence and Visa Reports/Alerts owner-scope tests, FlightByte notification owner-scope tests, flight price-calendar rate-limit/cache tests, Safe Trip anonymous-authentication boundaries, and all five public visa reference/catalogue route wrappers. All 87 route matcher rows have source review plus static/regression-test evidence; this remains partial evidence, not live Preview security certification. This is not live Preview security certification.
- [ ] 5.7A.5 — Verify D1 canonical domains, indexes, constraints, foreign keys and migration order; record local/staging/production migration parity. Remote migration confirmation is BLOCKED until D1 quota permits safe reads.
- [ ] 5.7A.6 — Verify R2/KV/Queues/Cron/Pages Advanced Mode bindings and environment isolation; record binding presence only, never secret values.
- [ ] 5.7A.7 — Verify provider adapters, licensing/attribution, cost, quotas, timeouts, retry/backoff, caching and live safe responses.
- [ ] 5.7A.8 — Verify observability, redaction, alerting, backup/restore, rollback and incident runbooks.
- [ ] 5.7A.9 — Run cross-module journeys, accessibility/responsive and security regression on the exact Preview candidate.
- [ ] 5.7A.10 — Publish architecture/ERD/dependency/risk/cost register and evidence-backed PASS/FAIL/BLOCKED report.

Exit gate: no orphan client calls or missing required routes; every route's method/auth/role/ownership behavior is verified; D1 migration parity is proven; provider and environment claims have real evidence; no duplicate auth/API/database implementation; Preview end-to-end and security checks pass.

### Step 5.3 — Travel Intelligence Integration
**Status: PARTIAL; provider readiness and quota controls have CI evidence, live provider/RBAC acceptance remains.**

Owner-approved scope: integrate travel intelligence data, AI and services through source-backed APIs/providers. Track source/provider identity, freshness, licensing, cost, quota, availability and limitations. Never invent fares, flight numbers/schedules, visa rules, weather, emergency numbers, partner approvals or availability.

Substeps:
- [ ] 5.3.1 — Inventory each data domain and its authoritative/free-first provider, data rights, attribution, refresh and fallback.
- [ ] 5.3.2 — Verify flight search/status/schedules/airline/airport data and alert delivery with actual provider evidence; no fabricated schedule data.
- [ ] 5.3.3 — Verify destination data (weather, FX, local time, transport and service links) with source and timestamp.
- [ ] 5.3.4 — Verify visa/legal data ingestion, provenance, source snapshot, effective date and human review boundary.
- [ ] 5.3.5 — Verify AI grounding, freshness, uncertainty and fail-closed behavior for unavailable/unverified sources.
- [ ] 5.3.6 — Verify affiliate attribution and partner availability claims; distinguish click, booking value and approved commission.
- [ ] 5.3.7 — Complete provider health, cost/quota/limit dashboard and integration tests.

New free-tier guard: FlightByte trip-watch creation now uses one atomic D1 INSERT…SELECT quota gate capped at 3 watches per calendar month across the shared provider key; an exhausted D1 quota fails closed before calling FlightByte. Regression tests assert the fourth monthly watch is rejected without a provider request. The flight-status lookup route now also claims a global 120-lookups/month FlightByte Free allowance atomically after cache lookup; the 121st request and any D1 quota-blocked claim fail closed without contacting FlightByte. Known outstanding checks remain live FlightByte/OAG provider response and webhook verification, D1-backed legal coverage, partner postbacks/reconciliation and route-level RBAC/API-preservation runtime checks. CI success is not a substitute for those checks.

- OAG Flight Info v2 search now applies an atomic 30-uncached-requests/minute per-IP D1 gate after cache lookup; D1 quota failures return 503 without calling OAG. Regression coverage includes rate-limit and quota-fail-closed cases. Live subscription permission/response still requires credentialed runtime verification.

### Step 5.1 — Global Visa, Passport & Immigration Intelligence
**Status: NOT ACCEPTED; source discovery and Traveler Profile framework exist, but verified legal coverage remains the critical gate.**

Substeps:
- [ ] 5.1.1 — Country-by-country official government source discovery and capture (target 120+ countries); preserve source URL, content snapshot/hash, source type, language, captured time and provenance.
  - Framework implemented: Admin Discover now invokes the free public 120+ destination source catalogue in batches capped at 12; government/IGO source URLs are registered as needs-recheck candidates, never verified legal rules. Live D1 capture counts remain BLOCKED by daily quota 7500.
- [ ] 5.1.2 — Expand country-specific visa/residence document terminology from verified issuing-authority sources.
  - Traveler Profile UI foundation implemented: passport type/expiry, multiple additional nationalities and up to 10 visa/residence documents; encrypted owner-scoped storage and separate revocable AI-sharing consent; Pre-Booking links to profile management and fills blank fields only. Visa Assistant context, My Trips, export/retention and live runtime acceptance remain open.
- [ ] 5.1.3 — Build passport nationality × destination × purpose × date × residence × transit/third-country-document rules only from official evidence.
- [ ] 5.1.4 — Admin review and approval workflow for every legal rule; source discovery is not a verified rule.
- [ ] 5.1.5 — Verify official application routes, consular/VAC jurisdiction, fees, forms, biometrics and processing details; never infer or fabricate missing routes.
- [ ] 5.1.6 — Verify flight/airport/airline/transit context against real supported providers.
- [ ] 5.1.7 — Legal-change monitoring, version history, alerts and human approval.
- [ ] 5.1.8 — EN/ES/VI user journeys, mobile/API/database and fail-closed negative tests.

Last known baseline showed 0 verified visa rules, 0 verified application routes and 0 verified consular offices; refresh counts only from live D1 after quota permits. External matrix/reference data is not FSG-verified legal advice. Any missing/unverified rule must return NOT YET VERIFIED.

### Step 5.4 — 15-Language Localization & Universal Website Language Bridge
**Status: PARTIAL; locale routing and translation framework are implemented, full browser/SEO/date-currency/partner acceptance remains.**

Substeps:
- [x] 5.4.1 — Preserve EN/ES/VI native dictionary behavior. Machine translation now leaves data-fsg-i18n and module-native EN/ES/VI text untouched; native language-selector accessibility labels are localized. Regression tests protect the native path.
- [ ] 5.4.2 — Verify all 15 locales across page content, forms, errors, dynamic/API text, consent, email and search flows (not labels only). Implementation slice added: fsg-form-translation.js translates placeholders, select options, title/alt/ARIA attributes and submit-button values for the 12 non-native locales through the shared Cloudflare Workers AI transport; it never translates user-entered input values. Automated tests cover all 12 additional locales; complete page/browser coverage remains open.
- [ ] 5.4.3 — Verify Arabic RTL, layout direction, numerals, dates and currency presentation.
- [ ] 5.4.4 — Verify locale-aware URLs, language switching, canonical/hreflang and sitemap only for fully localized indexable pages.
- [ ] 5.4.5 — Verify external website language bridge for each supported affiliate/partner; preserve tracking parameters and cookies, avoid transactional/login/checkout/payment pages, and provide safe fallback.
- [x] 5.4.6 — Free-first provider policy retained: Cloudflare Workers AI using @cf/meta/m2m100-1.2b; no paid translation provider/API is integrated. Any paid provider still requires exact provider, cost, limits and reason disclosed plus explicit owner approval.

### Step 5.2 — AI Translator & Visual Travel Assistant
**Status: PARTIAL; no device-level/full feature acceptance.**

Existing foundation includes the dedicated translator page, online text translation path, browser speech support where available, phrasebook and limited text-file/OCR behavior. It does not establish native offline ML Kit, universal OCR, PDF/DOCX layout preservation or full two-way speech.

Substeps:
- [ ] 5.2.1 — Verify translator online success, missing-key/quota/offline errors and data/price controls.
- [ ] 5.2.2 — Complete voice input/output and live conversation on supported devices with permission-denied fallbacks.
- [ ] 5.2.3 — Complete reliable camera/photo OCR and visual scene/sign explanation; no unsupported Vision capability claims.
- [ ] 5.2.4 — Complete document translation only with explicit supported formats/limits and privacy review.
- [ ] 5.2.5 — Native Android/iOS offline model packs only as a separate native-app workstream; browser UI must not claim offline ML Kit.
- [ ] 5.2.6 — Complete traveler-profile contextual use with separate revocable AI-sharing consent, owner isolation and minimum necessary fields.
- [ ] 5.2.7 — Complete cross-device history/favorites and Admin usage/cost controls where approved.
- [ ] 5.2.8 — Device/browser/locale/permission/quota regression and Preview acceptance.

Partial profile foundation already in branch: encrypted owner-scoped CRUD, separate AI-sharing consent, /api/chat context only for authenticated opted-in owner, and explicit Pre-Booking autofill of blank fields. Visa Assistant, My Trips, export/edit/retention UI and full cross-module acceptance remain open.

### Step 5.5 — Mobile-First Homepage, Global Search & Navigation
**Status: PARTIAL / NOT ACCEPTED.** On candidate `904751844c9235b7c4acf612c27e6534c5ef86cb`, responsive checks passed at 320/360/390/768/1024/1440px; mobile-first prototype, homepage readiness dialog, quick actions, navigation, destination search and associated browser smokes passed. Screenshot capture now resets the anchor/hash and verifies the hero is visible at the top; the AI launcher hides when it would cover interactive homepage controls; the Quick Booking heading is spaced below the hero boundary. Screenshot artifact upload passed. Matching Pages Preview deployment and 15-locale routing passed. Remaining: owner visual review of screenshots, full locale/accessibility and real route matrix, final cross-device acceptance, plus any D1-dependent connected surfaces. Do not mark accepted from CI alone.

Substeps are defined in docs/STEP_5_5_MOBILE_FIRST_SEARCH_EXPERIENCE.md: 5.5.1 current-shell audit; 5.5.2 Home→Explore→Service prototype; 5.5.3 homepage/global-search redesign; 5.5.4 popup/navigation/accessibility hardening; 5.5.5 320/360/390px, tablet/desktop and locale browser acceptance. Preserve approved hero copy “Where Do You Want to Go?” and “Everything You Need for Your Next Journey.” Bottom nav: HOME / EXPLORE / MY TRIP / SAFETY / ACCOUNT. No Production change without owner approval.

### Step 5.6 — Marketplace & Merchant Financial Infrastructure
**Status: PARTIAL; not accepted.**

Owner-approved scope and sequence: merchant registration/branches/document upload → AI-assisted verification → store dashboard → products/catalog → orders → drivers/fulfilment → commissions → invoices → ledger → payment sandbox → reviews → Owner Admin → final QA.

Required controls:
- [ ] Shared API/database/auth and merchant RBAC; business profile, branches, services/products and documents.
- [ ] Verification states distinguish Registered, Documents Submitted, Identity/Business/License Verified, Pending and Expired. Payment/subscription never proves verification.
- [ ] Private R2 document upload, consent, access audit, retention and deletion; OCR/KYB only within lawful approved scope.
- [ ] Store portal, catalog, order and driver/fulfilment workflows.
- [ ] Commission calculation, separate invoices and auditable ledger.
- [ ] Payment sandbox only; customer pays merchant directly. No automatic deduction, customer-fund holding/transferring, escrow, pooled funds or live payment without separate explicit approval.
- [ ] Owner Admin, review/moderation, security, CI, staging and end-to-end acceptance.

### Step 5.7B — Global Search, Destination Hub & Travel Service Marketplace
**Status: NOT ACCEPTED; execute only after 5.6.**

Substeps:
- [ ] Unified Global Search routes into existing modules and clearly distinguishes live/API, affiliate, partner, community and reference content.
- [ ] Destination Hub uses shared destination/location identity and source/timestamp provenance.
- [ ] Travel Service Marketplace connects verified providers, categories, service detail and outbound booking/referral routes.
- [ ] Clearly label availability, prices, sponsored placements, partner verification and data freshness; never present unverified availability/prices as confirmed.
- [ ] Preserve affiliate attribution, locale and user trip context.
- [ ] Complete search relevance, filters, mobile UX, accessibility, security and Preview E2E tests.

### Step 5.8 — Final MVP & Global Launch
**Status: NOT STARTED; only after 5.7B is accepted.**

Final gate includes:
- [ ] Revenue/affiliate reconciliation based only on approved/confirmed/paid commission, not booking value or unapproved projections.
- [ ] Premium membership foundation with clear entitlement, billing and cancellation boundaries; no payment activation without approval.
- [ ] Security/privacy review, retention/export/deletion, abuse response, legal disclosures and operational readiness.
- [ ] Full E2E regression, performance, accessibility, security, backups/restore, monitoring and incident/rollback drills.
- [ ] Production configuration and release plan, staged rollout, post-release monitoring and rollback criteria.
- [ ] Documentation, ownership, support procedures and final handover.
- [ ] Owner reviews evidence and explicitly approves merge to main and Production deployment.

## 4. Standard evidence record required for every substep

For every checkbox above, record:
1. Exact current commit SHA and PR.
2. Files/routes/migrations changed.
3. Acceptance criteria and expected behavior.
4. Regression test name and result.
5. Workflow URL/ID and failed-step logs, if applicable.
6. Preview URL and API evidence for runtime claims.
7. D1 migration evidence by environment; quota blocks recorded as BLOCKED.
8. Provider name, source, license, cost, quota, refresh and last-success timestamp.
9. Privacy/security impact, authorization and negative-test evidence.
10. Remaining limitations and owner decision required.

## 5. Current failure / rerun ledger

- Pre-Booking profile autofill browser smoke failed twice on earlier candidates because the document-type select was initially hard-coded to visa; render() preserved that value after adding an empty option, so the autofill helper still treated the default as traveler-entered data. The fix now adds an empty initial markup option as well as localized empty options during render, and regression assertions prove the field starts unselected before profile autofill, then maps permanent_residence and immigration correctly. Re-run the browser test on the latest candidate SHA before counting this slice as passed.
- A previous platform integration contract test failed because registry metadata omitted the AES-256-GCM statement; metadata was corrected and the Visa Engine workflow passed on the subsequent candidate.
- Expanded the route audit from 9 to 25 source/test-reviewed routes; DoINeedVisa cross-check remains source-only because route-specific tests were not found. Source review identified unbounded public travel-safety source and verified visa-office directory queries; added LIMIT 500 to each and dedicated regression tests for result bounds, validation, jurisdiction filtering, read-only behavior, cache/error handling. Admin visa office/application-route handlers were source-reviewed for session initialization, admin/super_admin gates, input bounds and version/audit ownership; current auth-order regression covers initialization, but negative role integration tests remain open. Four public visa intelligence/document-type/reference/official-portal routes received source-only review; dedicated HTTP route tests are still needed. Admin bootstrap race condition fixed with guarded atomic INSERT and concurrent-request regression in auth.test.js; candidate CI and live D1 concurrency parity remain pending. Added explicit evidence for bounded health probes, emergency location provider fallback/privacy/rate gates, 15-locale affiliate click validation, legal source/coverage D1-quota behavior, known-flight lookup validation, community airline catalogue licensing/normalization, scheduled-arrival provider/license fail-closed behavior, and website-translation SSRF/redirect controls, global visa reference catalogue input normalization, minimum coverage, cache/timeouts, dataset attribution and non-verification classification, and reviewed legal update publication filtering by reviewer identity/timestamp with bounded 30-row output. No new runtime code was changed in this audit pass.
- Earlier remote D1 read/migration checks were blocked by Cloudflare daily row-read limit (error 7500). Do not bypass this quota or report remote parity as PASS. Route-level work that does not require D1 is continuing; D1-dependent parity/coverage is explicitly BLOCKED rather than repeatedly queried.

## 6. Release and reporting policy

- Do not claim an entire step complete while any mandatory substep is FAIL, BLOCKED, PARTIAL or untested.
- Keep PR #247 Draft and the integration branch isolated until all ordered steps are accepted.
- No Production deployment or main merge without explicit owner approval.
- Update this control document after each root-cause fix and acceptance run; do not silently change the required order or erase failed-run history.


### Safe Trip bounded directory reads — latest
- Added SQL `LIMIT 100` to the authenticated trusted-contact directory and accepted-contact live-share viewer directory. The live-share route retains the accepted-contact authorization predicate and two-minute freshness filter.
- Added `worker/test/safe-trip-read-bounds.test.js` to assert both hard caps, signed-in-user contact scoping, accepted-contact viewer gating and freshness filtering.
- Updated `docs/API_ROUTE_SECURITY_AUDIT.csv` for `/api/safe-trip/contacts` and `/api/safe-trip/shares` to PARTIAL_SOURCE_TEST_EVIDENCE. This is source-contract coverage; it does not replace D1-backed runtime, privacy-cleanup or rate-limit verification.
- D1 remote parity remains quota-dependent; no remote D1 read was attempted for this change. CI for the new HEAD must complete before this test is counted as passing.


### Admin operations bounded-read and authorization contracts — latest
- Added `LIMIT 20` to `GET /api/admin/settings`; the settings endpoint is intentionally a small allowlisted preferences surface, not a secrets/provider-credential store.
- Added `worker/test/admin-operations-contract.test.js` covering audit-log role gate, bounded pagination, safe sort and parameterized LIMIT/OFFSET; notifications role gate, per-admin read marker and LIMIT 40; settings admin-read/Super-Admin-write split, fixed allowlists, audit event and LIMIT 20.
- Updated the route audit for `/api/admin/audit-logs`, `/api/admin/notifications`, and `/api/admin/settings` to PARTIAL_SOURCE_TEST_EVIDENCE. These are source-contract tests, not D1-backed HTTP/RBAC runtime tests. Broad audit-log COUNT cost, audit-detail redaction, notification-read POST isolation/uniqueness and D1 parity remain open.
- No remote D1 calls were made; quota-blocked checks remain explicitly blocked. New CI must pass before counting these tests as passing.


### Run Failed triage — admin operations contract assertion
- Failed runs: Visa Engine workflow `53077065236` (HEAD `15de01dc1c05b8ebe1190bbca1a99e8ac3b9d6a2`) and `53077090007` (HEAD `3e55933719aea237133ff4853f295012d17af9fc`). Both failed at `Run Worker regression suite`; syntax validation and isolated D1 migrations passed.
- Exact failing test: `admin audit log route enforces role gate, bounded pagination and safe sorting` in `worker/test/admin-operations-contract.test.js`; 238/239 tests passed.
- Root cause: the source-contract test regex incorrectly modeled the JavaScript string concatenation in the SQL builder. The production SQL itself was not failing; the test expected `ORDER BY` concatenation text in the wrong shape.
- Fix: replaced the brittle regex with an exact substring assertion in commit `af6facc389ad5348bf0cc373a549ee2807ef17a5`.
- Required verification: wait for the new HEAD Visa Engine workflow and inspect its result. Do not mark this fix passed until the Worker regression suite succeeds. The two failures share the same test defect; the second was not a separate production-code defect.


### Staging Run Failed correlation and successful regression rerun
- Staging deployment run `53077082142` on `3e55933719aea237133ff4853f295012d17af9fc` failed at the same first step, `Validate Worker and authentication tests`, before any staging credentials, migrations or deployment were attempted. Logs confirm the identical `admin-operations-contract.test.js` assertion failure; all subsequent deployment steps were skipped. This was the same test-only defect, not a second staging infrastructure issue.
- Corrected test revision `af6facc389ad5348bf0cc373a549ee2807ef17a5` now has Visa Engine workflow `53077149022` **SUCCESS**; its Worker regression suite and local D1 migration chain passed.
- Staging workflow `53077145753` for that corrected code revision has passed Worker/auth tests, local full migration validation and credential verification; isolated staging D1 migration step is still in progress. No staging Worker deployment or live OAG proof is claimed yet.
- Site Validation run `53077149029` was cancelled by a newer revision before its first validation step; it is not a code failure and provides no acceptance evidence. A fresh current-HEAD Site Validation result is still required.


### Current CI/staging checkpoint
- Visa Engine workflow `53077172972` passed on `6206e6358e2b3d745a76fb81a0a0e238dd9f4467` after the assertion fix. This verifies the full Worker regression suite including the new Safe Trip and Admin operations contracts on that revision.
- Site Validation workflow `53077172965` is queued on the same code-equivalent revision; no overall browser/Preview pass yet.
- Staging deploy workflow `53077145753` has passed Worker/auth tests, complete local D1 migration chain, staging credentials, isolated staging D1 migrations, staging Worker deploy, live OAG schedule connection, partner application validation, A2 authentication integration, visa reference API smoke and visa sync diagnostics. The authenticated visa sync diagnostics against staging D1 is still in progress; later OAG Flight Info v2 and final staging smoke are pending. My Trips and Flight Price Alert staging checks were skipped by workflow conditions, so those slices remain unverified in this run.
- The staging failure on prior SHA was test-only and its corrected rerun has advanced through deployment; do not infer every staging acceptance criterion has passed until run `53077145753` completes.


### My Trips bounded account list and staging coverage — latest
- Added SQL `LIMIT 100` to `GET /api/trips`; list remains scoped to the authenticated account. Updated `worker/test/trips.test.js` to assert the hard SQL cap while retaining auth, ownership isolation, CRUD, validation and idempotent client-ID coverage.
- Updated staging workflow conditions so the integration branch runs A6 My Trips staging CRUD/isolation/idempotency, A7 unauthenticated Flight Price Alert guard, and OAG Flight Info v2 live schedule-through-Worker checks. These checks were previously skipped because their workflow `if:` conditions targeted only feature branches; no quota failure was involved.
- Site Validation on revision `d5b7fae...`: responsive, translation, Step 5.2 translator, Step 5.3 admin, destination search, My Trips, Flight Alerts, Pre-Booking, Visa, matching Pages Preview deployment/API bridge, anonymous auth boundaries, Global Visa Intelligence, Workers AI language catalogue and 15-locale routing all passed. A2 Preview authentication integration remained in progress at last observation; do not call the whole workflow complete yet.
- Visa Engine and staging deployment both passed on `d5b7fae...`; the staging run skipped Global Travel Intelligence, A6, A7 and OAG Flight Info v2 because branch conditions did not include the integration branch. New workflow conditions now cover A6/A7/OAG v2; current run must complete before counting them.
- Latest audit remains 85 routes with 37 OPEN; evidence status for `/api/trips` upgraded only to PARTIAL_SOURCE_TEST_EVIDENCE. The 5.7A acceptance gate is not yet met.


### Staging checks unblocked and verified — integration branch
- Corrected workflow `if:` conditions to run A6 My Trips, A7 Flight Price Alert unauthenticated guard, and OAG Flight Info v2 staging-through-Worker smoke on `build/global-integrated-platform`; they were previously skipped because only their original feature branches matched.
- Staging run `53078053266` on workflow revision `4e245d274acc37849fee2b83c560e2e2857e7c29` completed **SUCCESS**. It passed Worker/auth regression, complete local migration validation, isolated staging D1 migrations, credentials, Worker deployment, OAG schedule connection, partner application validation, A2 auth integration, A6 My Trips CRUD/ownership/idempotency, A7 Flight Alert unauthenticated guard, visa reference API smoke, visa sync diagnostics (including authenticated staging D1), OAG Flight Info v2 through the staging Worker, and final staging API smoke. Global Travel Intelligence remained SKIPPED because its branch condition was not broadened; no claim is made for that module.
- Added `LIMIT 100` to account-scoped `GET /api/trips` and asserted it in `worker/test/trips.test.js`. Visa Engine run `53078124206` passed on code revision `67a976e749f2109e5ba35b168834cc5474dc0a60`, including the bounded-trip query test.
- The next staging run `53078098526` for revision `8a71d3a47f314a9d1538b5c0baf756996fab80a9` was queued at last check to verify the updated trip-list cap through staging; do not claim this new limit has passed staging until that run finishes.
- Latest Site Validation run `53078124171` on `67a976e...` is still in progress; static/browser/Preview acceptance must complete on a current revision. Older completed browser checks remain evidence only for their own revision.


### Admin legal route authorization and bounded-queue contracts — latest
- Added `worker/test/admin-legal-routes-contract.test.js` covering administrator-only access for legal source registry, sync-failure queue, source candidate review, discovery, legal-change queue/review and source monitor routes.
- Added explicit Super Admin-only contract for global reference-data sync; it also checks the bounded batch size and audit event.
- Added contracts for source snapshot access, source-verification writes, reviewer identity forwarding and audit logging. The legal-monitor helper contracts verify fixed result caps for source registry (500), source snapshots (12) and pending legal changes (100).
- These are source-contract tests, not D1-backed HTTP/RBAC integration tests. Admin source candidate/sync-failure helper implementations, unsupported-method behavior, write rate limits and Preview role-matrix behavior still require separate review. Do not upgrade these routes to fully accepted based on static tests alone.
- Added this slice on branch `build/global-integrated-platform`; Visa Engine CI must pass on the new HEAD before this evidence is accepted. Site Validation A2 Preview Authentication remains independently in progress on the preceding candidate.


### Affiliate finance sync auditability — latest
- Added an audit event after the admin-triggered Travelpayouts finance sync completes. The event records only aggregate counts (actions, payouts, balance snapshots, failures) and skip reason; it deliberately excludes provider tokens, raw payloads, payment identifiers and comments.
- Added `worker/test/admin-affiliate-finance-audit.test.js` source-contract coverage for the admin role gate, sync invocation, sanitized audit metadata and bounded admin analytics result sets.
- This is source-contract evidence only. Live Travelpayouts synchronization, audit-write behavior under D1 failure, and role-matrix HTTP integration remain unverified. No paid provider was enabled and no money was moved.


## Latest execution update — Safe Trip authentication boundary and quota-aware CI
- Fixed a high-severity anonymous-access defect: the /api/safe-trip/* route family previously resolved user but did not enforce an authentication guard before dereferencing user.id; anonymous requests could reach a TypeError/500 path. Added an explicit 401 guard before any Safe Trip handler or D1 access.
- Added worker/test/safe-trip-auth-boundary.test.js to assert six Safe Trip routes reject anonymous callers with 401 and make zero D1 calls.
- Flight price calendar now has a 20/minute per-IP D1 rate limit, bounded isolate-local fallback only for explicit D1 daily-read quota exhaustion, a cache key covering origin/destination/month/currency/market, and a 15-minute Worker cache. Added source-contract regression coverage.
- Added authenticated owner-scoped FlightByte notification list regression coverage (LIMIT 100 and mark-read user predicate).
- Fixed Site Validation Gemini quota handling: only explicit Google Free Tier daily-request quota markers are recorded as SKIPPED with a Step Summary; routing, malformed responses and other AI errors still fail.
- Audit worksheet now records 80/85 route matchers with source plus static/regression-test evidence, 5 source-only (visa cross-check/intelligence/document types/official portals/reference data), and 0 OPEN rows. Partial evidence is not runtime certification.
- Visa Engine on prior code candidate eb5d1cc passed 287/287 tests. The latest Safe Trip auth fix is awaiting its own pull-request CI run. Staging remote migration remains SKIPPED when Cloudflare D1 daily row-read quota returns code 7500; local migrations and Worker tests continue.


## Run Failed — route registry/inventory synchronization corrected
- Site Validation 53095920549 failed in Validate JavaScript, HTML references, sitemap and Emergency Assistance, specifically platform integration contract tests 12 and 13.
- Root cause: adding the Safe Trip route-family authentication guard introduced the literal prefix matcher /api/safe-trip/, but the module registry shared API declarations and checked-in route inventory did not yet list this new prefix.
- Product authentication guard and Safe Trip anonymous tests were not the cause. Added /api/safe-trip/ to sharedApi and docs/WORKER_API_ROUTE_INVENTORY.md with source line 1477. Rerun required before marking the fix passed.



### DoINeedVisa free-tier quota concurrency hardening — latest
- Source review found a race in `GET /api/visa/crosscheck`: a separate D1 `SELECT COUNT(*)` and subsequent `INSERT` could allow concurrent requests to observe the same remaining slot and exceed the protected eight-request daily free-tier cap.
- Replaced the two-step check with one conditional `INSERT ... SELECT ... WHERE (SELECT COUNT(*)) < 8`; the handler proceeds to the provider only when D1 reports exactly one inserted row. A denied claim returns the existing explicit `CROSSCHECK_DAILY_LIMIT` state. Provider 429 remains a separate explicit status; no paid fallback was added.
- Added `worker/test/visa-crosscheck-quota.test.js` for ISO-2 validation ordering, atomic quota-claim SQL, denial handling, timeout and external-reference-only classification.
- Commits: implementation `27aaf1b0dbd7e110fc39e5207775e630f4860460`; regression test `e1738438988c34bde5b2b76ed61ca15f80096b7a`; corrected the test's SQL assertion for `COUNT(*)` in `d7d164f9a656a43a2be6d81b96023a34fb1223eb`.
- Local syntax/test execution is not available through the connected GitHub action interface in this session. The exact latest-HEAD Visa Engine/Staging workflow result has not yet been returned; this fix remains **PENDING CI**, not PASS. No RUN FAILED has been observed for these commits; no failure is inferred from an empty workflow lookup.


## Step 5.7A route review — source/test coverage completed, runtime evidence pending
- The remaining five public visa reference wrappers now have regression coverage: DoINeedVisa cross-check, visa intelligence bundle, document types, external reference data and official portal catalogue.
- The test suite verifies malformed country input is rejected before provider access, provider-key absence is explicit, issuer/transit arrays are bounded, the daily free-tier cross-check claim is capped, and external records stay classified as advisory rather than FSG-verified law.
- Route audit worksheet now records source plus static/regression-test evidence for all 85/85 literal matchers; no worksheet row remains OPEN or source-only. This does not close live Preview RBAC/ownership, CSRF/CORS, provider runtime or remote D1 parity gates.
- The new visa reference route tests and final audit reconciliation are awaiting exact-HEAD CI.


## Safe Trip abuse-control hardening — 2027-01-01
- Reviewed authenticated Safe Trip invite and GPS update handlers after the route audit identified missing abuse controls.
- `POST /api/safe-trip/invite`: added an atomic per-owner cap of 10 invitation attempts per rolling 24 hours using a conditional D1 insert and an HMAC-derived opaque rate key. The cap is checked before target-account lookup; excess requests receive HTTP 429.
- `POST /api/safe-trip/share/location`: changed the location upsert to an owner-scoped conditional `INSERT ... SELECT ... ON CONFLICT DO UPDATE`; the existing `live_locations.updated_at` row enforces a three-second minimum interval atomically. This avoids creating a new rate-limit row for every GPS sample. The write rechecks active, unexpired ownership in the same SQL statement.
- Added source-contract regression tests in `worker/test/safe-trip-read-bounds.test.js` for the atomic invitation quota, private owner key, 429 behavior, active owner-owned share and three-second GPS throttle.
- Updated `docs/API_ROUTE_SECURITY_AUDIT.csv` for both routes. Evidence remains source/test-level; D1 concurrency and authenticated Preview runtime checks are still open.
- Commits: handler `526f9ad5f9b904c4a80d45ad73773a2bb33a4c1c`; tests `cc6dabc1d962409b666a2bb7fa87e635d966c374`; audit update `1983a5d326d79c76d9b4f72f8d9130b958f8b4e6`.
- CI workflow runs were not returned for the new commits in the available GitHub workflow lookup. Do not mark the new regression tests as executed or passed; exact-HEAD CI and Preview checks remain pending. No merge or Production deployment performed.

- Additional isolated SQL syntax/behavior check executed against SQLite 3.46.1: invitation claim admitted exactly 10 of 12 attempts; GPS first write succeeded, immediate second write was rejected, and a foreign owner write was rejected. This validates SQL syntax and core conditional semantics only; it is not a substitute for Cloudflare D1 concurrency or Preview integration evidence.


- OAG search hardening implementation is now committed: uncached calls claim a per-IP 30/minute slot atomically in D1 after checking the cache. A denied claim returns 429; D1 quota exhaustion returns 503 before provider access. The OAG test suite now covers both conditions and preserves the no-fabricated-schedules rule. Exact-HEAD CI is required before marking this change passed.


## Visa application lookup calendar-date validation — 2027-01-01
- Route-by-route review found `GET /api/visa/applications` used only a YYYY-MM-DD regex. Impossible dates such as 2027-02-30 passed validation and reached the D1 query.
- Fixed by requiring a finite UTC date parse and an exact ISO date round-trip before any D1 access.
- Updated `worker/test/visa-applications-route-security.test.js`: impossible date rejected before D1, real leap day accepted, plus existing invalid country, official evidence predicates, LIMIT 30, no-store and unsupported-method checks.
- Updated the matching row in `docs/API_ROUTE_SECURITY_AUDIT.csv`; the route remains partial evidence, not runtime-certified. Preview CORS/method matrix and remote D1 parity remain open.
- Commits: handler `15dd0de90fdf0f4a6895489e42cf00fb10d38d52`; tests `180e5fccc550bf771336e363781db60fd63afffe`; audit `b1f451384fba662aa7d39f102ed4264af63a00da`.
- Exact-HEAD CI lookup must complete before this change can be marked PASS. No Production merge/deploy performed.
NaN

- FlightByte provider quota protection is now explicit for both service classes: 120 lookups per calendar month and 3 watched-flight subscriptions per calendar month across the shared free provider account. Both limits use atomic D1 claim statements, occur before provider calls, preserve cache-hit behavior, and fail closed when D1 quota prevents the allowance check. Regression coverage is included.


## Owner-requested International Secure MVP requirements — 2027-01-01
**Status: RECORDED IN ROADMAP; implementation and acceptance remain pending by module.**
- Added the detailed product requirements in `docs/INTERNATIONAL_MVP_PRODUCT_REQUIREMENTS.md`. This is a cross-cutting acceptance addendum to the existing ordered execution sequence, not a duplicate roadmap and not evidence that features are implemented.
- Product target: operational international MVP for responsive website/desktop browsers, Android and iPhone/iOS, with one canonical backend/API/database and controlled cross-device account sync. Native Windows/macOS desktop application is not in scope unless justified and approved separately.
- Added explicit affiliate-first business requirements: partner/network/direct integrations, link/deeplink/sub-ID tracking, click/redirect and partner-sourced conversion/commission lifecycle, campaign management and reconciliation. Clicks must never be represented as bookings or confirmed commission.
- Added Universal Search integrity, source/freshness/license metadata, brand/design system and owner design-approval gate before broad UI redesign.
- Added FLYSMART TRAVEL SAFE offline maps/directory/emergency/documents requirements, commercial data licensing/attribution, encrypted local-only personal documents, no fabricated emergency numbers, and real-device Android/iPhone Airplane Mode acceptance.
- Added backend/admin architecture, security/privacy controls, CI/CD/operations, cross-browser/device/integration/performance/offline/security testing, evidence-based acceptance, itemized cost/timeline proposal and handover requirements.
- Explicit exclusions reaffirmed: FLY Chain, FLY Coin, FLYUSD, blockchain, wallet, crypto payment and FlutterFlow. No paid provider, paid tier, native desktop app, Production release or unapproved spend.
- Repository baseline and reusable code must be audited before architecture/stack changes. Existing ordered sequence remains 5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B → 5.8; requirements above become acceptance criteria across the relevant steps.
- Requirements document commit: `e8178f4c88830b736aa072e112c055c628548673`.
- Next gate: complete the current repository/security audit and publish the architecture, technology, database/API/mobile diagrams, phased timeline and cost register for owner review. Figma/prototype/design approval precedes broad UI implementation. No feature may be marked PASS without current runtime/device evidence.


## Step 5.3 — Provider health and quota dashboard
- Admin Overview now includes a Provider health & free-tier limits panel backed by the read-only /api/aviation/providers and /api/aviation/schedule-provider-status endpoints.
- It displays configuration state, locally enforced FlightByte/OAG/Travelpayouts/airport request limits, cached-only fare scope, commercial-license requirement for FlightAware, Workers AI/Resend/postback/search configuration and a separate live-verification column.
- Credential presence is explicitly not shown as a successful provider probe; the panel says Not probed until a real provider response has been verified. No secret values are returned or rendered.
- The provider status endpoints and dashboard are covered by aviation-provider-readiness-security.test.js. Exact-HEAD CI and Admin browser smoke are required before completion.


- Provider health dashboard UI and source metadata are committed together; the panel reads only the read-only provider readiness endpoints and keeps all secrets server-side. Regression contract coverage is in worker/test/aviation-provider-dashboard-contract.test.js. Exact-HEAD CI and browser smoke remain pending.


- The Admin Discover implementation and its source-capture regression tests are now committed. It uses only the public catalogue, limits each invocation to 12 destinations, writes candidates for human recheck, and reports D1 quota exhaustion as SKIPPED rather than falsely claiming capture. Exact-HEAD CI is pending.


## Step 5.7A — airport directory atomic rate-limit hardening (2027-01-01)
- Route review found `GET /api/aviation/airports` used a separate D1 count followed by insert for its 60/minute IP limit. Concurrent requests could all observe a count below 60 and exceed the intended limit.
- Replaced the check-and-insert pair with one conditional `INSERT ... SELECT ... WHERE COUNT(*) < 60` claim. The handler checks affected-row count and returns HTTP 429 when the claim is denied.
- D1 daily quota/read-limit errors now fail closed with HTTP 503 and an explicit status before any FreeAirportDB provider request. No paid provider or quota bypass was introduced.
- Extended `worker/test/aviation-airport-route-security.test.js` for atomic claim semantics, quota-failure 503, validation-before-D1, bounded provider request, timeout, attribution and non-fabricated provider failures.
- Updated `docs/API_ROUTE_SECURITY_AUDIT.csv` for `/api/aviation/airports`. Evidence remains source/test-level; live D1 concurrency, Preview CORS/method matrix, remote migration parity and exact-HEAD CI remain pending.
- Commits: handler `ced50188d7e501c3aa19bade7db7162a0417c8e5`; tests `503d005866a0a8e26b0ba95839f057e26c69585b`; audit `f666afa56816e44b2066d1f725a34b7153d1da7a`.
- Visa Engine CI on the preceding progress revision `d8b3d6c`: 308 tests passed, 0 failed. Site Validation static JavaScript/HTML/sitemap/Emergency Assistance checks passed; the browser job was cancelled during responsive layout, so no overall browser/Preview pass is claimed.
- Isolated SQLite 3.46.1 syntax/limit check admitted 60 of 65 sequential claims; this is not Cloudflare D1 concurrency or Preview evidence. No merge, Production deployment or paid usage.


## Step 5.7A — My Trips write-abuse protection (2027-01-01)
- Route review found authenticated `POST /api/trips`, `PUT /api/trips/{id}` and `DELETE /api/trips/{id}` had no route-specific write limiter.
- Added a per-account HMAC-keyed atomic D1 conditional claim shared across those write methods: 60 writes/minute; rejected claims return HTTP 429.
- If D1 daily quota prevents the claim, the API returns HTTP 503 before changing trip data. Existing signed-session authentication, owner-scoped CRUD, bounded list (`LIMIT 100`) and clientId idempotent sync are preserved.
- Extended `worker/test/trips.test.js` with account-scoped 60-write cap, isolation between accounts and quota-fail-closed/no-mutation cases. Exact-HEAD CI is pending.
- Updated the `/api/trips` row in `docs/API_ROUTE_SECURITY_AUDIT.csv`. Preview method matrix, remote D1 uniqueness/migration parity and live concurrency remain pending.
- Commits: handler `1378af0e8e80ce4c04999d6caa9eceb89f0a1f4f`; tests `59a8c964841ffa5ee4fd5ce9982176a1dfd457df`; audit `13c39bae8810c671270ab120c2015add75571f91`.
- No merge, Production deployment or paid provider activation.


## Run Failed — site contract validator updated for the live free-catalogue implementation
- Site Validation run 53097679114 failed only in the static site contract validator. It still required the old source-discovery stub marker ZERO_COST_OFFICIAL_SOURCE_CATALOGUE_ONLY and the old call signature runGlobalSourceDiscovery(env).
- The source-discovery implementation is no longer a stub: it delegates to syncGlobalVisaSources, caps each batch at 12, registers unverified government/IGO candidates and skips explicitly on D1 quota.
- Updated scripts/validate_site.py to assert the new free public catalogue contract and exact Admin route invocation; paid-search prohibitions remain enforced. No product code rollback is needed.


- The site validator now checks the free-catalogue sync contract (public source index, bounded batch, unverified-candidate classification and no paid search) rather than the retired discovery stub. Rerun on the updated validator is pending.


- Route registry and integration contract corrections are committed: /api/trips/ is registered under accounts-trips and the source-discovery contract now verifies the public free-catalogue implementation instead of the retired stub.


## Dynamic route inventory correction
- The My Trips write limiter now uses an anchored path.match route for /api/trips/{id}, rather than a broad startsWith prefix. Added the regex route to the accounts-trips module registry and Worker inventory; the platform contract now explicitly checks dynamic regex matchers as well as exact and prefix matchers.


- Dynamic My Trips route ownership and inventory coverage are now included in the platform contract; the route uses a bounded ID regex and all database writes remain owner-scoped.


## Run Failed — dynamic My Trips route contract corrected
- Site Validation run 53098293672 failed test 4 because the module registry used the descriptive route /api/trips/{id}, while the source contains an anchored path.match regex rather than that literal placeholder string.
- Updated the integration contract to resolve /api/trips/{id} against the actual tripMatch regex and owner-scoped tripMatch[1],user.id database predicates. Tests 12/13 already confirm the regex route is declared and inventoried.


- Dynamic API ownership assertion now resolves the descriptive /api/trips/{id} registry entry to the actual regex handler and its user_id-scoped D1 predicates, avoiding false failure from expecting the placeholder string in source.


## Step 5.1.2 — Traveler Profile editor and consent-aware reuse
- Added a multilingual Traveler Profile editor to Visa & Immigration: passport nationality/type/expiry, legal residence, up to 10 additional nationalities, and up to 10 visa/residence documents with issuing country, category, expiry, status and entry metadata.
- Profile validation is encrypted owner-scoped storage; no passport numbers or document images are collected. Storage consent is explicit and separate from the revocable AI-sharing toggle.
- The existing /api/chat path continues to load profile context only for the authenticated owner when ai_share_consent_at is set. Pre-Booking now also exposes a Manage Profile link and fills passport expiry plus saved visa categories into blank fields only.
- Visa Assistant context, My Trips integration, export/retention controls and full runtime cross-module acceptance remain open. Do not mark the entire Step 5.1 complete yet.


- Traveler Profile editor, expanded encrypted profile schema, consent controls, Pre-Booking link/autofill, and regression tests are committed as one integrated change. Exact-HEAD Worker and browser validation are pending; Step 5.1 remains partial until runtime and cross-module acceptance pass.


## Run Failed — traveler profile legacy-shape regression fixed
- Visa Engine run 53099513669 failed the existing authenticated profile CRUD test because the expanded validator added null/default metadata to older encrypted profiles, breaking the established response shape.
- Kept backward compatibility: optional passport expiry and document category/status/entry metadata are now emitted only when supplied. New profiles retain all new fields; older profiles retain their previous JSON shape.
- The new traveler-profile-validation.test.js continues to verify multi-nationality, multi-document and no-document-number behavior.


- Legacy encrypted-profile compatibility fix is committed; exact-head regression and browser validation are pending.


## Run Failed — Traveler Profile module API ownership corrected
- Site Validation run 53099721731 failed platform contract test 5: the Visa & Immigration module declared the profile endpoints as client APIs but did not list the same Worker routes under that module.
- Added /api/traveler/profile and /api/traveler/profile/ai-sharing to the Visa & Immigration module Worker API registry. The endpoints remain owner-authenticated and consent-gated; no Worker route code change was needed.


- Visa module registry now declares the Traveler Profile CRUD and AI-sharing Worker routes alongside its frontend profile editor; exact-head site validation is pending.


## Run Failed — shared profile route registry de-duplicated in contract test
- Site Validation run 53099862362 failed test 14 because both accounts-trips and visa-immigration correctly declare the same shared profile Worker endpoints, while the contract test expected a single occurrence.
- The test now compares unique route paths and separately asserts that the Visa module declares both profile routes. Shared endpoint ownership is preserved; no runtime route or authorization code changed.


- The profile route contract now treats cross-module declarations as shared ownership and checks uniqueness of endpoint paths separately from per-module ownership.


## Execution schedule guard
The 10-day timeline is the delivery target, not a promise that quota/provider/security gates can be bypassed. When a daily quota blocks a live check, record it SKIPPED/BLOCKED with exact evidence and continue independent work. After Step 5.8, continue the original 23-step website roadmap in its recorded order (A1–A4, B1–B5, C1–C7, D1–D7); do not replace or omit it.


- Step 5.4 implementation commit cfbabe2 adds shared form/attribute localization for 12 non-native locales, protects native EN/ES/VI dictionaries, and injects the form translator into every localized HTML response. Exact-head Worker, locale-routing and Preview browser tests are pending; do not mark Step 5.4 complete yet.


## Step 5.7A — atomic official-source candidate approval (2027-01-01)
- Route review of `POST /api/admin/legal/source-candidates/review` found approval used two independent D1 writes: insert a monitored source, then mark the discovery candidate approved. If the second write failed, the source could remain registered while its candidate stayed pending; retry could create a second source record.
- Replaced the split writes with one guarded D1 batch. The source insert requires the candidate to remain `needs_review`; the candidate transition requires the newly inserted source; both statements must report exactly one changed row. The FK from candidate `source_id` to `legal_sources` is preserved by inserting first.
- Kept the existing human approval requirements: explicit confirmation, country/topic/jurisdiction/agency, separate HTTPS verification URL and bounded check interval. No candidate is automatically promoted to FSG-verified law.
- Extended `worker/test/source-discovery.test.js` to assert one transactional batch containing both guarded statements. Exact-head Visa Engine CI completed with 311 tests passed and 0 failed. Site Validation was cancelled externally after earlier browser checks; this is not recorded as a test failure or a full pass.
- Live Preview, remote D1 transaction/FK parity and full route method/CORS matrix remain pending. No paid provider, merge or Production deployment.


## Exact-HEAD CI follow-up — atomic source approval
- The first CI attempt on the source-approval change failed 314/315 because the test's fake prepared statement omitted its `sql` metadata; the assertion therefore received `undefined`. The handler was not the failing component.
- Added the missing `sql` property to the test mock in commit `58b9858667659b05282410e619892f8a2c2d1a26`.
- Exact-HEAD Visa Engine workflow `53103870430` completed SUCCESS: **315 tests passed, 0 failed**, including the guarded D1 batch source-approval regression.
- Site Validation workflow `53103870427`: static site/JavaScript validation passed; Playwright installation and browser/Preview checks were still in progress at this checkpoint.
- Staging workflow `53103866338` completed SUCCESS only because the quota gate correctly skipped remote work: Cloudflare returned D1 free-tier daily row-read limit **7500**. Local validation applied all 46 migrations successfully; remote staging migration, secret sync, Worker deployment, OAG/live integration, and dependent runtime checks were skipped. Continue non-D1 work; retry remote checks after UTC quota reset.
- No merge or Production deployment.


## Exact-HEAD Preview verification — 2027-01-01
- Site Validation workflow `53103970519` completed SUCCESS on the integrated branch. Responsive 320px–desktop, language handoff, Step 5.2 Translator, Step 5.3 Admin, destination search, My Trips, A7 flight alerts, pre-booking visa check, Visa & Immigration UI, and destination search against the matching Pages deployment all passed.
- Exact Pages Preview deployment: `https://621cd90d.flysmartglobal.pages.dev`. Advanced Mode Worker runtime, AI chat, upstream API routing, health capability evidence, anonymous/authenticated admin boundaries, non-D1 Global Visa API behavior, 102-code Workers AI language catalogue, and 15-locale routing checks passed.
- Universal Website Language Bridge smoke passed: locale-aware partner links and affiliate tracking preserved; handoff does not call paid translation APIs. Page-wide translation smoke passed Vietnamese dynamic content and Arabic RTL. Step 5.2 smoke passed voice, speaker selection, camera stop, image understanding, oversized-image rejection and honest offline state. Step 5.3 admin smoke passed sign-in, dashboard, filtering, audit, notifications and role-gated settings.
- Explicit quota blocks remain NOT PASSED: legal coverage API returned `503 D1_DAILY_ROW_READ_LIMIT`; visa assistant failed closed because reviewed D1 evidence could not be read; A2 Preview authentication integration was skipped because staging health returned the daily D1 quota response. Remote staging migration/deploy and live D1 verification remain blocked until quota reset. Do not interpret overall Site Validation success as D1-backed Visa/A2 integration acceptance.
- Preview anonymous boundary evidence: `/api/auth/me` 200; `/api/admin/overview` 401; admin visa application offices/routes 403 without an authorized session.
- No merge, Production deployment, paid provider activation or quota upgrade.


## Step 5.7A — manual visa sync quota handling (2027-01-01)
- Reviewed `POST /api/admin/legal/source-sync/run`: anonymous access is denied (401), ordinary admins are denied (403), and only Super Admin can start the fixed 12-country sync batch. Source records are restricted to the trusted TravelRequirements host/path and remain reference candidates, not verified rules.
- Found that D1 daily row-read exhaustion could escape the manual sync handler as an unclassified error. Added explicit quota detection: return HTTP 503 with `skipped=true` and `D1_DAILY_ROW_READ_LIMIT`; stop before country-record/portal fetches. Non-quota errors return a generic 503 without leaking provider details.
- Added an integration regression proving the Super Admin path is quota-gated and does not fetch country records after the D1 limit is hit.
- Exact-HEAD Visa Engine workflow for commit `7afed81f7238a081a16c9a635ae3afbff55e2d8c`: **316 passed, 0 failed**. Site Validation was still installing Playwright at this checkpoint. Staging remote migration/deployment remained safely skipped by Cloudflare D1 code 7500; all 46 migrations passed locally.
- Remaining route gaps: manual-trigger cooldown/rate limit, live Preview execution with available D1 quota, remote D1 schema parity and complete method/CORS matrix. No merge or Production deployment.


## Step 5.7A — manual legal monitor execution guard (2027-01-01)
- Route review found POST /api/admin/legal/check had the admin role gate and audit event but no per-administrator execution cooldown, unlike the official-source discovery route. Repeated manual runs could unnecessarily trigger D1/source-monitor work.
- Added an atomic one-run-per-administrator-per-minute claim in auth_attempts, keyed with an HMAC of the administrator ID. The monitor does not start unless the claim inserts exactly one row; duplicate attempts return 429.
- If D1 daily row-read quota prevents checking the claim, the endpoint returns 503 SOURCE_MONITOR_RATE_LIMIT_UNAVAILABLE and does not start the monitor. Other database errors are not hidden.
- Added a route-contract regression for role gate, atomic window, quota fail-closed response and claim-before-monitor ordering. Exact-HEAD Visa Engine workflow 53107887387 passed after the change. Site Validation 53107887431 and staging workflow 53107882458 are still running; no Preview/live D1 acceptance is claimed yet.
- This is source/test evidence only. Verify the 429/503 responses against staging D1 after quota availability; continue the remaining 5.7A route matrix. No merge or Production deployment.

## Step 5.7A — flight-alert account caps made atomic (2027-01-01)
- Route review found POST /api/flight-price-alerts used separate active-count and rolling-day-count reads followed by an unconditional INSERT. Concurrent requests could race past the intended 10-active / 20-per-day account caps.
- Replaced count-then-insert with one conditional INSERT ... SELECT that checks both account-scoped limits in the write statement. If no row is inserted, bounded count reads determine whether to return the corresponding 429. D1 quota/database errors fail closed with 503; provider/email configuration and consent validation remain unchanged.
- Added integration regressions for 14 concurrent requests at the active cap (exactly 10 create, 4 return 429) and 8 concurrent requests with 17 daily creations already used (exactly 3 create, 5 return 429). Updated docs/API_ROUTE_SECURITY_AUDIT.csv.
- Isolated SQLite 3.46.1 execution of the exact conditional INSERT admitted 10 of 14 sequential claims and rejected 4. This validates SQL shape/limit logic locally, not live Cloudflare D1 concurrency.
- Commits: source a395d665f8b548a9d2dc1e9aeced6e68f9ba0df1; active-cap tests 08f55252d90e0c2e35931855e1e41f59bd5b456c; daily-cap test 13141292af1058e12b5b6fd101f578e2b0e9dbc5; audit updates 2599ae7d51aa862c72bc0e36d3e73b406e9523fa, 29c7002947e8d52f5dd802d4ca6ed30f6e91fa56.
- CI evidence boundary: Visa Engine run 53107840921 passed on prior code head 7672f4edc4d3ad78e3639ad0ceed94ddd6381cf1, before the atomic flight-alert changes. The subsequent GitHub Contents API commits did not produce workflow runs for current HEAD 29c7002947e8d52f5dd802d4ca6ed30f6e91fa56; these changes remain AWAITING EXACT-HEAD CI.
- Staging run 53107837743 passed Worker tests and local D1 migration validation, but remote staging migration hit Cloudflare D1 daily row-read quota code 7500. Secret sync, staging Worker deployment, OAG live checks and dependent staging API tests were skipped. Overall workflow SUCCESS is not a staging deployment or live-runtime PASS.
- The earlier 53107696364 staging Run Failed (317/318) was a stale-revision test-mock mismatch: the cooldown mock searched SQL text for the bound string legal, which is not embedded in the SQL statement. The later branch revision changed the mock to target the actual -10 minutes SQL predicate; Visa Engine run 53107840921 then passed on 7672f4e. This was a test fixture issue, not a production handler failure.
- Current HEAD remains Draft/open; no merge or Production deployment. Continue Step 5.7A, and do not claim current-HEAD CI, remote D1 parity or live runtime acceptance until verified.


### Exact-head CI / Preview evidence — 2027-01-01
- Candidate SHA: `b3dded1680e8fede3182ea12038016c5138c2984`; Draft PR #247.
- Site Validation: workflow run `53126208560` / run #5397 — SUCCESS; job `164512316056`; no failed steps. Responsive layout, Step 5.5 homepage and mobile-first prototype, translator handoff, Step 5.2 translator, Step 5.3 admin, destination search, My Trips, flight-price alerts, pre-booking visa and Visa & Immigration browser checks all passed. Screenshot artifact upload passed.
- Android Translator: workflow run `53126208588` / run #272 — SUCCESS; compile, unit tests and debug APK artifact upload passed. Physical-device acceptance remains open.
- Visa Engine: workflow run `53126208554` / run #1485 — SUCCESS; syntax, isolated SQLite migrations and Worker regression suite passed.
- Exact immutable Pages Preview: `https://fbd47b68.flysmartglobal.pages.dev`. Preview deployment and Pages Advanced Mode Worker activation passed. `/api/health` returned 200 with API bridge marked proxied. Gemini chat POST returned 200 and generated the expected smoke reply using Gemini; GET correctly returned 405. Preview anonymous auth boundaries passed: `/api/admin/overview` 401; admin Visa application-office and application-route endpoints 403. Workers AI catalogue returned 102 language codes. Step 5.4 Preview smoke passed 15 locale routes, explicit English fallbacks and existing ES/VI pages.
- Preview health evidence reports D1 binding configured; FlightByte, OAG, Travelpayouts, Workers AI and Resend credentials/bindings are present where reported, but live provider verification is `not_probed`. Do not describe these as live provider connectivity.
- BLOCKED/SKIPPED due Cloudflare D1 daily row-read quota: legal coverage could not be read; visa assistant correctly failed closed with 503 and made no eligibility decision; A2 credentialed Preview authentication integration was skipped. These are not PASS. No quota bypass or paid upgrade was attempted.
- Prior Step 5.5 failure on PR #251 (`53124992536`) was traced to the local static smoke navigating to `/en/` where Python's static server returned 404, while the locale fallback is a Cloudflare Pages Advanced Mode Worker behavior. The current integrated homepage smoke uses the root route for static local browser testing; locale behavior is independently covered by the matching Pages Preview smoke. The old failed run remains in history and is not erased.
- Next work: continue independent non-D1 portions of the ordered roadmap; defer only D1-dependent checks until quota reset. Keep PR Draft and do not merge/deploy Production without explicit owner approval.


### Exact-head rerun after Step 5.5 visual hardening — 2027-01-01
- Candidate SHA `904751844c9235b7c4acf612c27e6534c5ef86cb`; PR #247 remains Draft.
- Site Validation run `53128167329` / #5403 — SUCCESS; job `164518480064`; no failed steps. The homepage screenshot capture, AI launcher collision checks, hero/quick-heading separation and all downstream browser/Preview checks passed.
- Android Translator run `53128167319` / #278 — SUCCESS; Android compile/unit tests and APK artifact upload passed. Physical-device acceptance remains open.
- Visa Engine run `53128167346` / #1491 — SUCCESS; isolated migrations and Worker regression tests passed.
- Immutable Preview `https://f5d2441b.flysmartglobal.pages.dev`: Pages Advanced Mode worker active; `/api/health` 200; Gemini chat POST generated the expected smoke reply; anonymous auth boundaries passed (admin overview 401; visa office/routes 403); Workers AI catalogue 102 codes; Step 5.4 Preview smoke passed 15 locales with explicit fallbacks and existing ES/VI pages.
- D1 remains BLOCKED, NOT PASSED: legal coverage returned 503 `D1_DAILY_ROW_READ_LIMIT`; visa assistant returned 503 and made no eligibility decision; A2 credentialed Preview integration was skipped because staging D1 quota was exhausted. No paid quota or bypass was enabled.
- Step 5.5 screenshots from artifact `18396852000` were visually inspected at 320px and 1440px. AI launcher no longer overlays the Quick Booking cards in those views; Quick Booking heading now starts below the hero boundary. Owner visual acceptance remains pending.


## 4. Execution update — 2027-01-02, exact candidate `a2747b70c34ed8ee6b3871a3732669ed4149617c`

This addendum supersedes earlier workflow-state statements above where they conflict.

- Step 5.0 registry migration collision: **FIXED IN CODE**. The integrated branch already owns migration numbers 0041–0046; the Travel Safe source/licence registry is now migration 0047. The seed records for OpenStreetMap and GeoNames remain `candidate` / `pending`, never auto-approved. Licence/version, rights metadata, reviewer and audit tables are present.
- Exact-HEAD Worker/migration workflow `53258269140`: **SUCCESS**. The isolated full D1 migration chain applied and the Worker regression suite passed, including new assertions for 0047 schema/indexes, HTTPS terms links, rights JSON, linked candidate records and non-approved review status.
- Exact-HEAD Android workflow `53258269144`: **SUCCESS**. Android application compilation and unit tests passed. This is not physical-device, offline or APK installation acceptance.
- Exact-HEAD site workflow `53258269139`: **IN PROGRESS** at last inspection. 14/31 steps completed; no failed step observed. Browser smoke had advanced to `Flight price alerts browser smoke`. Do not call it PASS until the entire workflow finishes successfully. Reinspect this exact run/job if it fails; if it is cancelled, inspect the cancellation reason before rerunning.
- Latest staging API deployment workflow for the same candidate `53258264290`: **SUCCESS**. Staging deployment success does not prove live provider or remote D1 parity.
- The prior migration collision is not a current CI failure. No failed step was present in the inspected exact-HEAD Worker or Android workflows. Site workflow remains in progress.
- Step 5.0 remains **PARTIAL / NOT ACCEPTED**: no approved real regional POI/map/routing dataset pack, configured Ed25519 trust anchor, signed pack installation and real-device airplane-mode test. A licence registry and candidate seeds are governance foundations, not a published data pack.
- Step 5.7A may continue only on independent API inventory, route security source/test review, environment/binding inventory, observability and backup/restore documentation while Step 5.0 data/signing/offline acceptance remains blocked. Do not claim route security certification: direct Preview evidence, complete credentialed role/owner matrix and remote D1 parity are still open.
- D1 daily row-read quota (Cloudflare code 7500) remains **BLOCKED** for remote quota-dependent verification. Do not repeat costly remote reads, bypass the limit, or upgrade a paid plan. Continue offline/local tests and unrelated work; retry quota-dependent checks only when the provider quota resets or an authorized alternative becomes available.

No Production merge, Production deployment, paid-provider activation, destructive D1 operation or real-money action is authorized by this update.


## 5. Execution update — 2027-01-02, Travel Safe integration candidate `dc3c0d2b3960945457223df23d9d2941961ae871`

This is the latest exact-head evidence snapshot; it supersedes older route counts and workflow-state notes above where they differ.

### Step 5.0 — Travel Safe integration slice
- Ported the previously standalone Travel Safe work into the unified `build/global-integrated-platform` branch: free/open data import/build pipeline (OpenStreetMap Overpass, GeoNames, Natural Earth), offline POI search, MapLibre/PMTiles client, offline routing graph loader, signed-pack download/verification, catalogues, source/licence registries, Admin governance panel and Worker review endpoints.
- Preserved the integrated migration sequence 0041–0046; Travel Safe registry is migration 0047 and Natural Earth's versioned terms candidate is migration 0048. All source/licence records remain pending human review; no candidate is automatically approved.
- Registry approval writes status and its dedicated audit record in one D1 batch transaction. Admin registry routes are bounded and rate-limited; only Super Admin may approve/suspend. The route ownership registry and Worker route inventory now include both Travel Safe endpoints: **89 route matcher rows (82 exact, 6 prefix, 1 regex)**.
- Exact-head workflows: Site Validation `53260091756` **SUCCESS** (33/33 job steps); Step 5.1 Worker/Visa + isolated full D1 migration smoke `53260091720` **SUCCESS**; Android translator compile/unit tests `53260091739` **SUCCESS**.
- Exact Preview `https://7e99e540.flysmartglobal.pages.dev`: responsive 320px-to-desktop, translation handoff, translator, Admin, destination search including Travel Safe offline search, My Trips, flight alerts, Pre-Booking, Visa & Immigration, Preview deployment, destination search against Preview, Pages Advanced Mode routing, AI chat handler, upstream routing, health evidence, anonymous auth/admin visa route safety, non-D1 visa APIs, Workers AI language catalogue and 15-locale routing all passed the workflow's corresponding checks.
- **Quota-blocked, not passed:** Preview legal coverage returned HTTP 503 `D1_DAILY_ROW_READ_LIMIT` (Cloudflare code 7500). Visa Assistant correctly returned fail-closed behavior; no legal eligibility decision was fabricated. A2 Preview authentication integration explicitly reported SKIPPED because staging `/api/health` surfaced the same D1 daily read quota. No paid quota was enabled and no remote D1 migration was forced.
- Step 5.0 remains **PARTIAL / NOT ACCEPTED**: public map/POI/routing catalogues are intentionally empty; no real regional pack has passed licence/provenance review, no owner-controlled Ed25519 trust anchor has been configured, no real signed pack has been installed, and real-device airplane-mode map/search/routing acceptance is outstanding. Python import/build tests, offline contract tests and Travel Safe browser smoke passing do not replace those data/signing/device gates.
- Step 5.7A remains **PARTIAL**: structural route ownership is now synchronized for 89 matchers, but full credentialed role/owner isolation Preview matrix, remote D1 migration parity, live provider/redistribution evidence and backup/restore/rollback drill remain open. The D1 daily quota is the named blocker for remote reads; continue independent architecture/security work without bypassing it.

No merge to `main`, Production D1 migration, Production deployment, paid-provider activation, paid-plan upgrade, destructive operation or real-money movement was performed or authorized.


### Step 5.7A.6 — Environment and binding inventory (source-level evidence)
- Production Worker config `worker/wrangler.toml`: D1 binding `DB` → `flysmartglobal`; Workers AI binding `AI`; production cron schedules `*/15 * * * *`, `0 */6 * * *`, `30 */6 * * *`.
- Staging Worker config `worker/wrangler.staging.toml`: isolated D1 binding `DB` → `flysmartglobal-staging`; Workers AI binding `AI`; no cron schedules (intentionally disabled to avoid quota-consuming ingestion during staging tests).
- Pages Advanced Mode `_worker.js` requires the built-in `ASSETS` binding, proxies production hostnames to the production Worker and Preview hosts to the staging Worker. The exact Pages Preview deployment passed API bridge, routing, health and AI handler checks in Site Validation `53260091756`.
- No R2 bucket binding, KV namespace binding or Queues producer/consumer binding is declared in either Worker config. Therefore R2/KV/Queues are **NOT CONFIGURED / NOT VERIFIED**, not implicitly available. Travel Pack catalogue is static and empty; no R2-hosted pack distribution is claimed. Any later R2/KV/Queues adoption requires a free-tier/cost/limit review and explicit owner approval if it could incur charges.
- Backup/restore/rollback runbook exists at `docs/OPERATIONS_BACKUP_RESTORE_ROLLBACK.md`, but its status remains **DOCUMENTED / NOT DRILL-VERIFIED**. Remote D1 quota blocks the remaining safe staging restore/migration parity work; no Production backup export or restore was attempted.
