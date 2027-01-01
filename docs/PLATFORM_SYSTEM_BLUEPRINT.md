# FLYSMARTGLOBAL — Unified System Blueprint

Status: integration architecture foundation; module runtime acceptance is tracked separately.
Branch: `build/global-integrated-platform`
Protected baseline: `backup/pre-global-integration-2026-12-31`
Production and `main`: protected; no deployment or merge is authorized by this document.

## 1. Build the whole platform before polishing individual connections

The delivery model is deliberately split into two passes:

1. **Whole-platform foundation:** consolidate the repository, define the complete module map, shared domain context, ownership boundaries, data contracts, API boundaries, provider adapters, cross-module journeys, observability, and release gates.
2. **Connection-detail pass:** verify every client-to-Worker route, method, payload, authentication rule, D1 query/migration, provider credential and real response. Fix each failing connection with a regression test.

A module is not complete merely because its page, JavaScript file, Worker route, or database table exists. The machine-readable map is `config/platform-module-registry.json`; CI checks its basic source-to-route consistency with `tests/platform-integration-contract.test.mjs`.

## 2. Target system shape

```text
FLYSMARTGLOBAL Web / Android / future iOS
                 |
       Shared Experience Context
  locale • currency • traveler • trip • auth
                 |
       Domain UI / Feature Modules
  flights • destination • visa • trips • safety
  affiliate • AI/translation • admin • budget
                 |
       Shared Frontend API Contract
  base URL • credentials • CSRF • timeout
  request IDs • schema • errors • retries
                 |
       Cloudflare Pages Advanced Mode
                 |
       Single Cloudflare Worker API Gateway
                 |
       Domain Services / Policy Enforcement
  identity & RBAC • aviation • visa/legal
  trip • safe trip • affiliate • destination
  translation • AI • admin • reporting
                 |
       Cloudflare D1 — single data model
  users/sessions • traveler/trips • alerts
  legal evidence/reviews • affiliate events
  safety consent/shares • audit/settings
                 |
       External Provider Adapters
  FlightByte • OAG • Travelpayouts
  Workers AI • weather/FX • official sources
                 |
       Scheduled Jobs / Webhooks / Operations
  source capture • flight watches • alerts
  affiliate postbacks • health • audit
```

This is the target integration contract, not a claim that every connection has already passed. The existing Worker entry point is `worker/src/index.js`; the existing Pages Advanced Mode entry point is `_worker.js`; D1 is the shared persistence layer. Do not introduce a second backend, database, authentication system or competing API deployment without a documented reason and owner approval.

## 3. Shared platform context

All feature modules must consume the same canonical context rather than independently inventing their own state:

- **Identity context:** signed-in user, role, session validity and permission decisions. Server-side authorization is authoritative.
- **Traveler context:** passport nationality/type, legal residence, other citizenships and user-declared residence/visa documents, with explicit privacy controls. Do not collect passport numbers or document scans in the initial readiness check.
- **Trip context:** origin, destination, dates, travelers, route legs, transit airports, airline/flight references and user-saved itinerary state.
- **Locale context:** selected language, supported locale, RTL direction and language-derived flight-search currency mapping (EN/USD, ES/MXN, VI/VND).
- **Money context:** original currency, minor-unit amount, FX source/time and clear distinction between reference conversion, provider checkout and FSG-earned commission.
- **Evidence context:** source URL, jurisdiction, captured snapshot, effective date, last-verified date, provenance, review state and approver.
- **Consent context:** location sharing, data retention, partner redirect/affiliate disclosure and user-controlled sharing state.

A shared context must not become a shared privacy leak: each domain returns only fields the current user and role are allowed to see.

## 4. Domain boundaries and module ownership

The registry defines the current source entry points, Worker paths, client API references, provider dependencies and known limitations for:

1. Flight Search & Discovery.
2. Flight Status, Price Alerts & Watches.
3. Destination Discovery & Dashboard.
4. Accounts, Traveler Profile & My Trips.
5. Safe Trip & Emergency Assistance.
6. Visa, Immigration & Pre-booking Readiness.
7. Affiliate Tracking, Partner Applications & Revenue.
8. Localization & Universal Website Language Bridge.
9. AI Travel Assistant & Visual Translator.
10. Admin, Governance & Operations.
11. Wallet & Travel Budget.
12. Global Search, News & Safety Sources.

Domain services own their business rules and D1 access. Other modules consume their documented API contracts; they must not query another domain's tables directly from browser code. Shared infrastructure (identity, locale, telemetry and API client) is cross-cutting and must not duplicate domain ownership.

### Explicit product boundaries

- FSG is a discovery, comparison, planning and referral platform—not the airline, booking merchant, payment processor or immigration authority.
- Provider checkout, booking, ticketing, refunds and final availability remain with the provider.
- A partner link, logo, key or UI card is not proof of commercial approval or a working API.
- Affiliate click, conversion, approved commission and payout are separate lifecycle states.
- Visa-source discovery is not verified legal evidence. Rules and application routes remain unconfirmed until official evidence is captured and an authorized human/admin approves it.
- AI may explain evidence and uncertainty; it cannot approve visa eligibility, bookings, payments or partner status.
- Wallet/budget modules remain non-custodial organizer/referral features. No customer funds, escrow, settlement, crypto custody or active token functionality.
- Safe Trip sharing is opt-in, limited-duration, revocable and not an emergency dispatch promise.

## 5. Cross-module journeys — the platform must work as a whole

### Journey A — Discover, check, compare and plan
1. Traveler selects language and starts flight discovery.
2. Selected destination feeds Destination Dashboard; no cross-origin scraping of Aviasales.
3. Traveler profile and route/transit details feed Pre-booking Visa Check.
4. The visa engine returns separate statuses for visa eligibility, airline boarding readiness and border-entry readiness.
5. User saves the destination/itinerary in My Trips.
6. Flight status/watches and price alerts attach to the correct trip and traveler.
7. Local transport, tours, stays, connectivity and insurance links use approved partner routes with attribution.

### Journey B — External partner handoff
1. User clicks a partner offer from a module.
2. FSG records a privacy-minimal click event without delaying or rewriting the provider's checkout.
3. Universal Website Language Bridge applies only a verified provider locale strategy.
4. Opaque affiliate short links and tracked/transactional URLs bypass the Reader so the partner can set attribution cookies.
5. Provider checkout and booking occur on the partner site.
6. Partner postback/finance reconciliation links provider events to click/sub-ID and records only source-confirmed commission states.

### Journey C — Evidence-backed immigration assistance
1. Discover official government source candidates.
2. Capture the source content/snapshot with jurisdiction and provenance.
3. Detect changes and queue them for human review.
4. Admin approves or rejects evidence/rule changes.
5. Rules engine evaluates only approved, current evidence and all applicable transit legs.
6. Missing, stale or conflicting evidence returns NOT YET VERIFIED.
7. Application guidance links only to verified official portals/offices and clearly states limitations.

### Journey D — Safe travel and emergency
1. Traveler opts into sharing and chooses contacts and duration.
2. Server issues scoped, unguessable, expiring share access.
3. Location freshness and sharing status are explicit.
4. Traveler can revoke/stop sharing; expiry removes access.
5. Emergency directory results must be sourced and localized; FSG does not imply dispatch or guaranteed rescue.

### Journey E — Admin and partner operations
1. Admin authenticates with a valid server-verified session and role.
2. Admin dashboards read persisted D1 data, not mock counters.
3. Source reviews, partner approvals, user changes and finance sync require server-side authorization and audit logs.
4. Sensitive credentials are checked by presence/health only; never returned or logged.

## 6. Shared API contract to standardize in the connection-detail pass

Every API call must be documented and tested for:

- HTTP method and canonical path.
- Request schema, required/optional fields, validation limits and content type.
- Response schema and status codes.
- Authentication requirement, role/ownership rule and CSRF/CORS behavior.
- Idempotency and duplicate handling for retries/webhooks.
- D1 tables/indexes/migrations read or written.
- Provider dependency, timeout, quota, retry/backoff and fallback behavior.
- Privacy classification, audit requirements and log redaction.
- Client loading, empty, error, stale and retry states.

The shared frontend API client should own base URL, credentials, CSRF token propagation, request IDs, timeout/abort, response parsing, schema validation and consistent error normalization. Feature modules should own domain-specific request/response behavior, not reimplement session or transport policy.

No blanket retry for non-idempotent writes. No silent fallback that turns missing provider data into fabricated success. No secret values in client bundles, logs, CI output or reports.

## 7. Data and migration governance

- One D1 schema and one ordered migration history.
- A migration file in Git is not proof that it has been applied.
- Record local/staging/production migration parity before any migration-dependent test.
- Back up and inspect before any destructive or data-transforming operation.
- Do not bypass Cloudflare D1 quota limits or upgrade a paid plan without explicit approval.
- Keep provider-reported monetary amounts in original currency/minor units.
- Preserve provenance, effective dates, source snapshots and reviewer audit history for legal evidence.
- Enforce row ownership and tenant isolation in SQL/API queries, not only in UI.

## 8. Execution order and gates

The owner's accepted Step 5 order remains:

`5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B`.

Do not skip, reorder or silently narrow these steps. After 5.7B, use the separate final acceptance and release gates in Sections 8–9; do not create an extra Step 5.8. The post-Step-5 master roadmap phases remain separate from the owner's Step 6–23 numbering. Detailed approved specifications for Steps 16–23 were not present in the inspected master roadmap; retrieve the owner's approved specification before implementing those numbered steps rather than inventing them.

### Stage 1 — Whole-platform integration foundation
- Reconcile all source branches and preserve the PR #239 D1/backend changes while incorporating PR #246 locale work.
- Maintain the baseline backup and keep main/Production unchanged.
- Inventory all modules, shared dependencies, client paths, Worker routes, D1 domains, provider bindings and scheduled workflows.
- Establish the registry and CI contract test added in this integration branch.
- Record known gaps and non-verified claims explicitly.

### Stage 2 — Universal Website Language Bridge
- Verify provider-specific path strategies and query/hash preservation.
- Test Aviasales/Travelpayouts, KKday, Klook, Tiqets, Kiwitaxi, Localrent and Airalo separately.
- Preserve opaque short links, affiliate markers/sub-IDs and provider attribution cookies.
- Never translate login, booking, checkout, payment, account or other transactional pages through the Reader.
- Test Reader language selection, source-language handling, unsupported HTML, redirects, quota and safe fallback.

### Stage 3 — Full API connection audit
- Compare every client call to Worker route and method.
- Verify authentication, roles, ownership, CSRF/CORS and request/response schemas.
- Verify D1 tables, indexes and migration parity.
- Verify external providers using safe real requests and actual data; verify secret presence without exposing values.
- Produce a route-by-route connection matrix with PASS / FAIL / BLOCKED and evidence.

### Stage 4 — Complete the approved roadmap modules
- Follow the exact Step 5 order above.
- Complete each module's backend, persisted data, permissions, provider truth, localization, UX states, regression and acceptance.
- Do not replace existing working features without a demonstrated root cause.
- Keep future/legally gated capabilities disabled and clearly labelled.

### Stage 5 — Preview/Staging end-to-end verification
- Deploy only the integration commit to isolated Preview/Staging.
- Verify environment routing and secret binding without leaking secret values.
- Run end-to-end journeys A–E, browser responsive/accessibility checks, auth-negative tests, provider/data freshness checks, webhook/idempotency tests and migration checks.
- Record quotas and unavailable external dependencies as BLOCKED, not PASS.
- Fix one evidenced root cause at a time and rerun the relevant regression plus full suite.

### Stage 6 — Final acceptance report
- Report every module and cross-module journey as PASS / FAIL / BLOCKED / NOT IMPLEMENTED.
- Attach commit SHA, workflow run, Preview URL, API evidence, migration evidence and unresolved risk.
- No merge to main or Production deployment until all required gates pass and the owner explicitly approves.

## 9. Acceptance definition

The whole platform is accepted only when all are true:

1. All required modules are represented in the registry and have an owner, data domain, UI entry point, API contract and dependency list.
2. No client API call is orphaned; no required Worker route is missing; every route has verified method/auth/role/ownership behavior.
3. Cross-module journeys use the same traveler/trip/locale/identity context and persist the expected records.
4. No duplicate competing API, auth or D1 implementation exists.
5. Provider integrations are backed by real provider responses and current availability/quotas; unavailable providers are explicitly blocked.
6. Legal evidence, affiliate finance and flight data remain source-grounded and are never fabricated.
7. Full CI and Preview/Staging end-to-end checks pass on the exact candidate commit.
8. Security, privacy, responsive behavior, operational monitoring and rollback procedures are documented.
9. The final report distinguishes verified facts from source presence, static contract checks and unverified assumptions.
10. The owner gives explicit approval before main merge and Production release.

## 10. Current limitations to keep visible

- The registry and its CI test establish source/path consistency only. They do not yet prove request method, authentication, D1 execution, external provider connectivity or end-to-end behavior.
- Remote D1 migration parity remains unconfirmed where Cloudflare daily row-read quota blocks the remote check; local SQLite migration smoke is not remote parity evidence.
- A2 Preview authentication integration now executes its quota preflight, but staging returned the explicit `D1_DAILY_ROW_READ_LIMIT` response and the credentialed auth/owner tests were SKIPPED, not passed. The current integration branch adds a two-account owner-isolation test for the next quota-available run.
- Full dynamic translation depends on Workers AI availability and quota.
- FlightByte/OAG live data, partner postbacks, approved commissions and provider locale behavior require environment-specific evidence.
- No Production merge or deployment is part of this blueprint.


## Shared traveler context — partial implementation, not accepted

The integration branch now has AES-256-GCM encrypted owner-scoped traveler-profile CRUD, a separate revocable AI-sharing consent flag, and `/api/chat` consumes transient profile context only for the authenticated owner who opted in. Pre-Booking now offers explicit, user-triggered autofill into blank fields; users must review/edit before submitting. It does not automatically submit a visa check or place private profile data in browser storage.

This foundation is **partial**, not full cross-module acceptance. Visa Assistant, Trip Planner/My Trips, profile edit/export UI, retention controls, complete revocation/deletion lifecycle and cross-module owner-isolation tests remain open. Passport/document numbers and scans must not be collected. Do not describe profile context as universally shared across modules.


## Step 5.5 product UX dependency

The Mobile-First Homepage, Global Search and Navigation scope is specified in [docs/STEP_5_5_MOBILE_FIRST_SEARCH_EXPERIENCE.md](STEP_5_5_MOBILE_FIRST_SEARCH_EXPERIENCE.md). The shared architecture must preserve one clear global discovery entry point while routing category-specific actions to existing modules; it must not duplicate flight inputs or fabricate unavailable services. Treat the redesign as a Preview-gated frontend work package at its position in the owner's execution order. Responsive CSS alone is not acceptance.
