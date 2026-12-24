# FLYSMARTGLOBAL — Master Module Register
**Last reviewed:** 2026-12-24  
**Candidate code acceptance baseline:** PR #67, Draft, SHA `d11f4c7f4982d921ad3a6741b34360ffd91b9df8`  
**Owner:** Product owner / FLYSMARTGLOBAL. Developer role is implementation support; no unconfirmed employee assignment is implied.

## Status vocabulary
Not Started · Planning · In Development · API Integration · Testing · Requires Fix · Ready for Review · Approved · Live · Maintenance.

A separate blocker field records external dependencies. A feature is not Live until production and acceptance evidence are verified.

## Active work register

| ID | Module / deliverable | Priority | Status | Blocker / remaining acceptance |
|---|---|---:|---|---|
| GOV-001 | Master product vision and 12-ecosystem roadmap | P0 | Ready for Review | Owner review of roadmap; no deployment required |
| GOV-002 | Central technical architecture | P0 | Ready for Review | Keep synchronized with implementation |
| GOV-003 | Master module register and ten-step workflow | P0 | Ready for Review | Update after each verified module |
| ENV-001 | Isolated staging Pages/Worker/D1 | P0 | Planning | Provision and configure staging; no migration/deploy run yet |
| AFF-001 | Affiliate link registry and admin manager | P0 | Testing | CI passed on candidate SHA; staging migration/API and real browser tests remain |
| AFF-002 | Provider-confirmed conversion and commission reconciliation | P0 | Planning | Requires approved partner postback/API/report access |
| DATA-001 | Global source/provenance/verification management | P0 | In Development | Existing marketplace source/moderation foundations; consolidate provider/source freshness and admin workflows |
| SEARCH-001 | Global Search across travel/service categories | P0 | Testing | Existing search foundations; cross-category coverage, result contracts, error states and device QA remain |
| DEST-001 | Global Destination Hubs | P0 | In Development | Existing destination/dashboard foundations; complete sourced coverage and page acceptance |
| TRIP-001 | My Trip multi-destination management | P1 | In Development | Existing trip foundations; validate persistence, ownership, sharing, reminders and mobile flows |
| SAFE-001 | Emergency and travel assistance | P1 | Testing | EN/ES/VI route persistence, accented/country-qualified geocoding, ambiguous-location selection, nearby-service fallback and Mexico City-only C5 resources pass CI on `d11f4c7f4982d921ad3a6741b34360ffd91b9df8`; staging Worker/live provider and real destination-coverage verification remain blocked pending staging approval |
| PART-001 | Partner/business portal and marketplace | P1 | In Development | Existing applications/moderation; document security and partner roles remain |
| BIZ-002 | International business registration, verification and self-service dashboard | P1 | Planning | Extend PART-001; secure documents, organization roles/invitations, complete application lifecycle and tenant-isolation acceptance required |
| SPON-001 | Sponsored listings, configurable packages and destination/category targeting | P1 | Planning | Requires approved listings, campaign inventory, visible Sponsored labels, payment provider, billing terms and sandbox tests |
| OFFERS-001 | Coupon, promotion and offer registry | P1 | Planning | Provider-issued evidence, destination/market eligibility, expiry, terms, affiliate policy and moderation required |
| PREMIUM-001 | Traveler Free/Premium membership and entitlements | P1 | Planning | No paid benefits advertised until server-side entitlements, PSP webhook lifecycle, cancellation and refund tests pass |
| PAY-001 | Secure checkout, business billing, subscriptions and payment ledger | P0 | Planning | PSP not selected; requires merchant-country eligibility, hosted checkout, signed webhooks, idempotency, refunds and tax review |
| REV-001 | Affiliate, sponsored, business subscription and Premium revenue reconciliation | P0 | Planning | Requires provider conversion/postback evidence and separate gross/net/refund/fee/commission ledgers |
| API-001 | Central API/provider registry and health monitoring | P0 | Planning | Define provider inventory, credentials references, limits, cost, expiry and health alerts |
| CONS-001 | Consent management and privacy preference center | P0 | Testing | First EN/ES/VI preference manager added; consent tests pass CI; still needs region-aware rules, server-side consent audit, withdrawal evidence and browser/device acceptance |
| SUPPORT-001 | Contact Center, support ticket handling and email outcome reporting | P0 | Testing | Public ticket validation, crypto category, independent customer/admin email outcomes, provider failure persistence, reply persistence, and unauthenticated admin denial pass CI on `e27a9cd58e994ac3fead4b56859b3b6f2b678483`; live Resend sender/domain, secrets, attachment delivery, and real inbox receipt remain unverified pending staging approval |
| MKT-001 | GA4/Search Console/ads conversion and UTM infrastructure | P1 | Not Started | Needs consent layer, property ownership, tag IDs and test evidence |
| SEO-001 | Multilingual destination/service SEO | P1 | In Development | Existing SEO foundations; verify indexation, content quality, Search Console |
| LAND-001 | 12 marketing landing pages | P1 | Planning | Build only with accurate service scope, CTA, disclosures and measurement |
| MKT-002 | Marketing/admin performance dashboard | P1 | Not Started | Requires analytics events and partner-confirmed conversions/cost data |
| AI-001 | Smart Trip Planner and AI travel assistant | P2 | In Development | Existing UI/foundations; live data and server-side integration acceptance remains |
| MOBILE-001 | Responsive web and future native mobile apps | P1 | Testing | Existing responsive foundations; no physical Android/browser acceptance evidence in current checkpoint |
| MOBILE-002 | Mobile-First Homepage, five-item navigation, service taxonomy and responsive UX acceptance | P0 | Testing | Twelve EN/ES/VI service categories; five-item dock, desktop/mobile Explore targets, Account/Safety Planner/My Trip/My World/AI dialog focus handling, and third-party aircraft-map localization pass GitHub Actions PR validation on `fb130df5d60193021391735ec3e8f1277718afab` (run `51664191814`), including Chromium viewport/interactions at 11 widths from 320–1440px. Geocoder numeric-address ranking and exact-country prioritization pass Worker regression tests in the same run. Physical Android/iOS acceptance and manual assistive-technology review remain open |
| CRYPTO-001 | Crypto information/referral ecosystem | P1 | In Development | Information-only; custody, transfer, exchange, payment execution and token issuance remain disabled |
| MONEY-001 | Money & Payments: currency, ATM, remittance, crypto places and travel finance | P1 | Phase 0 in progress | Global EN/ES/VI hub route and navigation added on release candidate; homepage currency reference tool reused; ATM/provider data integrations and live financial locations remain pending approved licences/access |

## Money & Payments
See [Money & Payments Architecture](MONEY_AND_PAYMENTS_ARCHITECTURE.md) for the shared provider/location/map architecture, data-source assessment, verification states, category behavior, compliance boundaries, effort and budget scenarios.

## Commercial ecosystem blueprint\nSee [Integrated Commercial Ecosystem Blueprint](INTEGRATED_COMMERCIAL_ECOSYSTEM_BLUEPRINT.md) for the unified traveler/partner/admin architecture, verified-vs-pending affiliate inventory, flight comparison criteria, coupon/offer governance, Sponsored listings, Premium membership, payment controls, phased effort estimates and release gates.\n\n## Task record template
For every new task, add:
- Task ID / title / purpose / scope / acceptance criteria.
- Priority and accountable role.
- Start date / target date (TBD if unknown).
- Required status and external blocker.
- Frontend / backend / database / API / source work.
- Remaining work, risks and proposed fix.
- Test command, run URL/ID, result and exact commit SHA.
- Browser/device evidence, or explicit Not Tested.
- Review/approval and release record.
- Last updated and maintenance owner.

## Mandatory gates
- Do not move a task to Ready for Review without acceptance evidence.
- Do not move to Approved without owner review where required.
- Do not move to Live without verified production deployment and real user-journey acceptance.
- If any required test fails, set Requires Fix and stay on that module.
- Do not claim mobile/device testing when only CI or source inspection has occurred.


## MOBILE-002 — Mobile-First Experience & Responsive UX
**Requested brief:** 2026-12-24. **Status:** Planning; implementation starts only after the active Contact Center/email module passes its current acceptance gate.

### Scope
- Mobile-first homepage hierarchy: FLYSMARTGLOBAL brand, prominent Global Search, primary service shortcuts, grouped service cards, concise value proposition and clear CTAs.
- Exactly five primary mobile dock destinations: Explore, Flights, My Trip, Safety, Account. Secondary functions (including My World/Destination discovery, Travel Buddy, Wallet, Partner and Admin tools) belong in relevant pages/menus, not as extra primary dock items.
- My Trip owns itinerary, saved booking references, destinations, checklist and essential trip information. My World becomes destination discovery/context; avoid duplicate lists or competing entry points.
- Group service taxonomy: Flights; Hotels & Accommodation; Car Rental & Transportation; Airport Transfers; Tours & Activities; Travel Insurance; eSIM & Connectivity; Money & Crypto Travel; Destination Guides; Emergency & Travel Assistance; Immigration & Driving Information; Local Services & Marketplace.
- Review every floating control, AI assistant, search overlay, dialog, menu and popup for collision, explicit open/close, Escape handling, focus management, scroll locking and safe-area placement.
- Apply a coherent design system: typography, spacing, card geometry, icon/label consistency, accessible contrast, readable text and touch targets.
- Verify service truth labels: Available, Partner Integration in Progress, Coming Soon. Audit Live Flight Tracker and Travel Rescue wording against actual data and operational state. Never imply a live feed or emergency response service without proof.
- Keep Admin Dashboard inaccessible to ordinary visitors; navigation visibility is not a substitute for server-side authorization.

### Required responsive matrix
320, 360, 375, 390, 414, 430 CSS px; tablet portrait/landscape; desktop wide and narrow. Verify no horizontal overflow, overlap, clipped controls, broken content, unusable widgets or inaccessible overlays. Include EN/ES/VI and slow/blocked third-party-script states.

### Acceptance evidence
1. Before/after screenshots for homepage and core journeys at representative narrow phone, large phone, tablet and desktop sizes; use the same routes and viewport dimensions.
2. Automated responsive/layout and navigation tests, plus browser-level interaction tests when a browser runner is available.
3. Manual Android/iOS/browser checks only when an actual device/browser session is available; otherwise mark Not Tested and retain the blocker.
4. Test Global Search, flight widget, My Trip, Safety, Account, language switching, More/secondary navigation, AI panel, search dialog and all close paths.
5. Confirm five and only five primary mobile navigation destinations, correct active state, working destinations, keyboard/focus behavior and no admin link for ordinary users.
6. Desktop functional regression evidence and a reviewed source diff showing no unrelated changes.
7. Remaining-bug register with severity, reproducible steps, owner/dependency and status.

### Non-goals / safeguards
- Do not replace the existing Aviasales widget, attribution identifiers or verified working flows during visual refactoring.
- Do not invent service availability, prices, tracking feeds, emergency dispatch, partner approvals or crypto payment capabilities.
- Do not add unsolicited GPS, third-party analytics tags without consent, or admin-only links to public navigation.
- No production merge/deploy without explicit owner approval.
