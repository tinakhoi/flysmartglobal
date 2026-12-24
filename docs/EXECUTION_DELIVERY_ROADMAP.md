# FLYSMARTGLOBAL — Execution & Delivery Roadmap

**Status:** Active execution plan  
**Working branch:** `release/marketplace-staging-on-main`  
**Production boundary:** No production merge, deployment, D1 migration, Worker secret change, payment activation, or crypto operation without explicit owner approval.

## Delivery rules

1. Deliver working functions, not mock screens or feature labels. A capability may be labelled **Available/Book/Booking** only after its provider connection, real user journey, tracking, error handling, and acceptance tests have passed.
2. Unapproved, unavailable, or unverified partners remain configurable source-code adapters/stubs and are visibly labelled **Partner integration pending**. Never fabricate inventory, prices, ratings, availability, conversions, or commissions.
3. Complete one module at a time. Inspect source/history, define acceptance criteria, implement the smallest focused change, run automated tests, test responsive/mobile behavior, inspect the diff, and record evidence before moving on.
4. Merge/deploy only after that module's acceptance gates pass. Production actions remain separately approval-gated.
5. Treat provider credentials, affiliate approval, legal eligibility, data rights, and payment-provider availability as external dependencies; do not claim these are solved by code alone.
6. Mobile web is a first-class target: responsive layouts, accessible forms, touch targets, loading/empty/error states, safe navigation, and tested flows at narrow viewport sizes. Native mobile apps are a separate deliverable if/when a supported app distribution pipeline is approved.

## Workstreams, accountable roles, indicative schedule

The roles below are delivery responsibilities, not a claim that named employees or an external developer team have been assigned. Durations are planning estimates after dependencies are available; blocked partner approvals do not count as completed engineering.

| Phase | Primary accountable role | Supporting roles | Indicative effort | Required outcome |
|---|---|---|---:|---|
| 0. Baseline, platform foundation and security | Technical lead / Backend | QA, Frontend, DevOps | 1–2 weeks | Stable account/API/data foundations, migration safety, auth and security regression suite, staging acceptance |
| 1. Booking and provider adapter framework | Backend / Integrations lead | Frontend, QA, Affiliate operations | 2–4 weeks | Reusable provider registry, search/deep-link contracts, real provider journeys for approved providers; honest pending states for others |
| 2. Affiliate management, attribution and revenue | Affiliate / Data lead | Backend, Finance operations, QA | 2–3 weeks | Partner IDs, click attribution, conversion imports/postbacks where supported, commission ledger, reconciliation and reports |
| 3. Smart Trip Planner and My Trips | Product / AI lead | Backend, Frontend/Mobile, QA | 3–5 weeks | Saved trips, itinerary lifecycle, budget/options, group/family planning, AI safety and provider handoffs |
| 4. International product quality and growth readiness | Frontend/Mobile lead | Security, Performance, SEO, QA | 2–4 weeks | EN/ES/VI quality, responsive acceptance, performance, SEO, accessibility, observability and trust controls |
| 5. Premium AI subscription (cross-cutting commercial release) | Payments / Backend lead | Product, Security, Finance, QA | 2–4 weeks after provider selection | Free/Premium entitlements, secure checkout, subscription lifecycle, cancellation, refunds/webhooks and audit trail |

**Schedule note:** Phases can have engineering preparation in parallel only where this does not bypass the one-module-at-a-time acceptance gate. Partner approval, API access, legal review, content/data licensing, and payment-provider onboarding can extend calendar time.

## Phase 0 — Platform foundation and security (current gate)

**Scope**
- Registration, email verification, login, password recovery, owner-scoped sessions and sign-out/revoke controls.
- API origin/CORS/CSRF and request-size controls; server-side authorization; rate limiting and safe error handling.
- D1 schema/migrations, backup/rollback plan, environment separation and staging-only deployment controls.
- Account, support, partner/admin permission boundaries; audit events for privileged actions.
- Mobile form labels, keyboard/autocomplete behavior, accessible live status, narrow-screen layouts.
- CI: JavaScript/site validation, Worker security tests, isolated SQLite migration/integrity checks, SEO checks.

**Acceptance**
- Tests pass on the exact candidate SHA.
- Auth tests cover verified/unverified users, invalid/expired tokens, password reset, session ownership/revocation and abuse limits.
- All migrations apply to an isolated test database and schema/foreign-key integrity checks pass.
- Staging API/browser/mobile smoke tests pass before phase sign-off.
- No production D1/Worker/Pages change is part of this gate.

## Phase 1 — Booking and provider adapters

Build a provider-neutral contract: provider registry, supported service/country/market, capability flags, search/deep-link builder, tracking parameters, health/approval state, attribution metadata, error mapping and last-verified timestamp. Never scrape or expose provider inventory without permission.

### Service groups and target providers

| Service | Target providers | Minimum real journey |
|---|---|---|
| Flights | Aviasales; Skyscanner (only if approved); Kiwi.com; Trip.com | Origin, destination, dates, passengers; provider-backed results or clearly identified handoff; Compare/Book deep link with affiliate attribution |
| Hotels | Booking.com; Agoda; Expedia; Trip.com; Stay22 | Destination, check-in/out, guests; provider-supplied content only; View Deal/Book handoff with attribution |
| Tours & activities | GetYourGuide; Viator; Klook; KKday; Tiqets | Destination/interests; genuine product details, price/duration/reviews/cancellation only when supplied; exact product deep link |
| eSIM | Airalo; Holafly; Saily; Yesim | Country, data/duration/price only from current provider data; Buy eSIM handoff |
| Airport transfers | Welcome Pickups; Kiwitaxi; GetTransfer | Airport, destination, date/time, passengers; validated provider handoff |
| Car rental | DiscoverCars; Localrent; QEEQ; EconomyBookings | Pickup/drop-off, dates/times; vehicle/terms only from provider data; Compare/Rent handoff |
| AI premium services | FLYSMARTGLOBAL Free/Premium | Planner entitlements and account-gated premium features; payment flow only after payment provider approval |

### Provider onboarding order

1. Travelpayouts central platform: https://www.travelpayouts.com/ and https://www.travelpayouts.com/brands-directory/
2. Direct programs: Expedia Group (https://partner.expediagroup.com/), GetYourGuide (https://partner.getyourguide.com/), Viator (https://partnerresources.viator.com/), Klook (https://affiliate.klook.com/), Airalo (https://www.airalo.com/affiliates), DiscoverCars (https://www.discovercars.com/affiliate), Welcome Pickups (https://www.welcomepickups.com/partners/).
3. Verify current eligibility, country coverage, tracking method and terms for Booking.com, Agoda, Skyscanner, Kiwi.com, KKday, Tiqets, Kiwitaxi, Localrent and other providers before applying.

Prepare a consistent partner application pack: company/platform description, affiliate/intermediary model, live website and product status, target markets, audience/traffic evidence (never invented), acquisition/marketing plan, compliance/disclosure approach, support contacts and expected integration method. Approval is not guaranteed.

**Booking acceptance**
- Provider approval and credentials documented for the relevant market.
- Search request is validated and produces live provider data, or a truthful handoff when only deeplink is supported.
- Correct destination/product/search parameters and affiliate tracking survive the redirect.
- Click event recorded with a non-sensitive correlation ID; no passport/payment data captured.
- Empty, unavailable, timeout, provider outage, invalid date and unsupported-market states handled.
- No stale/estimated price represented as live; source and checked time shown where applicable.
- End-to-end test completed on desktop and mobile before the capability is called Available.

## Phase 2 — Affiliate Management System and revenue

**Core entities:** partners, programs, approval/status, affiliate identifiers, tracking templates, deep-link rules, campaigns/subIDs, click events, conversion events, commission entries, reversals, payout/reconciliation records and audit log.

**Functions**
- Configure partner/program IDs without hardcoding credentials in client code.
- Generate and validate partner-specific deep links; preserve supported attribution parameters.
- Track outbound click with timestamp, service, provider, campaign, anonymous/session correlation and consent/legal basis where required.
- Import conversions through approved postbacks, APIs, feeds or manual statements; deduplicate and validate signatures where supported.
- Distinguish estimated, pending, approved, rejected, reversed and paid commission.
- Reports by partner, service, market, campaign and date; export and reconciliation against partner statements.
- Privacy retention, access control, auditability and fraud/anomaly flags.

**Acceptance:** test click-to-conversion attribution with partner sandbox/test events or documented partner evidence; deduplication and reversal tests; reports reconcile to imported source records. If a provider does not expose conversion data, report clicks only and mark conversion/commission reporting unavailable—not zero or fabricated.

## Phase 3 — AI Smart Trip Planner and My Trips

- Free: basic itinerary, destination discovery and basic service search/handoff.
- Premium: deeper personalization, budget optimization, multiple itinerary options, saved trips, group/family planning and enhanced assistant.
- My Trips: create/edit/duplicate/archive trips; dates, destinations, travelers, itinerary items, notes, booking references supplied by user/provider, reminders and share permissions.
- AI must cite/identify data freshness and distinguish verified provider facts from suggestions. Never claim a booking is confirmed unless confirmed by the provider.
- Safe handling of user data, consent, retention/deletion, prompt-injection-resistant provider content and clear AI limitations.
- Premium subscription: entitlement checks server-side, hosted/tokenized payment by an approved processor, signed webhook verification, idempotency, renewals, cancellation, refunds/disputes and receipts. Do not store raw card details.

**Acceptance:** end-to-end tests for free and premium entitlements, itinerary persistence/ownership, group access, timezone/date boundaries, AI failure/fallback and subscription lifecycle in payment sandbox; mobile tests pass.

## Phase 4 — International quality, mobile, security, performance and SEO

- EN/ES/VI content completeness, correct locale/date/currency/timezone behavior and no mixed-language critical flows.
- Mobile-first responsive behavior, accessibility, form validation, keyboard support, touch targets, loading/empty/error/offline states and safe external handoffs.
- Performance budgets and measurement (Core Web Vitals where measurable), image/font/script optimization, caching and graceful degradation.
- Technical SEO: canonical/hreflang, sitemap, structured data matching visible content, indexation controls and no fake inventory pages.
- Security review: dependency scanning, secrets hygiene, authorization tests, abuse controls, CSP/security headers, logging without sensitive data, incident and backup/restore procedures.
- Trust: affiliate disclosure, provider identity, source/freshness labels, contact/support, privacy/terms/refund responsibility and transparent booking handoff.

**Acceptance:** automated audits plus representative real-device/browser tests at narrow and wide viewports; no critical/high security issue left unresolved; performance/SEO evidence recorded.

## Cross-cutting operational dashboard

Track each module as: **Not started / In progress / Blocked by external dependency / Implemented—tests passed / Staging accepted / Production approved**. Record owner role, commit/PR, test run, evidence, unresolved risks and next dependency. Never mark a phase complete based only on code merge or a successful build.

## Current verified checkpoint

- Candidate branch: `release/marketplace-staging-on-main`
- Candidate PR: #67 (Draft; not merged).
- Commit `8a025385956770c7e204f80cbe16603fcee80f01`: CI run #1458 passed (site/JavaScript validation, Worker security regression tests, isolated D1 migrations/integrity, multilingual SEO audit).
- Cloudflare Pages branch preview was reported deployed by the GitHub integration.
- Live staging Worker/API, real email delivery, provider affiliate conversions, real booking completion and physical-device acceptance are **not** verified by that CI run.
- The separate staging D1/Worker deployment workflow requires remaining staging environment configuration and explicit safe staging credentials. Production D1 and Worker remain untouched.
- PR #59 and PR #68 remain unmerged; do not merge either as part of this roadmap.
