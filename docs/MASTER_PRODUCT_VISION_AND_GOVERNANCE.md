# FLYSMARTGLOBAL — Global All-in-One Travel Platform
## Master Product Vision, Technical Governance & Delivery Roadmap

**Product name:** FLYSMARTGLOBAL  
**Product promise:** Your All-in-One Global Travel Platform.  
**Main slogan:** One Platform. Every Journey. Everything You Need.  
**Positioning:** From Travel Planning to Booking, From Arrival to Local Experiences, From Everyday Travel Needs to Emergency Assistance.  
**Canonical roadmap:** This document consolidates the product owner's long-term vision, 12 service ecosystems, Global Search, Destination Hubs, My Trip, platform governance, data/API management, affiliate revenue, and global marketing requirements. It is the single product-direction reference; detailed implementation runbooks remain in the linked specialist documents.

**Current delivery branch:** `release/marketplace-staging-on-main`  
**Current candidate:** PR #67 (Draft, not merged).  
**Production website:** https://flysmartglobal.pages.dev/  
**Repository:** https://github.com/tinakhoi/flysmartglobal

---

## 1. Product vision and business model

FLYSMARTGLOBAL is intended to become a globally scalable travel platform that helps travelers discover, compare, prepare, access, organize and manage services throughout an international journey. It should reduce the need to visit many disconnected websites by bringing useful discovery, trusted information, provider handoffs, trip management and assistance into one coherent experience.

The platform will be built in phases. FSG does not need to own or build every service. Use a mix of approved affiliate deep links, widgets, licensed datasets, official public information, partner APIs and first-party tools, selected according to customer value, rights, reliability and cost.

**Business model:** comparison, discovery, referral, affiliate commissions, approved lead generation and partner marketplace services. The supplier remains the merchant and is responsible for its own inventory, final price, availability, checkout, payment, booking confirmation, changes, cancellation and refund.

### Non-negotiable operating boundaries

1. FSG is not an airline, hotel, tour operator, ticket issuer, travel agent of record, payment processor, money transmitter or crypto exchange/custodian.
2. Travelers transact directly with the named provider. Provider fees and terms are disclosed; FSG does not add a platform or transaction fee unless a future separately approved business/legal model changes this.
3. FSG does not collect, hold, transfer, exchange, custody or process customer crypto or fiat funds. Wallet, deposit, withdrawal, token issuance, crypto payment execution and customer settlement remain disabled pending qualified legal review and licensed-provider approvals.
4. A partner signup page, logo, application, sandbox, public API documentation or ordinary referral URL is not proof of FSG approval, tracking attribution or production integration.
5. Never invent prices, availability, reviews, popularity, partner approval, affiliate identifiers, conversion, commission, safety status or data freshness. Unknown values stay explicitly unknown or pending.
6. A click is not a booking, conversion or revenue. Commission is recognized only from partner-confirmed records and reconciliation.
7. No public GPS sharing by default. Precise location is requested only when needed, with explicit permission, and is not retained in public directory records.
8. Never expose secrets in frontend code, logs, commits or chat. Keep credentials in server-side secret management.
9. No production merge/deployment, production D1 migration, staging Worker deployment, spend, or publication of legal advice/content without the owner's explicit approval after a risk review.
10. Every feature's status must reflect evidence, not source-code presence or a successful build alone.

---

## 2. The 12 Global Travel Service Ecosystems

| # | Ecosystem | Included capabilities | Initial delivery approach |
|---:|---|---|---|
| 1 | Flights & Transportation | Flight search/comparison/tracking, airports, train, bus, public transport | Preserve verified flight widget; provider adapters and official transport data where licensed |
| 2 | Hotels & Accommodation | Hotels, resorts, apartments, hostels, homestays, long stays | Approved affiliate deep links/widgets first; APIs only after access and data rights |
| 3 | Car Rental, Taxi & Transfers | Car rental, airport transfers, taxi, ride-hailing, private drivers, local transport | Approved partner handoffs and sourced local transport information |
| 4 | Travel Insurance & Protection | Travel/medical coverage, baggage, cancellation, assistance | Licensed insurer/aggregator referrals; accurate exclusions and jurisdictional disclosures |
| 5 | Things to Do & Experiences | Tours, activities, attractions, events, tickets, guides | Approved partner inventory and curated, sourced destination content |
| 6 | Connectivity & Digital Travel | eSIM, SIM, internet, Wi-Fi, translation and travel apps | Approved affiliate/provider integrations; no fabricated coverage or package prices |
| 7 | Money, Payments & Crypto | Currency reference, exchange info, ATM/cash access, crypto ATM, crypto-to-cash, spend crypto, crypto travel | Information/referral only; provider handles every transaction; no FSG custody or processing |
| 8 | Visa, Immigration & Driving | Visa/entry, immigration, documents, IDP, local driving rules and assistance | Official government sources, jurisdiction and effective date, clear informational disclaimer |
| 9 | Emergency & Travel Assistance | Emergency numbers, hospitals, pharmacies, police, ambulance, fire, embassies, tourist assistance, location search | Official verified sources, emergency disclaimers, local numbers and source/freshness metadata |
| 10 | Local Discovery & Marketplace | Restaurants, shopping, businesses, attractions, local services, crypto-friendly places, offers | Licensed/source-backed directory, partner submissions subject to moderation |
| 11 | Smart Trip Planner & Travel Tools | Planner, budget, weather, time, currency, maps, checklist, reminders, destination guides | First-party planning tools plus approved data sources; estimates clearly labeled |
| 12 | Travel Support & Partner Network | Traveler support, guides, partner directory, local providers, business registration, partner dashboard, assistance network | Central support and partner workflow with role-based access and moderation |

A service is not labelled Available, Book or Live until its real data/partner journey, permissions, tracking, failure handling, disclosure and acceptance tests pass.

---

## 3. Centralized Global Search

Global Search is the cross-platform entry point. It must support service categories including flights, hotels, car rental, transfers, tours, restaurants, attractions, ATMs/money services, crypto services, eSIM, hospitals, pharmacies, emergency services, visa/immigration information and local businesses.

### Search context and controls
- Country, city, destination, region/neighborhood and manual text search.
- Current location/GPS only after an explicit user action and permission.
- Service category, relevant filters, sort and supported date/party inputs.
- Map view and list view where geographic results exist.
- EN/ES/VI at launch; architecture must support additional locales.
- Clear loading, empty, partial, stale, unavailable and provider-error states.

### Result contract
Every result must carry, where applicable: stable ID, category, provider/source, destination, address or coordinates, source URL, data verification status, last-checked timestamp, availability/pricing provenance, and a safe detail or provider-handoff route. Search must not merge unlike services into ambiguous results. Unknown fields are omitted or labelled unknown; do not fabricate them.

### Search routing
- First-party destination/business/service records route to FSG detail pages.
- Affiliate-only inventory routes to the named provider with approved tracking.
- Official government/safety information routes to its official source and may have an FSG explainer page.
- Map pins use only grounded coordinates/address data.
- Private trips and user data are searchable only by their owner (or explicitly shared recipients).

---

## 4. Global Destination Hub

Every supported country/city can have a consolidated Destination Hub. Initial coverage must be curated and source-backed; do not claim full global coverage from a partial seed dataset.

### Destination Hub modules
1. Overview, local orientation and destination guides.
2. Flights, airports and arrival information.
3. Hotels and accommodation.
4. Car rental, transfers, taxi and public transportation.
5. Tours, activities, attractions, events and tickets.
6. Restaurants, shopping and local business directory.
7. eSIM, SIM and connectivity.
8. Weather, local time and reference currency/FX.
9. ATM, cash access and crypto service information.
10. Visa, immigration, travel documents and driving rules.
11. Hospitals, pharmacies and emergency numbers.
12. Police, ambulance, fire, embassies and consulates.
13. Travel safety, local assistance and partner services.

### Destination publishing rules
- Each item records its source, source type, verification state, checked date and relevant jurisdiction.
- Separate official, licensed third-party, partner-supplied and community-submitted data.
- Do not display online-only providers as physical locations.
- Opening hours, phone numbers, prices, availability and service conditions require sources and freshness.
- Every destination page supports EN/ES/VI, canonical/hreflang only when complete, internal links and structured data only for visible verified facts.

---

## 5. My Trip — Your Journey, All in One Place

My Trip is the traveler's private journey workspace:
- Create trips and add multiple destinations.
- Save flight, hotel, car rental, transfer, tour and activity details.
- Save important addresses, booking references and provider contact details.
- Add travel documents only after secure private storage, encryption, access control, retention and deletion are implemented. Until then, do not invite uploads of sensitive passports/IDs.
- Create daily itineraries, travel maps and destination notes.
- Add emergency contacts and opt-in travel reminders.
- Share an itinerary through revocable, scoped links; do not expose private notes or documents by default.
- Sync across devices for authenticated accounts, with owner-level authorization and audit.
- Allow manual entries even when no booking API is connected; clearly distinguish traveler-entered details from provider-confirmed booking data.

Acceptance requires owner isolation, edit/delete, multi-destination ordering, time-zone/date correctness, safe sharing, mobile usability, backups and recovery tests.

---

## 6. Central technical architecture

### Architecture principles
- API-first, modular and provider-neutral.
- Website and future mobile apps share the same versioned backend contracts.
- Keep current Cloudflare Pages + Pages Functions/Worker + D1 foundation until a separately approved migration is planned, tested and rolled back safely. Do not create split-brain writes or replace infrastructure casually.
- Frontend modules consume documented APIs; provider credentials and external API calls remain server-side.
- Each external provider uses an adapter with capability flags, market coverage, approval state, rate limits, source attribution, error mapping, health status and last successful check.
- Central identity, authorization, localization, consent, audit and observability services are shared across modules.
- Use asynchronous jobs for scheduled refreshes, notifications, reporting and reconciliation where supported.
- Fail gracefully when a provider is unavailable; the rest of the platform must remain usable.

### Logical layers
1. Experience layer: homepage, Global Search, Destination Hub, My Trip, marketplace, support, admin and partner portal.
2. Domain layer: flights, accommodation, transport, insurance, experiences, connectivity, money/crypto information, visa/driving, emergency, local discovery, planning and partner support.
3. Shared platform services: identity/roles, localization, consent/preferences, search orchestration, maps/location, notifications, audit, analytics events, source registry and feature flags.
4. Integration layer: affiliate links, widgets, provider APIs, official data feeds, licensed datasets, webhooks/postbacks and manual partner statements.
5. Data layer: D1 relational records, event records, cached source data, user trips, partner registry, source/verification metadata and audit logs.
6. Operations layer: CI, isolated staging, monitoring, backups, migrations, security review, incident response and release approvals.

### Central technical documentation
Maintain:
- System context and data-flow diagram.
- Module/API contracts and ownership.
- D1 entity-relationship and migration register.
- Provider/API inventory and credential ownership (names only; never secret values).
- Data source/licence/retention register.
- Threat model, privacy/consent map and role matrix.
- Test evidence, release records, rollback and incident runbooks.

---

## 7. Master Development Management System

Every module, feature and subtask must have:
- Unique task ID and descriptive title.
- Purpose, scope and acceptance criteria.
- Priority (P0 critical, P1 high, P2 normal, P3 later).
- Responsible role (not a fabricated employee assignment).
- Start date and target date (use TBD if not reliably estimable).
- Current status and dependency/blocker.
- Frontend, backend, database, API/data-source responsibilities.
- Remaining work and known risks.
- Test commands/results and evidence/commit/PR.
- Review and approval record.
- Last updated date and maintenance owner role.

### Required status vocabulary
- Not Started
- Planning
- In Development
- API Integration
- Testing
- Requires Fix
- Ready for Review
- Approved
- Live
- Maintenance

Additional blocker labels may be recorded separately (e.g. External Partner Approval, Staging Infrastructure, Legal Review, Data Licence, Owner Approval), but must not replace the required status. "Live" requires verified production deployment and end-to-end acceptance, not just a merged commit.

### Strict ten-step feature workflow
1. Requirement analysis: user problem, business value, scope and expected result.
2. Technical planning: frontend, backend, data, API, security, privacy, licensing and dependencies.
3. Development: focused implementation within the module boundary.
4. API/data integration: real approved sources; placeholders remain explicit stubs.
5. Functional testing: buttons, links, forms, search, filters and provider handoffs.
6. Error/security testing: invalid input, missing/stale data, API failure, permission boundaries, abuse and unexpected responses.
7. Mobile/cross-browser testing: desktop, tablet and mobile; record actual evidence. If no real-device/browser test is available, mark it unverified.
8. Final review and approval: provide diff, evidence, risks and owner decision.
9. Production deployment: only after explicit approval and release gates.
10. Maintenance: monitor availability, errors, source freshness, privacy, feedback and partner terms.

Work one module at a time. If an acceptance test fails, remain on that module and fix it before moving on.

---

## 8. Global Data Management

Central records should support countries, territories, cities, destinations, regions, businesses, services, providers, offers, emergency resources and travel content.

### Common provenance fields
- Record ID, entity type, normalized name and localized names.
- Country/region/city identifiers and address/coordinates where available.
- Source/provider name, source URL/reference, licence/terms and attribution.
- Source type: Official, Licensed Data Provider, Partner Data, FSG Editorial, Community Submission.
- Verification status: Verified, Partner Data, Pending Verification, Community Submitted, Outdated.
- Last checked, last updated, next refresh due and record expiry where relevant.
- Price/currency/fee and valid period only when supplied by a source.
- Availability, supported countries, limitations and contact only when verified.
- Review/moderation actor, decision and audit trail.

### Governance
- Separate data ingestion from publication.
- Partner and community submissions enter moderation; submitters cannot self-verify.
- Scheduled refreshes must mark stale records Outdated rather than silently retaining old claims.
- Manual correction must preserve provenance and audit history.
- Respect provider terms, attribution, cache limits, commercial-use permissions and deletion requirements.
- GPS is optional and consent-based; store only the minimum needed for the requested operation.
- Never scrape or republish restricted inventory or personal data without permission.

---

## 9. API and Third-Party Integration Management

Maintain a central provider register with:
- Provider and service purpose.
- Integration status: Research, Applied, Approved, Sandbox, Staging, Production, Paused, Retired.
- Official API documentation and terms.
- Account owner/organization (not credentials).
- Authentication type and secret name/reference (never the secret value).
- Environment, endpoint and supported countries/currencies/languages.
- Rate limits, quotas, estimated costs and budget owner.
- Last successful connection, health/error logs and alert threshold.
- Approval/renewal/expiry dates, data rights, retention and contact.
- Fallback behavior and decommission plan.

All private credentials remain server-side or in secret-management systems. Monitor API errors, rate-limit exhaustion, expired credentials and unexpected cost. A successful HTTP request alone does not prove data quality or commercial permission.

---

## 10. Affiliate, Attribution and Revenue Management

Central affiliate registry covers provider, program, account status, approved tracking URL/API, service category, supported markets, campaign/sub-ID convention, click attribution, conversion source, commission terms, currency, reversals, payout and reconciliation evidence.

### Revenue event lifecycle
Outbound Click → Lead (if supported) → Provider-Reported Booking → Confirmed Conversion → Commission Approved → Payable/Paid, with Reversed/Rejected states where applicable.

- Store immutable event/correlation IDs and deduplicate provider callbacks.
- Do not put PII in campaign IDs or SubIDs.
- Use approved partner APIs, signed postbacks, feeds or statements only.
- Preserve source evidence, attribution window, conversion date, currency, rate and reversal.
- Distinguish cash commission from store credit, points, discounts and business referral rewards.
- Report clicks, leads, confirmed bookings, conversion rate and payable commission separately.
- Marketing cost vs commission is computed only when actual cost and confirmed commission are available.
- Sponsored placements require contract, clear disclosure and moderation.
- The affiliate link registry added in PR #67 remains a staging candidate until staging migration/API/browser tests and partner tracking validation pass.

---

## 11. Global Digital Marketing & Customer Acquisition

Marketing readiness is a product capability, not permission to spend immediately. Tracking must be consent-aware and follow applicable privacy laws and platform policies in each market.

### 11.1 Analytics and consent infrastructure
- Google Analytics 4 and Search Console.
- Google Ads conversion tracking.
- Meta Pixel and Conversions API only where justified and configured lawfully.
- TikTok Pixel when TikTok advertising is actually launched.
- Consent Management Platform with granular purposes, region-aware defaults, withdrawal and stored consent evidence.
- UTM campaign capture, first-party outbound affiliate click events and conversion attribution.
- Country, language, device, landing page and service reporting.
- Consent denied means non-essential marketing tags do not fire. Avoid sending personal/sensitive trip, health, immigration or precise location data to ad platforms.
- Server-side conversion events require documented legal basis, minimization, deduplication and provider/platform terms.

### 11.2 Landing page portfolio
Dedicated, useful and localized landing pages:
1. Global Travel Platform
2. Flight Search
3. Hotels
4. Car Rental
5. Airport Transfers
6. eSIM
7. Destination Hub
8. Travel Assistance
9. Crypto ATM Locator
10. Crypto to Cash
11. Spend Crypto
12. Book Travel with Crypto

Each page requires a clear user intent, accurate scope, primary CTA, real source/partner disclosure, trust/support information, mobile performance, EN/ES/VI review, canonical/hreflang where complete, and consent-compliant event measurement. Crypto pages remain information/referral-only and must not imply FSG processes payments.

### 11.3 Global SEO
- Country/city keyword mapping and search intent.
- Localized EN/ES/VI destination pages and editorial travel guides.
- Internal links between destination, service and guide pages.
- Technical SEO: indexation, canonical/hreflang, sitemap, structured data matching visible verified content, crawl health and Core Web Vitals.
- Search Console performance reports and content refresh based on actual demand.
- Do not mass-generate thin city pages or index empty/duplicate destination shells.

### 11.4 Advertising readiness
- Google Ads, Meta Ads and TikTok landing-page compatibility.
- Campaign-specific UTM conventions and tested conversion events.
- Remarketing only where consent and platform policies allow.
- Validate attribution using test events and debug tools before campaign launch.
- Scale spend only after provider-reported conversions and affiliate revenue are reconciled; do not optimize against clicks alone.

### 11.5 Admin marketing dashboard
Show measured values only:
- Website, organic and paid traffic.
- Top landing pages, countries, languages, devices and services.
- Affiliate clicks, leads and provider-confirmed conversions.
- Conversion rates with defined denominators/time windows.
- Confirmed/payable commission and reversals.
- Advertising cost, campaign performance and marketing contribution.
- Data source, time range, currency and freshness for each metric.
Unavailable data must display Not Connected / Not Available, never a fabricated zero or estimate presented as actual.

### 11.6 Launch strategy and 90-day preparation plan
**Days 1–30 — Measurement and readiness**
- Choose an initial market based on verified partner coverage, language quality, support and compliance; Mexico is the current operating-market candidate, not an assumption of worldwide coverage.
- Establish consent design, UTM taxonomy, GA4/Search Console ownership and a test-event plan.
- Audit landing pages, technical SEO, affiliate disclosures and conversion definitions.
- No paid scaling until tracking and privacy tests pass.

**Days 31–60 — Organic validation and controlled experiments**
- Publish a small set of high-quality destination/service pages with verified sources.
- Test SEO indexing, internal links, mobile speed and localized search intent.
- Run small, capped paid experiments only after owner budget approval and validated conversion tracking.
- Compare channels on qualified partner clicks and provider-confirmed conversions, not impressions alone.

**Days 61–90 — Reconcile and decide**
- Reconcile provider conversions/commissions against click attribution.
- Compare country, language, device, service and campaign performance.
- Stop campaigns with broken attribution, poor-quality traffic or negative economics.
- Scale only the campaigns with repeatable, confirmed positive contribution and adequate customer support.

### 11.7 Illustrative budget planning (not quotes or authorization)
- Organic/measurement setup: prioritize free tiers and existing tooling; allow a provisional USD $0–$100/month for optional tools before any paid selection.
- Initial controlled advertising test: a provisional USD $300–$1,000 total test envelope across selected campaigns, only after written owner approval and conversion validation.
- Expansion test: provisional USD $1,000–$3,000/month only after positive, reconciled economics and separate approval.
These are planning ranges, not vendor quotes, commitments or permission to spend. Actual budgets require market/channel research, tax treatment, partner commission data and owner sign-off.

---

## 12. Prioritized implementation sequence

The sequence respects dependencies; engineering preparation may be documented in parallel, but feature acceptance remains one module at a time.

| Order | Work package | Priority | Target status at roadmap baseline | Exit condition |
|---:|---|---|---|---|
| 0 | Repository/environment baseline, security and staging readiness | P0 | Testing / Blocked by staging | Isolated staging API+DB, migration and browser acceptance evidence |
| 1 | Core account, privacy, consent and observability | P0 | Planning / In Development | Auth/authorization, consent evidence, safe logs and monitoring pass |
| 2 | Global data/source registry and API management | P0 | Planning | Source/licence/verification metadata, provider health and admin controls pass |
| 3 | Global Search orchestration and result contracts | P0 | In Development / Testing | Cross-category search, correct routing, privacy, error and mobile tests pass |
| 4 | Destination Hub templates and curated destination coverage | P0 | In Development | Country/city hubs use sourced content, clear freshness and complete localization |
| 5 | Affiliate link manager, click attribution and revenue reconciliation | P0 | Testing / Blocked by staging | Staging DB/API, approved partner tracking and partner-confirmed conversion reconciliation |
| 6 | My Trip multi-destination management and safe sharing | P1 | In Development | Persistent owner-scoped trip CRUD, itinerary, sharing and mobile tests |
| 7 | Provider adapter framework and booking handoffs across 12 ecosystems | P1 | Planning / API Integration | At least one approved provider journey per launched category; others clearly pending |
| 8 | Emergency assistance and verified local services | P1 | In Development | Official-source records, freshness, correct country routing and emergency disclaimers |
| 9 | Partner/business marketplace and partner portal | P1 | In Development / Testing | Moderation, owner roles, business profiles and safe document path |
| 10 | Landing page portfolio and global SEO | P1 | Planning / In Development | Accurate pages, localized metadata, indexation and mobile quality evidence |
| 11 | Marketing analytics, consent and attribution dashboard | P1 | Planning | Consent tests, analytics debug evidence and verified event/revenue metrics |
| 12 | AI Smart Trip Planner, reminders and price alerts | P2 | Planning / In Development | Approved live data, safe fallbacks, user controls and scheduled delivery tests |
| 13 | Native mobile apps and international scale | P2 | Not Started | Shared API stable, app security/release pipeline and market readiness |

**Status note:** This is a planning baseline based on repository review, not a claim that every module has been freshly acceptance-tested. Update each status only when evidence is available.

---

## 13. Release, quality and maintenance gates

A release candidate must provide:
- Scope and acceptance criteria.
- Exact commit SHA and diff review.
- Automated test results and failure logs.
- Isolated migration/integrity test where schema changes exist.
- API/provider test evidence, including unavailable/error cases.
- Authorization/privacy/security review.
- EN/ES/VI content and error-state review.
- Desktop/tablet/mobile browser evidence; physical-device test status stated honestly.
- Accessibility and performance results.
- Data source/licence/freshness validation.
- Monitoring, rollback and support plan.
- Owner approval before merge/deploy where required.

### Current candidate checkpoint (2026-12-24)
- PR #67 is open, Draft, not merged; latest reviewed candidate SHA: `e037977bb1430c59fa6620dc3503bf8558c62dd9`.
- Push and pull-request GitHub Actions for that SHA: success.
- Affiliate link registry backend, migration `0022_affiliate_link_registry.sql`, tests and admin UI have been added to the candidate.
- First privacy-consent preference manager is included: essential storage only by default; analytics and advertising require explicit opt-in; EN/ES/VI copy; saved preferences can be reopened; storage failures fail closed. Automated consent tests pass in CI. This is a first-party preference foundation, not yet a complete region-aware CMP or server-side consent audit system. No GA4, Meta, Google Ads or TikTok tags are enabled yet.
- The affiliate registry still requires staging D1 migration, Worker/API staging deployment and real browser/mobile acceptance. The migration has not been run on production.
- No production merge or deployment has been performed.
- Physical Android/browser acceptance is not yet evidenced.
- Partner tracking URLs and partner approvals remain external dependencies; no fake links or commission are to be inserted.

---

## 14. Related implementation documents

- `docs/MASTER_PRODUCT_ROADMAP_IMPLEMENTATION.md` — detailed product modules and implementation checklist.
- `docs/EXECUTION_DELIVERY_ROADMAP.md` — engineering phases, provider adapters, QA and release gates.
- `docs/PLATFORM_COMPLETION_MASTER_ROADMAP.md` — current module-by-module completion state and dependencies.
- `docs/FREE_API_INTEGRATIONS.md` — free-first API/source policy.
- `docs/INTERNATIONAL_DATA_COVERAGE.md` — international data coverage and provenance.
- `docs/SEO_AND_DESTINATION_MARKETPLACE_FOUNDATION.md` and `docs/SEO_KEYWORD_MAP_EN_ES_VI.md` — destination SEO foundation.
- `docs/STAGING_RELEASE_RUNBOOK.md` — staging deployment and acceptance prerequisites.
- `docs/TRAVEL_WALLET_REWARDS_CRYPTO_ARCHITECTURE.md` — non-custodial and disabled crypto/payment boundaries.

**Change control:** update this roadmap and the module register whenever scope, dependencies, status or acceptance evidence changes. Never downgrade a failed or unverified item to Approved/Live to make the dashboard look complete.
