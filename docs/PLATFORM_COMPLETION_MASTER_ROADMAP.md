# FLYSMARTGLOBAL — Platform Completion Master Roadmap

Updated: 2026-12-24  
Candidate branch: `release/marketplace-staging-on-main`  
Production baseline: `main` — keep unchanged until release approval.


## MONEY-001 — Money & Payments
See [Money & Payments Architecture](MONEY_AND_PAYMENTS_ARCHITECTURE.md) for detailed system design, provider/API evidence, licensing boundaries, data verification model, phase estimates and testing gates.

**Status: Phase 0 in progress — a multilingual Money & Payments hub route and navigation are implemented on the release candidate; existing homepage currency reference tool is reused. No live ATM/remittance/crypto-location dataset or financial-provider API is activated.**

- [x] Phase 0 foundation: Add the global Money & Payments hub route with EN/ES/VI language switching and truthful service availability labels.
- [x] Phase 0 foundation: Add homepage service-tile routing, desktop/mobile More-menu navigation and sitemap discovery for `/money-payments/`.
- [x] Phase 0 foundation: Reuse the existing indicative currency reference converter and its Frankfurter source/rate-date disclosure.
- [ ] Phase 0: Add dedicated locale URLs and a full country/currency reference directory with tested source/effective/fetched timestamps.
- [ ] Phase 1: Implement shared map/list search, country/city/address/manual search, explicit GPS consent, provider/source provenance, freshness, distance and directions.
- [ ] Phase 1: Implement shared map/list search, country/city/address/manual search, explicit GPS consent, provider/source provenance, freshness, distance and directions.
- [ ] Phase 1: Integrate an ATM source only after production API approval/licence; Visa sandbox access alone is not production authorization.
- [ ] Phase 2: Integrate MoneyGram Agent Locator only after production credentials/contract and confirm Send/Receive capabilities per returned location.
- [ ] Phase 2: Western Union official locator handoff until written API/data access is approved; Walmart locations must not be labelled money-service agents without per-location evidence.
- [ ] Phase 3: Add licensed crypto ATM/provider feeds; strictly separate Buy, Sell for Cash, Crypto-to-Crypto and Merchant Payments.
- [ ] Phase 4: Add approved financial referrals, sponsored placements, AI intent routing and analytics; disclose sponsorship and use verified conversion evidence only.
- [ ] Each phase: pass EN/ES/VI, provider failure, geocoding ambiguity, capability separation, privacy, mobile/tablet/desktop and staging acceptance before proceeding.

## Integrated commercial ecosystem
See [Integrated Commercial Ecosystem Blueprint](INTEGRATED_COMMERCIAL_ECOSYSTEM_BLUEPRINT.md) for the detailed implementation architecture and phase-by-phase acceptance plan covering traveler, business partner, sponsored listings, coupons/promotions, Premium membership, secure payments, affiliate reconciliation, costs and external dependencies.

## Release policy

This roadmap is the acceptance checklist for the Global All-in-One Smart Travel Platform. A feature is not complete merely because a page, button, database table, or API route exists. Mark a task complete only after the relevant automated tests and staging end-to-end evidence exist. Keep unavailable integrations visibly labelled; never simulate bookings, live prices, commissions, verification, legal outcomes, or business data.

**Protected boundaries:** no production D1 migrations during development; no production merge/deploy without separate explicit approval; no fabricated listings; no secret keys in source; no unsolicited GPS; no collection of passports, bank details or payment credentials in free text; no live crypto custody, transfers, redemption or payment execution until licensed/legal approvals exist.

## Product-wide usability standard

- [x] Define guest-first, plain-language, multilingual, accessible and low-bandwidth traveler experience principles in `docs/UNIVERSAL_TRAVELER_EXPERIENCE_STANDARD.md`.
- [ ] Apply the standard to each traveler-facing module and record journey-level test evidence before acceptance.

## 0. Repository, environments and release engineering

- [x] Create an isolated release candidate branch and keep production `main` separate.
- [x] Add Worker/API regression tests, static site checks, migration validation, SEO checks and GitHub Actions workflows.
- [x] Add staging-only deployment and read-only API smoke workflows.
- [x] Correct the staging runbook's smoke-test secret name to `STAGING_API_BASE_URL`.
- [x] Correct Partner Portal EN/ES/VI account guidance to reflect the implemented email verification and password recovery flows.
- [ ] Provision a separate Cloudflare D1 database named `flysmartglobal-staging`; record and verify its ID is not the production ID.
- [ ] Provision the staging Pages preview origin, staging Worker, Pages Preview D1 binding and environment-specific secrets/variables.
- [ ] Run migrations `0001`–`0019` against staging only; verify migration history and SQLite integrity.
- [ ] Deploy staging Worker and connect Pages Preview to the same staging D1 database; verify `/api/health`.
- [ ] Run staging smoke workflow; then full browser acceptance suite.
- [ ] Add automated browser tests (Playwright or equivalent) for mobile, tablet and desktop journeys, including screenshots and console/network failure checks.
- [ ] Review GitHub PRs, required checks, conflicts and branch protection. Do not merge old/stale PRs blindly.
- [ ] Prepare production migration backup/rollback and release plan; execute only after explicit approval.

## 1. Core product and global discovery

- [x] Existing production homepage and Aviasales flight search integration remain the protected baseline.
- [x] Existing Travelpayouts/affiliate links and click-attribution foundations are present in the repository.
- [x] Destination Marketplace schema, search APIs, service taxonomy, country registry and moderation foundations exist.
- [ ] Finish destination discovery journeys for country → city → region/neighborhood → category → listing.
  - [x] Add country/city/neighborhood selectors, category filters, one-time manual geocoding fallback and clear empty states when no curated cities/areas exist.
  - [ ] Import and review the licensed destination seed pack before claiming full curated city/region coverage.
- [x] Complete selected-destination local time and automatic currency selection for supported country codes; unknown currency is not guessed.
- [ ] Expand automatic destination-currency coverage to the remaining countries and currencies.
- [ ] Complete global search across flights, destinations, businesses, services, tours, travel guides and user-owned trips with correct access boundaries.
  - [x] Add multilingual search across published destinations, verified businesses, published services/offers and only the signed-in user's own trip summaries; private trip notes are excluded.
  - [x] Pass destination search context into the marketplace and pass guide keywords into the existing travel-guide search.
  - [ ] Add provider-powered flight/tour results and a unified searchable travel-guide index.
- [x] Keep manual location search usable without GPS. GPS is opt-in at the moment of use and precise coordinates are not retained in the directory.
- [ ] Add useful empty/error/loading states and verified source/freshness labels.
- [ ] Verify every route, navigation item, CTA and language switch on narrow Android screens and large screens.

## 2. Destination Travel Marketplace and business directory

- [x] Marketplace category taxonomy and destination/business/offer schemas and APIs exist.
- [x] Public search is restricted to published and eligible source-backed records; partner changes return to moderation.
- [x] Partner applications, business ownership linkage and service submission foundations exist.
- [x] Build a dedicated public profile page for every business, using a stable slug and server-fetched record; include name, verified status, source/provenance, location/map/directions, categories, services, contact links, hours, languages, images and currently published offers only when supported by trusted data.
- [x] Add profile-level SEO: unique EN/ES/VI title/description, canonical URL, hreflang, breadcrumbs, internal links, Open Graph and LocalBusiness structured data only for verified facts.
- [x] Add public profile change history via privacy-minimal database triggers, source checked date, listing freshness and visible distinction between FLYSMARTGLOBAL-verified partner and third-party data-provider listing (migration 0020).
- [x] Add authenticated business claim flow with approved-partner eligibility, public HTTPS evidence, daily limits, duplicate-claim protection and admin approval; approval assigns only unowned listings and sends them back to review (migration 0019).
- [x] Add public listing correction/safety reports with per-IP rate limits, published-listing checks, EN/ES/VI form, and admin-only moderation queue (migration 0018).
- [x] Add report listing / correction request and admin review queue (migration 0018; public rate-limited submission; admin-only review queue).
- [ ] Build partner-safe document verification upload using private object storage, strict file type/size scanning, encryption, signed access, retention/deletion policy and admin-only permissions. Do not collect identity documents until this secure path is implemented.
- [ ] Add partner organization users/roles and invitation workflow after core account security is complete.

## 3. Trusted international business and destination data

- [x] ISO country/territory selector registry foundation (249 codes) exists.
- [x] Six-country starter destination records exist as drafts; they are not a complete global directory.
- [x] Source provenance and moderation rules are documented.
- [x] Select GeoNames as the initial open populated-place dataset; its official terms state CC BY 4.0 and permit commercial use with attribution. This selection covers geographic destination names only, not businesses or POIs.
- [x] Record GeoNames provider, source/download URLs, CC BY 4.0 licence, attribution, commercial-use permission, initial country coverage, daily upstream cadence, input checksums and checked date in the import manifest.
- [x] Complete the GeoNames import pipeline and release-control tooling (deterministic batches, provenance, guarded rollback, read-only reconciliation, post-rollback re-import protection and automated tests). Staging import remains a separate approval-gated operation.
  - [x] Build repeatable validation, deduplication by GeoNames ID, coordinate normalization, available ES/VI alternate-name mapping, source provenance and draft-only moderation.
  - [x] Add deterministic import batch tracking, guarded rollback/reconciliation SQL, and tests that refuse rollback when external references exist or re-import after rollback.
- [ ] Import a reviewed initial destination pack for MX, US, JP, FR, ES and TH; expand country-by-country only after data QA.
- [x] Implement a daily GeoNames HTTP-metadata freshness monitor with 72-hour stale detection, HEAD/Range fallback, JSON/Markdown report artifacts, and mocked tests; the schedule becomes active after this workflow reaches the default branch.\n- [ ] Add stale listing expiry, source outage handling and automated import monitoring; the freshness job currently reports upstream metadata only and never writes to D1.
- [ ] Never invent businesses, addresses, contact details, ratings, opening hours, offers, images, prices or availability. Omit unknown fields.
- [ ] Add human editorial review for localized destination descriptions and translations before indexing.

## 4. Partner Hub and business dashboard

- [x] Authenticated partner application and owner-scoped dashboard foundations exist.
- [x] Partner profile/service changes are submitted for review; partner cannot self-approve or set verified/published states.
- [ ] Complete dashboard UX for application status, business profile, multiple locations/services, moderation notes and resubmission.
- [ ] Add secure document center for licenses/certificates with private upload, malware checks, access audit, expiry dates, renewal reminders and deletion/retention controls.
- [ ] Add partner team access with owner/admin/editor roles and invitation acceptance.
- [ ] Add business performance dashboard only from real measured events: profile views, outbound clicks, leads, bookings/conversions when partner reports are verified.
- [ ] Add partner notifications for application decisions, expiring documents, moderation and payout/report availability.
- [ ] Add partner terms, privacy consent, data ownership, listing policies and complaint/dispute workflow.

## 5. Affiliate tracking, offers and revenue

- [x] Affiliate click tracking foundations and existing provider tracking links exist.
- [x] Marketplace offer schema and moderation foundations exist.
- [ ] Create first-class tracking for each business, service, offer and placement with immutable event IDs and campaign/sub-ID conventions.
- [ ] Separate outbound clicks, leads, provider-reported bookings, confirmed conversions, reversals and payable commissions; never treat a click as revenue.
- [ ] Integrate provider postbacks/APIs where contractually authorized; verify signatures, deduplicate callbacks and reconcile reports.
- [ ] Build partner-level and admin-level commission statements with currency, provider, event date, status, attribution window, reversal and evidence.
- [ ] Build Featured Listings and Sponsored Placement inventory, eligibility, scheduling, budgets and disclosure labels.
- [ ] Ensure sponsored ranking is visibly disclosed and organic ranking is not secretly determined by commission; maintain relevance, quality and traveler safety.
- [ ] Add abuse/fraud detection, click spam filtering, self-referral checks and audit trails.
- [ ] Add invoice/tax/payout workflow only after jurisdiction, partner contract and licensed payment provider review. Do not claim payment/payout capability before integration.

## 6. Travel products and affiliate services

- [x] Aviasales flight-search widget and Travelpayouts attribution foundation exist; existing IDs/links must be preserved.
- [x] Current partner-link foundations include travel products such as activities, transfers, local rentals and eSIM.
- [ ] Verify each provider's live affiliate approval, tracking parameters, locale, deeplink, terms and conversion reporting.
- [ ] Complete Hotels/accommodation, car/motorcycle/bike rental, airport transfer, rideshare, tours/activities, insurance and eSIM journeys with real approved providers.
- [ ] Show availability, price and booking status only when returned by the provider with timestamp and currency.
- [ ] Clearly disclose that FLYSMARTGLOBAL is an intermediary/affiliate and the provider handles booking, payment, cancellation and refunds unless a future licensed arrangement changes this.
- [ ] Keep unavailable categories clearly marked as coming soon; do not display fake checkout or booking confirmations.
- [ ] Verify no hard-coded default origin such as MEX appears in flight widgets; retain language switching EN/ES/VI.

## 7. Accounts, security and trust center

- [x] Registration/login, PBKDF2 password hashing, secure session cookies, email verification, password reset, session review/revocation and owner scoping foundations exist.
- [x] Admin bootstrap and server-side role checks exist.
- [ ] Configure Resend sender/domain and test real verification/reset email receipt in staging.
- [ ] Add MFA/passkeys or a reviewed identity provider before broad public onboarding.
- [ ] Add bot protection/CAPTCHA or managed challenge, suspicious-login detection, login alerts and device/session management.
- [ ] Test CSRF, CORS, rate limits, enumeration resistance, token expiry/replay, session revocation, privilege escalation and cross-account IDOR.
- [ ] Add data export/deletion requests, consent records, retention schedules and privacy request audit.
- [ ] Perform dependency, secret, vulnerability and penetration review before production.
- [ ] Publish clear privacy, cookies, affiliate disclosure, terms, partner terms and safety/legal disclaimers with jurisdiction review.

## 8. My Trips, Safe Trip and traveler account

- [x] My Trips and Safe Trip API foundations exist; Safe Trip is opt-in and contact acceptance is part of the model.
- [x] Wallet API currently represents informational fiat display accounts only.
- [ ] Complete user journey: profile, trips, itinerary, saved destinations, wishlist, travel documents checklist and travel companions with strict owner access.
- [ ] Complete Safe on Road / Safe Trip UI: voluntary GPS sharing with trusted contacts, trip details (vehicle/plate/color/driver where user chooses), start/stop controls, expiry, emergency contact and revoke access.
- [ ] Add clear privacy consent, location sharing indicator, emergency fallback and no silent/background tracking without explicit permission.
- [ ] Add travel alerts and notifications from trusted providers/official sources.
- [ ] Keep wallet as a non-custodial informational/rewards placeholder until legal review and licensed partners approve payment functionality.
- [ ] Keep crypto wallet creation, token activation, custody, transfer, redemption and payment execution disabled; FSGT remains a disabled rewards-credit placeholder until approved.

## 9. AI Travel Assistant and trip planning

- [ ] Replace any local/demo-only assistant response with a secure server-side AI integration and managed secrets, quotas, logging minimization and abuse controls.
- [ ] Build AI Planner, Destination Finder, budget estimator, itinerary builder and conversational Travel Assistant.
- [ ] Ground answers in verified provider/destination/legal data; show sources and timestamps where relevant.
- [ ] Never claim to book, reserve, pay, confirm availability or provide guaranteed legal/immigration outcomes unless an authorized provider transaction confirms it.
- [ ] Provide EN/ES/VI language support and graceful fallback when AI/provider APIs are unavailable.

## 10. Immigration, DMV and travel safety information

- [x] Legal-source registry/monitoring foundations and jurisdiction-specific coverage documentation exist.
- [ ] Expand jurisdiction-by-jurisdiction, including US state-level and other subnational rules where applicable.
- [ ] Use official government sources only for legal rules; capture source URL, jurisdiction, checked date, effective date, change log and alert status.
- [ ] Human-review legal changes; clearly separate official source text from AI explanation.
- [ ] Never guarantee visa eligibility, border entry, driver's license recognition or legal outcomes.
- [x] Implement the Travel Safety emergency-service search foundation with EN/ES/VI UI, opt-in GPS, city/address geocoding, explicit selection for ambiguous matches, country-specific emergency-number references and OpenStreetMap/Photon/Nominatim nearby-service fallbacks. Automated Worker and Chromium regression tests pass on candidate SHA d11f4c7f4982d921ad3a6741b34360ffd91b9df8.
- [x] Preserve the selected homepage locale when opening Safety; persist explicit ?lang=en|es|vi and synchronize page content, search locale and official-resource links.
- [x] Rank accented and country-qualified place searches by country/name relevance; exclude country/state-only results from nearby-service selection. Show Mexico City C5 resources only when the selected/reverse-geocoded locality identifies CDMX, not for other Mexican cities.
- [ ] Verify live staging Worker behavior against Photon, Overpass and Nominatim with representative city/address searches and confirm source coverage/freshness; staging deployment remains approval-gated. Empty third-party map results must remain an honest empty state, never fabricated.

## 11. Community, Travel Together and membership

- [ ] Build profiles, travel interests, public/private trip sharing, Travel Buddy matching and group trip planning with block/report/moderation controls.
- [ ] Add privacy controls for profile visibility, location, contact and trip sharing.
- [ ] Add Deals, Membership and loyalty benefits only when funded/contracted and operational; disclose eligibility and expiry.
- [ ] Add community moderation, anti-spam, safety reporting and age/privacy protections before public launch.

## 12. Customer support and operations

- [x] Contact Center ticket schema, public form, admin inbox/replies and Resend delivery foundations exist.
- [x] Automated regression tests verify public ticket creation, crypto inquiry classification, separate customer/admin email outcomes, honest provider-failure reporting, and ticket/reply persistence when Resend is unavailable.
- [x] Automated security test verifies unauthenticated users are denied admin support access before ticket data is queried.
- [ ] Verify staging sender/domain, configured secrets, attachment handling and actual customer/admin inbox receipt; CI uses mocked provider responses and does not prove live email delivery.
- [ ] Configure and verify staging email delivery and attachment handling.
- [ ] Add support SLAs, categories, assignment, escalation, audit trail and multilingual response templates.
- [ ] Add operational health dashboards, structured logs, alerts, backups and incident response runbooks.
- [ ] Confirm secrets are not exposed to browser bundles, HTML, logs or public API responses.

## 13. SEO, localization and growth

- [x] Sitemap, robots, SEO audit script and EN/ES/VI foundations exist.
- [ ] Run SEO audit on latest candidate and fix all errors and meaningful warnings.
- [ ] Verify every indexable page has unique localized title, description, H1, useful body copy, canonical, reciprocal hreflang, Open Graph, breadcrumbs and valid structured data.
- [ ] Exclude draft destinations, pending businesses, private partner/account pages and thin/duplicate pages from indexing.
- [ ] Validate sitemap URLs, redirects, canonical host and 404/410 behavior.
- [ ] Connect Google Search Console for the verified domain; submit sitemap; inspect homepage, marketplace categories and eligible business profiles; monitor coverage, crawl, enhancements and manual actions.
- [ ] Connect analytics with consent-aware configuration; measure search, outbound click, partner application and verified conversion events.
- [ ] Build content strategy for destination pages and useful travel guides; do not mass-generate thin pages.

## 14. Responsive design and accessibility

### MOBILE-002 — Mobile-First Experience & Responsive UX (new owner-requested work package)
**Status: Testing — automated code acceptance passed; physical-device acceptance remains open.** SUPPORT-001 code-level tests passed separately on `e27a9cd58e994ac3fead4b56859b3b6f2b678483`; actual staging Resend delivery remains unverified and requires explicit approval for staging secrets, D1 migration/deploy and real inbox tests. MOBILE-002 passed full GitHub Actions pull-request validation on `fb130df5d60193021391735ec3e8f1277718afab` (run `51664191814`): five-item EN/ES/VI dock, 12 service categories, responsive homepage, My Trip/My World/AI/Account/Safety dialog behavior, language switching and geocoder regressions. Headless Chromium covers 11 widths from 320–1440px; physical Android/iOS, tablet orientation and manual screen-reader acceptance remain open.



**Travel Safety acceptance checkpoint — 2026-12-24**
- Corrected the homepage-to-Safety locale handoff: the five-item Safety destination carries the selected EN/ES/VI language, updates when the homepage language changes, and the Safety page persists explicit language overrides.
- Corrected geocoder relevance for accented and country-qualified searches, filtered country/state-only results from nearby-place choices, and retained explicit selection when multiple cities match.
- Localized the Mexico City official emergency resource link. National Mexico 911 remains distinct from CDMX C5; C5 links are shown only when the selected/reverse-geocoded locality identifies Ciudad de México/CDMX.
- Added browser coverage for homepage navigation into Safety, URL and saved-language persistence, EN/ES/VI switching, ambiguous Mexico results, city-specific emergency resources, and nearby-service refresh. Worker tests cover country-aware geocoder ranking and Photon/Nominatim fallback.
- Push and pull-request GitHub Actions validation both passed on d11f4c7f4982d921ad3a6741b34360ffd91b9df8. This is automated CI with mocked provider responses; live staging Worker/provider requests and physical-device testing remain Not Tested.

**Implementation checkpoint — 2026-12-24**
- Five-item EN/ES/VI dock implemented in `traveler-navigation.js`; mobile safe-area styling retained in `traveler-navigation.css`.
- Admin removed from public More-menu order; legacy admin trigger hidden from public navigation. Admin API authorization remains separately enforced.
- Added `mobile-first-home.css`: compact mobile header/hero, prominent touch-friendly Global Search, responsive service tiles, narrow-screen typography and reduced-motion handling. Crypto Travel and Contact Us remain secondary utility links rather than additional primary tabs.
- Homepage Global Search copy and `lang` query parameter now follow EN/ES/VI selection.
- My World is a saved-destination collection (wishlist/favorite/visited), separate from active My Trip itineraries. Destination Discovery has an EN/ES/VI “Save to My World” action, duplicate handling and clear success/error states; My World links back to destination discovery and My Trip. Duplicate overview cards were removed. The My World dialog has dialog semantics, explicit close/Escape behavior and focus restoration.
- My Trip now stores an optional booking reference locally on the device, clearly states it is excluded from account sync, displays it on the trip card and provides a direct link to the existing Travel Readiness Checklist. Booking references are not included in sync API payloads.
- Homepage service discovery now contains exactly 12 requested categories: Flights; Hotels & Accommodation; Car Rental & Transportation; Airport Transfers; Tours & Activities; Travel Insurance; eSIM & Connectivity; Money & Crypto Travel; Destination Guides; Emergency & Travel Assistance; Immigration & Driving Information; Local Services & Marketplace. Each category has an EN/ES/VI label, an appropriate destination and a truthful status or information disclaimer.
- Chromium browser acceptance now covers mobile widths 320, 360, 375, 390, 414 and 430px; tablet widths 768 and 820px; desktop widths 1024, 1280 and 1440px. Checks confirm no horizontal overflow, five-item mobile dock, no AI/dock overlap, two-column service cards on phones, desktop navigation, localized search, My World open/close, My Trip booking-reference creation and AI dialog close behavior. This is headless Chromium emulation, not physical-device testing.
- GitHub Actions push validation run `51623836457` and pull-request validation run `51623844253` both passed on code commit `07f91e28c599dc92da64a4993a16e857fbfe5a88`. All static, unit, isolated SQLite, security, SEO and browser tests passed. Browser screenshots for all tested widths are retained in [the mobile viewport test artifact](https://github.com/tinakhoi/flysmartglobal/actions/runs/51623836457/artifacts/17783817164).
- Browser/device screenshots and physical viewport checks remain **Not Tested** because no browser/device runner is available in this work session.

- **Latest acceptance — 2026-12-24:** fixed More-menu regression assertions to match the current secondary-link order; corrected address normalization so numeric street/house identifiers are retained; strengthened exact-country ranking for ambiguous geocoder searches. Added Worker regression coverage for `Avenida 123` versus `Avenida 45`. Full PR workflow `51664191814` passed on `fb130df5d60193021391735ec3e8f1277718afab`, including Worker security tests, Chromium viewport/interaction tests and My Trips local-data regression tests.
- Added Tab/Shift+Tab focus containment for My Trip, My World and AI Assistant dialogs, with corresponding static and Chromium interaction coverage; Account and Safety Planner dialog focus behavior remains covered. All automated tests in the cited PR run passed.
**Mobile Account and navigation acceptance checkpoint — 2026-12-24**
- Corrected Live Aircraft Map labels and guide localization: the EN/ES/VI guide now reads the language selector directly instead of comparing stale translated title strings. Labels clearly identify a third-party map, and fallback copy directs users to official airline/airport status.
- Removed the misleading Travel Rescue/Rescate/Cứu hộ navigation wording in all three languages. The personal Safety Planner explicitly states that it stores information on this device only and does not contact emergency services, dispatch rescue or send live alerts.
- Added keyboard focus containment to the Safety Planner dialog, preserving Escape/outside-click close behavior, scroll lock and focus restoration. Chromium tests verify Shift+Tab wraps to the actual last visible control and Escape returns focus to the planner trigger.
- Full GitHub Actions pull-request validation passed on code SHA `c1a20f875c4e03316f1661fc3c08e15b26ef8ad0` (run `51662106709`), including mobile viewport interactions, overlay controls, Safety Planner and Travel Safety localization tests. Physical Android/iOS testing remains Not Tested.

- Corrected desktop Explore so it opens Destination Discovery rather than the Flights section; mobile Explore remains pointed at Destination Discovery.
- Converted the dynamically created Account panel into an accessible modal dialog with `role=dialog`, `aria-modal`, truthful `aria-hidden` state, background scroll lock, initial focus, Tab/Shift+Tab focus containment, Escape/outside-click/close-button dismissal, and focus restoration to the invoking control.
- Added static regression tests and a Chromium interaction test that opens Account from the five-item mobile dock, verifies dialog semantics and scroll lock, closes with Escape, and confirms focus returns to the Account dock item.
- GitHub Actions pull-request validation passed on code SHA `8e9cc39fdf25792387fe4cc10d9dc1ec2d8a26e5`; the prior full viewport suite covers 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280 and 1440 CSS px. This is headless Chromium evidence, not physical-device testing.
- Remaining: manual screen-reader review, Android/iOS physical-device checks, tablet orientation checks, and production browser verification.

**Mobile-first product structure**
- [x] Implement the phone-first homepage hierarchy: clear brand/value proposition, prominent Global Search, essential service shortcuts, two-column service cards, concise sections and explicit CTAs. Automated viewport checks pass; physical-device review remains open.
- [x] Replace the current mobile primary navigation with exactly five destinations: Explore, Flights, My Trip, Safety, Account. Automated regression tests confirm order, destinations and EN/ES/VI labels. Admin Dashboard is excluded from public navigation; server-side role checks remain in place.
- [x] Place secondary tools in the More menu and utility links; implement Account open/close, dialog semantics, keyboard focus containment and restoration. Full assistive-technology and physical touch review remains open.
- [x] Separate My Trip (itinerary, device-only booking references, checklist and trip details) from My World (saved destinations/wishlist/favorites/visited) and remove duplicate overview content.
- [x] Add the twelve requested service categories with EN/ES/VI labels, working section destinations and explicit service-state/information disclaimers.
- [x] Verify mobile AI launcher/dock spacing, AI dialog close/Escape, My Trip/My World scroll lock and close behavior, and Account dialog close/Escape/focus restoration. Remaining non-primary popups and manual screen-reader checks stay open.
- [ ] Standardize typography, color tokens, whitespace, card geometry, iconography, contrast, readable font sizes and touch targets; avoid unnecessary motion and dense mobile content.
- [x] Audit service-state labels against implementation and partner evidence. The flight display is labelled a third-party live aircraft map and explicitly not airline-confirmed; its guide follows EN/ES/VI directly. The former Travel Rescue wording is replaced with Emergency Resources; Personal Safety Planner is device-only and explicitly does not dispatch rescue or send live alerts. Partner-dependent service tiles remain in progress/coming soon until independently verified.

**Responsive verification matrix**
- [x] Run automated viewport checks at 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280 and 1440 CSS px. Tablet orientation and physical devices remain Not Tested.
- [x] Automated Chromium checks confirm no horizontal overflow, clipped primary service tiles, dock clipping or AI/dock overlap at the tested widths. Slow-network, third-party blocked-script and physical-browser checks remain open.
- [ ] Verify EN/ES/VI switching and all core navigation/search/trip/safety/account flows at phone and desktop sizes.
- [ ] Test touch targets, keyboard access, focus order, accessible names/contrast, reduced motion, popup dismissal and browser back behavior.
- [ ] Capture before/after screenshots at identical routes and viewport dimensions for narrow phone, large phone, tablet and desktop. Do not fabricate screenshots or claim physical-device testing without an actual device/browser session.
- [ ] Record remaining bugs with severity, reproducible steps and status; confirm desktop regression tests and review the complete diff.

**Acceptance gate**
1. Five and only five primary mobile navigation destinations are present and correctly route to Explore, Flights, My Trip, Safety and Account.
2. My Trip and My World have distinct roles with no duplicated core content.
3. All twelve categories are findable through grouped, uncluttered navigation; service status text is truthful.
4. AI/search/popups never block primary actions and all overlays can be closed.
5. Automated responsive tests pass at all listed viewport widths and desktop regression checks pass.
6. Browser/device screenshot evidence and manual checks are attached where available; unavailable checks are explicitly Not Tested.
7. No Admin Dashboard exposure to ordinary visitors; backend authorization remains enforced.
8. Owner review before production merge/deploy.


- [ ] Test real Android phone sizes, iPhone sizes, tablet portrait/landscape and desktop breakpoints.
- [ ] Check navigation, language picker, search forms, maps, widgets, cards, tables, dialogs, keyboard, touch targets and safe-area insets.
- [ ] Verify no horizontal overflow, overlapping floating controls, clipped text, inaccessible contrast or keyboard traps.
- [ ] Test slow network, blocked third-party scripts, offline/poor connection and API timeouts.
- [ ] Run accessibility checks and manual keyboard/screen-reader review on core journeys.

## 15. Analytics, admin and governance

- [ ] Complete Super Admin overview for users, listings, partners, offers, source freshness, moderation, support and audit logs.
- [ ] Add role-based permissions and immutable audit trails for all privileged changes.
- [ ] Add revenue reporting based only on reconciled provider data; separate gross provider value, commission earned, reversed and payable.
- [ ] Add business and destination quality metrics, listing freshness, partner response and fraud signals.
- [ ] Establish data governance, provider contracts, source licences, privacy review and jurisdiction-specific compliance register.

## 16. Final release gates

A production release is blocked until all applicable gates pass:

1. Isolated staging D1 and Pages/Worker environments are provisioned and verified.
2. Migrations 0001–0020 pass on staging; integrity and rollback plan are documented.
3. API smoke and authenticated end-to-end tests pass, including owner isolation and admin permissions.
4. Email verification/reset and support email are received in real test inboxes.
5. Public business profile, data import, partner dashboard and secure document handling pass staging acceptance.
6. Affiliate click attribution, provider callbacks, sponsored disclosure and commission reconciliation are tested with approved partners.
7. EN/ES/VI flows pass; mobile/tablet/desktop browser tests pass with no critical console/network/accessibility defects.
8. SEO audit passes; Search Console ownership and sitemap submission are verified.
9. Security/privacy/legal review and production backup/rollback plan are signed off.
10. Explicit owner approval is obtained before production D1 migrations, PR merge to `main`, or production deployment.

## External dependencies that code alone cannot complete

- Cloudflare account owner must create D1 staging and configure Cloudflare Pages/Worker bindings and secrets.
- Email sender domain and Resend account must be verified; test mailboxes must receive messages.
- Trusted business/POI provider and commercial-use licence/API access must be selected and configured.
- Affiliate program approvals, partner contracts, postback credentials and commission terms must be obtained.
- Google Search Console requires domain/property ownership verification.
- Legal, privacy, payment, crypto and document-retention requirements need qualified review in relevant jurisdictions.

## Current truth

The candidate contains meaningful code foundations and automated checks, but it is not yet a fully launched global platform. In particular, staging D1 provisioning, live email verification, secure partner document storage, licensed global business data, full business profile pages, verified affiliate commission reporting, browser-device acceptance, and Search Console verification remain release blockers or unverified tasks.