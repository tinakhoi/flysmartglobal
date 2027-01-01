# Step 5.7A — Shared Platform Architecture & Integration Audit

**Audit date:** 2026-12-31  
**Baseline:** main  
**Scope:** architecture/API/D1 contracts before 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B.  
**Status:** audit completed; platform integration and acceptance remain open.

## 1. Executive result

FLYSMARTGLOBAL has a Cloudflare Pages Advanced Mode frontend/router plus a Cloudflare Worker API backed by D1. Several domain modules exist, but the account profile, locale, notifications, marketplace and admin governance are not yet unified end-to-end. A table, route, provider binding or browser smoke test is not proof that its full production workflow is complete.

## 2. Verified architecture inventory

| Layer | Evidence on main | Status |
|---|---|---|
| Web runtime | Root _worker.js handles Pages Advanced Mode, locale routing and API proxy behavior. | Present; Preview and Production are separate gates. |
| API runtime | worker/src/index.js is the Worker entry point and central HTTP router; domain logic is partly split into worker/src modules. | Functional foundation; route dispatch remains centralized. |
| Database | worker/wrangler.toml binds D1 as DB and uses worker/migrations. Main contains migrations 0001–0040. | Present. |
| AI | Worker has a Workers AI binding; translation catalogue contains M2M100 language identifiers. | Binding/catalogue present; live model success and quota require checks. |
| Authentication | Signed __Host-fsg_session cookie, session lookup, active-user check and origin validation. | Registration/login/session tests exist; authorization matrix coverage is missing. |
| Roles | user, admin, super_admin; admin handlers check roles; sensitive user/settings mutations are Super Admin-only. | Code guards exist; direct API RBAC tests are insufficient. |
| Traveler data | Visa-check inputs are transient; saving a minimal visa summary is explicit opt-in and tied to a trip. | A reusable Traveler Profile is not on main. |
| Trips | User-owned trip CRUD and flight-watch routes exist. | Present; not yet the universal profile/context contract. |
| Visa/legal | Visa engine, source discovery, legal monitor, evidence snapshots and rule review exist. | D1 quota and verified evidence coverage constrain live acceptance. |
| Wallet | Informational fiat wallet/ledger exists; API explicitly reports moneyMovementEnabled=false and crypto disabled. | Not a payment or settlement system. |
| Notifications | Flight, visa, wallet and admin notification records/routes are separate. | No single cross-product notification contract identified. |
| Translation | Native EN/ES/VI behavior, 15-locale registry/routing, M2M100 translation and website reader modules exist. | Route support is not equivalent to full translated-page coverage. |
| Marketplace | No marketplace migration is on main. | Merchant foundation exists only in an unmerged PR branch. |

## 3. Concrete blockers and risks

### P0 — Shared Traveler Profile is not integrated into main

- Main does not contain traveler_profiles.
- PR #205 proposes migration 0044_traveler_profiles.sql: one minimized JSON profile per user, maximum 20,000 characters.
- PR #205 remains open/draft and GitHub reports mergeable=false at this audit.
- Do not claim profile data is shared across Visa, AI, My Trips and other modules until schema, API, UI and consumers are reviewed and accepted.

**Required work:** resolve PR #205 mergeability; audit schema validation, ownership, consent, read/write authorization, retention and consumers; add API integration tests; verify Preview and Production after approval.

### P0 — Step 5.3 RBAC is not proven by current tests

- Worker contains explicit admin/super_admin checks and Super Admin-only controls.
- worker/test/auth.test.js primarily covers registration, login, sessions, logout and origin rejection.
- tests/step-5-3-admin-smoke.mjs is mainly static contract checking; the browser smoke stubs admin endpoints. This is not a sufficient direct API authorization matrix.

**Required work:** test unauthenticated, normal user, admin and super_admin against every admin read/write route; prove Super Admin-only mutations; prove suspended-user session revocation; prove denied writes leave D1 unchanged; assert audit events for successful sensitive actions.

### P1 — 15 locale routes do not mean 15 complete translations

- Main exposes a 15-language route/manifest contract.
- Preview smoke explicitly verifies English fallback for German and Arabic, while existing Spanish and Vietnamese pages are checked as native localized assets.
- The shared language selector fixes navigation state and .html paths, but cannot create translated page content where no localized content exists.
- Some content APIs still constrain their language input to EN/ES/VI even though the translator catalogue supports more languages.

**Required work in Step 5.4:** preserve native EN/ES/VI; implement free-first translation for the other target locales; cover dynamic labels, forms, validation/errors, account/admin, SEO metadata and website bridge; preserve RTL; show fallback only when translation cannot be produced. Test rendered text, not only URL prefixes or selector options.

### P1 — Traveler Profile and marketplace migrations are not in main

- PR #213 proposes migration 0045_marketplace_business_foundation.sql for businesses, members, applications, branches, documents and store profiles.
- PR #213 remains open/draft. The migration is only a merchant organization/registration foundation; it does not establish complete product catalogues, orders, payment processing, refunds, disputes or settlement.
- PR #205's traveler profile migration is also pending.

**Required work:** review schema and authorization independently; do not build 5.7B consumers against tables that are not merged, migrated and production-verified.

### P1 — Notification and event contracts are fragmented

Feature-specific notification tables/routes do not yet provide one canonical notification envelope for account, trips, visa changes, flight status, wallet, marketplace and admin events.

**Required work:** define a shared event/notification contract with actor, owner, event type, source module, entity reference, locale, delivery/read state, idempotency key and timestamps; migrate consumers incrementally.

### P1 — API dispatch is centralized

The Worker entry point owns a large route dispatcher. Domain logic is partly modularized, but authentication, routing, CORS, error mapping and several workflows remain interwoven.

**Required work:** add route-level contract tests and a route inventory before refactoring. Extract cohesive route groups behind stable contracts; avoid a high-risk rewrite without behavior coverage.

### P1 — D1 quota is an operational acceptance blocker

The latest Preview run returned HTTP 503 with D1_DAILY_ROW_READ_LIMIT from /api/legal/coverage. This is a quota block, not a visa-data pass and not evidence that the API bridge is broken. Avoid repeated live probes while quota is exhausted; report quota-blocked acceptance distinctly.

### P2 — Wallet remains informational and non-custodial

The API explicitly reports money movement disabled and crypto disabled. The ledger schema alone is not permission to accept, hold or transfer funds. Any payment provider, fees, settlement or regulated functionality needs separately reviewed scope and explicit approval.

## 4. Shared contracts required for Step 5.7B

1. **Account identity:** immutable user_id; role and account status from the server session only.
2. **Traveler Profile:** consented, minimized profile; version and updated timestamp; field-level validation; no passport/document numbers or identity scans in profile JSON.
3. **Trip:** trip_id, owner user_id, origin/destination, dates, route legs, locale and lifecycle timestamps.
4. **Locale:** canonical locale code, content locale, fallback flag, text direction and translation status. Route locale must not be misrepresented as content locale.
5. **Event:** stable event ID/idempotency key, actor, owner, module, entity, event type, payload schema version and timestamp.
6. **Notification:** user, event reference, channel, locale, delivery state, read state and timestamps.
7. **Evidence:** source URL, jurisdiction, source type, snapshot/hash, retrieval time, effective dates, verification state, reviewer and audit reference.
8. **Marketplace business:** business/member/branch/application identifiers, verification lifecycle and publication state. Public listing requires approved lifecycle.
9. **Audit:** actor, action, target, reason/details, timestamp and correlation ID for sensitive changes.

These are target contracts, not claims that all tables or endpoints already exist.

## 5. Required implementation order and gates

| Order | Step | Acceptance gate |
|---:|---|---|
| 1 | 5.7A | Contract inventory, dependencies, blockers and migration ownership documented. |
| 2 | 5.3 | Direct API RBAC matrix, approval workflows, audit coverage, safe retries and admin reporting tests. |
| 3 | 5.1 | Official evidence capture/review; fail-closed visa checks; verified routes/offices; live D1 check when quota permits; no invented data. |
| 4 | 5.4 | EN/ES/VI regression; 15 target locales actual-content coverage; RTL; forms/dynamic text/SEO; website translation bridge; free-first policy. |
| 5 | 5.2 | AI translator, visual assistant, voice and offline capability tested against provider limits; paid services require prior approval. |
| 6 | 5.5 | Responsive homepage/navigation browser tests; approved assets; Pages Preview deployment. |
| 7 | 5.6 | Merchant KYB, branches, catalogue, orders, fulfillment, ledger/payment boundaries, disputes and audit; no live money movement without approval. |
| 8 | 5.7B | End-to-end account/profile/trip/locale/event/notification/partner/admin integration; regression, Preview and Production verification. |

## 6. Non-negotiable release checks

- Inspect the exact failed job/step logs first; fix the cause and add a regression test before rerunning.
- Run targeted unit/integration tests, relevant CI and browser smoke on the exact commit.
- Verify the immutable Cloudflare Pages Preview URL and matching API environment.
- Check D1 migration ordering, SQL execution and compatibility before production migration.
- Verify Production only after explicit approval.
- Record provider/quota/license blockers as BLOCKED, never passed.
- Never promote third-party visa references to FLYSMARTGLOBAL-verified legal rules without official evidence and human/admin review.
- Never expose secrets or add paid providers without exact cost/limits/reason and explicit approval.

## 7. Audit disposition

**5.7A audit:** completed as a documentation/inventory checkpoint.  
**5.7A platform integration:** not complete.  
**Next active step:** 5.3 — implement direct API RBAC/approval/audit regression coverage and close the governance gaps.  
**No merge or Production deployment is authorized by this audit.**
