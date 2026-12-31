# FLYSMARTGLOBAL — Integrated Platform Build

Status: integration foundation / not production-ready.
Baseline snapshot: `54db512c8cca3baeae4fdd898260a430d8cffcc5`.
Protected baseline branch: `backup/pre-global-integration-2026-12-31`.
Integration branch: `build/global-integrated-platform`.

## Objective

Build one coherent, deployment-ready FLYSMARTGLOBAL platform on the existing repository and stack. This is a coordinated implementation package, not a monolithic source file. Reuse existing modules and contracts; do not replace working features without evidence.

## Integration principles

1. Keep `main` and the saved baseline unchanged while integration is in progress.
2. Consolidate overlapping work before adding new implementations. In particular, review PR #239 (D1/backend/partner validation) and PR #246 (15-locale translation) for overlapping worker, workflow, and browser-runtime changes.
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

Do not invent the detailed contents of Steps 6–23. Retrieve their approved specifications from the owner's existing project records before implementing them.

## Consolidation work packages

### A. Baseline and existing implementation inventory
- Record the baseline SHA and retain a recoverable branch.
- Inventory current modules, routes, worker handlers, D1 migrations, secrets/bindings (names only; never expose secret values), workflows, tests, and deployment targets.
- Map each roadmap acceptance criterion to existing code, missing work, tests, and dependencies.

### B. Existing PR consolidation
- Audit PR #239 and PR #246 against the same base and inspect file-level overlap.
- Resolve conflicts by preserving the stronger tested behavior and adding regression tests.
- Do not merge either PR into `main` as a shortcut; integrate on this branch and validate as one change set.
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
