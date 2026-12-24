# FLYSMARTGLOBAL — Platform Completion Master Roadmap

Updated: 2026-12-24  
Candidate branch: `release/marketplace-staging-on-main`  
Production baseline: `main` — keep unchanged until release approval.

## Release policy

This roadmap is the acceptance checklist for the Global All-in-One Smart Travel Platform. A feature is not complete merely because a page, button, database table, or API route exists. Mark a task complete only after the relevant automated tests and staging end-to-end evidence exist. Keep unavailable integrations visibly labelled; never simulate bookings, live prices, commissions, verification, legal outcomes, or business data.

**Protected boundaries:** no production D1 migrations during development; no production merge/deploy without separate explicit approval; no fabricated listings; no secret keys in source; no unsolicited GPS; no collection of passports, bank details or payment credentials in free text; no live crypto custody, transfers, redemption or payment execution until licensed/legal approvals exist.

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
- [ ] Complete a dedicated destination dashboard with local time and destination currency derived from the selected destination (not a primary manual USD/MXN/EUR/VND selector).
- [ ] Complete global search across flights, destinations, businesses, services, tours, travel guides and user-owned trips with correct access boundaries.
- [ ] Keep manual location search usable without GPS. GPS must be opt-in at the moment of use and coordinates must not be retained unnecessarily.
- [ ] Add useful empty/error/loading states and verified source/freshness labels.
- [ ] Verify every route, navigation item, CTA and language switch on narrow Android screens and large screens.

## 2. Destination Travel Marketplace and business directory

- [x] Marketplace category taxonomy and destination/business/offer schemas and APIs exist.
- [x] Public search is restricted to published and eligible source-backed records; partner changes return to moderation.
- [x] Partner applications, business ownership linkage and service submission foundations exist.
- [ ] Build a dedicated public profile page for every business, using a stable slug and server-fetched record; include name, verified status, source/provenance, location/map/directions, categories, services, contact links, hours, languages, images and offers only when supported by trusted data.
- [ ] Add profile-level SEO: unique EN/ES/VI title/description, canonical URL, hreflang, breadcrumbs, internal links, Open Graph and appropriate LocalBusiness/Service structured data only for verified facts.
- [ ] Add profile change history, source checked date, listing freshness and visible distinction between FLYSMARTGLOBAL-verified partner and third-party data-provider listing.
- [ ] Add business claim flow with evidence and moderation; prevent duplicate businesses and unauthorized ownership claims.
- [ ] Add report listing / correction request and admin review queue.
- [ ] Build partner-safe document verification upload using private object storage, strict file type/size scanning, encryption, signed access, retention/deletion policy and admin-only permissions. Do not collect identity documents until this secure path is implemented.
- [ ] Add partner organization users/roles and invitation workflow after core account security is complete.

## 3. Trusted international business and destination data

- [x] ISO country/territory selector registry foundation (249 codes) exists.
- [x] Six-country starter destination records exist as drafts; they are not a complete global directory.
- [x] Source provenance and moderation rules are documented.
- [ ] Select and contract an appropriate licensed POI/business data provider or official/open dataset with compatible commercial reuse terms.
- [ ] Record provider, source URL, licence, attribution, permitted use, coverage, refresh cadence and last-checked time for every imported dataset.
- [ ] Build repeatable import pipeline with validation, deduplication, geo-normalization, language mapping, provenance, moderation and rollback.
- [ ] Import a reviewed initial destination pack for MX, US, JP, FR, ES and TH; expand country-by-country only after data QA.
- [ ] Add scheduled freshness checks, stale listing expiry, source outage handling and import monitoring.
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
- [ ] Add emergency services and safety resources with local official sources and clear country context.

## 11. Community, Travel Together and membership

- [ ] Build profiles, travel interests, public/private trip sharing, Travel Buddy matching and group trip planning with block/report/moderation controls.
- [ ] Add privacy controls for profile visibility, location, contact and trip sharing.
- [ ] Add Deals, Membership and loyalty benefits only when funded/contracted and operational; disclose eligibility and expiry.
- [ ] Add community moderation, anti-spam, safety reporting and age/privacy protections before public launch.

## 12. Customer support and operations

- [x] Contact Center ticket schema, public form, admin inbox/replies and Resend delivery foundations exist.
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
2. Migrations 0001–0019 pass on staging; integrity and rollback plan are documented.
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

## Deferred third-party widget integrations — December 24, 2026

Per platform sequencing, third-party partner integrations that are unavailable, denied, or not yet approved do not block completion of core platform modules. Keep their existing source/configuration as clearly labelled pending integrations; do not fabricate working content, availability, prices, bookings, or commissions. Revisit provider-specific fixes only after the core platform and its release gates are complete.

- Travelpayouts Flight Prices on the Map: staging browser diagnostic confirmed a rendered map canvas with non-zero dimensions and fare/route content.
- Travelpayouts Popular Flight Routes: provider script responds HTTP 200, but its embedded Kiwi iframe returns HTTP 403 on both staging preview and production. This is an upstream/provider integration blocker, not evidence that the platform's own search flow is broken. Keep the integration pending and return to provider configuration/approval after core platform completion.
- Preserve existing affiliate IDs, source links, attribution parameters and the working main flight-search widget. Do not replace them with mock data or unapproved alternate providers.

This deferral does not waive tests for platform-owned code, responsive behavior, account security, marketplace APIs, mobile navigation or data privacy.

## Implementation update — December 24, 2026

The following staged pull requests extend the candidate work. They remain Draft and are not production releases:

| PR | Implementation added | Verification / remaining gate |
|---|---|---|
| #68 | Static staging isolation/release guard validator in CI | Static CI and Cloudflare preview checks passed; live Cloudflare D1 staging still unprovisioned |
| #69 | EN/ES/VI public business profile page and directory-card links | Static CI and Cloudflare preview checks passed; clean server-rendered SEO route is in #74 |
| #70 | Source-backed JSON/JSONL import validator, licence/provenance rules, duplicate/freshness checks | Static CI and Cloudflare preview checks passed; no licensed global POI feed is connected |
| #71 | Migration 0018; business/service/offer click attribution and partner postback inheritance | Static CI and Cloudflare preview checks passed; no live partner postback or conversion reconciliation |
| #72 | Admin click reporting by business/service and clearer partner-reported amount labels | Static CI and Cloudflare preview checks passed; payable commission accounting remains network-contract dependent |
| #73 | Migration 0019; private partner verification document metadata, R2/scanner-gated upload and admin review APIs; EN/ES/VI portal UI | Static CI and Cloudflare preview checks passed; private R2 bucket and malware-scanner binding are not provisioned |
| #74 | Server-rendered, indexable business profile route with canonical, hreflang and LocalBusiness JSON-LD | Static CI and Cloudflare preview checks passed; staging profile fixture and real Search Console indexing are not verified |
| #75 | Manual Chromium responsive acceptance workflow for phone/tablet/desktop viewport sizes and Search Console release checklist | Workflow is manual-only and requires staging environment configuration; physical-device and Search Console acceptance remain outstanding |

The PRs are deliberately chained in order (#68 → #69 → #70 → #71 → #72 → #73 → #74 → #75). Their code-level CI results do not constitute live staging acceptance. Do not mark the staging or production release gates complete until the dedicated staging D1, Pages Preview binding, private R2 bucket, malware scanner, email sender, partner test credentials and browser acceptance have all been verified.

The production website and production D1 remain unchanged. No PR in this sequence has been merged to `main`, and no production migration has been executed.
