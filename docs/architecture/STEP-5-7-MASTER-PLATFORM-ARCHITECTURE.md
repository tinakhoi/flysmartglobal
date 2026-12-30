# Step 5.7 — Master Platform Architecture & Unified Travel Ecosystem

**Repository:** tinakhoi/flysmartglobal  
**Status:** Proposed architecture baseline; implementation is incremental and reuses existing production systems.  
**Release boundary:** Architecture and isolated development only. No paid services, production migrations/deployments, live payments, or customer-fund custody are authorized.

## 1. Architecture decision

FLYSMARTGLOBAL is one integrated travel platform, not separate mini-sites. Start with a modular monolith: explicit domain boundaries, shared identity, shared canonical records, documented APIs, and durable domain events. Split a domain into a separate service only when measured scale, security isolation, or operations justify it.

Keep existing Cloudflare Pages, Worker, D1, API routes and working features. Do not replace working routes or create duplicate tables just to make the architecture look new. Add compatibility-safe contracts and migrations in small increments.

### Logical architecture

```mermaid
flowchart TB
  U[Traveler / Guest / Merchant / Provider / Admin] --> WEB[Responsive Web and PWA]
  WEB --> EDGE[Cloudflare Pages and Worker API Gateway]
  EDGE --> AUTH[Identity, Sessions, RBAC, Consent]
  EDGE --> DOM[Shared Domain Modules]
  subgraph DOM[Modular platform domains]
    PROF[Traveler and Business Profiles]
    SEARCH[Global Search and Discovery]
    GEO[Destinations, Geography and Map]
    TRIP[My Trip, Itinerary and Booking Organizer]
    WALLET[Travel Wallet and Private Documents]
    MARKET[Marketplace, Catalog and Orders]
    FIN[Commission, Billing and Ledger]
    AI[AI Assistant and Translation]
    COMMUNITY[Reviews, Community and Moderation]
    CMS[CMS, Notifications and Analytics]
    ADMIN[Central Admin and Reporting]
  end
  DOM --> D1[(D1 normalized operational data)]
  DOM --> R2[(R2 private documents and approved media)]
  DOM --> OUTBOX[Transactional Outbox and Scheduled Jobs]
  OUTBOX --> NOTIFY[Email, Push and In-app Notifications]
  DOM --> ADAPTERS[Provider Adapter Interfaces]
  ADAPTERS --> EXT[Flights, Hotels, Maps, Weather, Payments, AI and Affiliates]
  ADMIN --> AUDIT[Append-only Audit Events]
```

## 2. Domain ownership and canonical records

| Domain | Owns | Reused by |
|---|---|---|
| Identity and access | users, sessions, consent, global roles | every module |
| Traveler profile | traveler preferences and permissioned travel profile | visa, AI, search, My Trip |
| Geography | country, region, city, airport, transport node, coordinates, timezone | search, map, trips, destination pages |
| Destination content | guides, attractions, source evidence | destination hub, search, AI, CMS |
| Business/provider registry | legal business, public profile, branch, provider organization, external IDs | marketplace, map, reviews, search |
| Catalog and offers | product/service, provider offer, price quote and validity | search, marketplace, trip booking |
| Trip management | trips, destinations, companions, itinerary items | My Trip, AI planner, alerts |
| Booking organizer | booking record, external reference, documents, sync provenance | My Trip, wallet, reminders |
| Wallet and documents | private file metadata, owner, access policy, retention | trips, bookings, merchant verification |
| Community | reviews, reports, replies, moderation cases | destination, business and service pages |
| Finance | payment references, commissions, invoices, ledger, reconciliation | marketplace, affiliate reports, admin |
| Integration registry | provider metadata, capabilities, terms, status, health, source timestamps | provider-connected domains |

**Canonical-record rule:** one real-world entity has one internal canonical ID. Other modules reference it with foreign keys instead of maintaining copied names/addresses as independent entities. Provider-specific IDs belong in a source-reference table with a unique constraint on provider + external ID + entity type. Possible duplicates enter a review queue; they are never silently merged.

Do not create a second destination, airport, business, branch, provider or user table if an equivalent canonical entity already exists. Before each migration, inventory the current schema and map legacy records. Step 5.6 migration 0039 creates merchant organizations and branches; reconcile it with the existing business/profile model before introducing another public business registry.

### Logical entity relationship sketch

This is a domain-level ERD, not a claim that all listed tables already exist. Step 5.7.1 must map these concepts to the repository's actual schema before creating or renaming tables.

```mermaid
erDiagram
  USER ||--o| TRAVELER_PROFILE : owns
  USER ||--o{ BUSINESS_MEMBER : joins
  BUSINESS ||--o{ BUSINESS_MEMBER : has
  BUSINESS ||--o{ BUSINESS_BRANCH : operates
  BUSINESS ||--o{ BUSINESS_SERVICE : offers
  PROVIDER ||--o{ PROVIDER_OFFER : publishes
  CANONICAL_PLACE ||--o{ PLACE_SOURCE_REFERENCE : sourced_by
  CANONICAL_PLACE ||--o{ BUSINESS_BRANCH : locates
  CANONICAL_PLACE ||--o{ DESTINATION_CONTENT : describes
  TRAVELER_PROFILE ||--o{ TRIP : plans
  TRIP ||--o{ TRIP_DESTINATION : includes
  TRIP ||--o{ ITINERARY_ITEM : schedules
  TRIP ||--o{ BOOKING : organizes
  BOOKING ||--o{ BOOKING_DOCUMENT : attaches
  USER ||--o{ REVIEW : writes
  BUSINESS ||--o{ REVIEW : receives
  PROVIDER ||--o{ INTEGRATION_HEALTH : reports
  BUSINESS ||--o{ COMMISSION_STATEMENT : billed
  COMMISSION_STATEMENT ||--o{ INVOICE : produces
  INVOICE ||--o{ LEDGER_ENTRY : posts
  TRIP ||--o{ NOTIFICATION : triggers
```

## 3. API and integration architecture

- Keep existing /api routes backward compatible. Add /api/v1 incrementally as a versioned facade; no flag-day rewrite.
- Standard response envelope: { ok, data, error, meta }. Errors include stable machine-readable codes and a request/correlation ID.
- Use ISO 8601 UTC timestamps, ISO country codes, ISO currency codes, IATA airport codes where applicable, and explicit locale/timezone.
- Store money as integer minor units plus currency, never floating point.
- Use cursor pagination. Mutations require server-side authorization, validation, origin/CSRF protections, rate limits and idempotency keys where retries could duplicate actions.
- Enforce tenant authorization on every business, trip, document, order and finance operation. Hiding a UI control is not access control.
- Use a transactional outbox for durable domain events. Consumers are idempotent and record retries.
- Provider adapters normalize results but preserve provider identity, source, raw status, terms, freshness and booking link. Never merge incompatible quotes into a misleading comparable price.

### Provider capability register

Every integration records: provider legal name, category, API/documentation URL, account/region eligibility, auth type, license/attribution terms, pricing/quota, supported countries/currencies/languages, data fields, booking/payment responsibility, refresh cadence, rate limits, webhook support, sandbox/live state, last successful health check and known limitations. Credentials remain in Worker secrets or an approved secret manager, never D1, source code, browser storage, logs or public responses.

Result provenance labels:
- Live provider result — authenticated API response with checked-at time.
- Affiliate/outbound — user is redirected; partner owns booking and payment.
- Business partner listing — submitted by partner and reviewed before publication.
- Community information — user-submitted/community content, not official.
- Official verified source — source and evidence reviewed under jurisdiction policy.
- Unavailable/not integrated — visibly unavailable; no invented price or availability.

## 4. Identity, roles and permissions

Separate account identity from role assignment. A user can hold multiple scoped memberships. Global roles: guest, traveler, premium traveler, platform administrator and super administrator. Scoped roles: business owner, authorized representative, business manager, staff, finance, driver/service provider, content moderator and support.

Permissions are action-based (read, create, update, publish, approve, suspend, refund, export, configure) and scoped to user, business, branch, trip, country or platform. Privileged actions require stronger controls: MFA/step-up for administrators, verification decisions, financial adjustments, exports and credential changes.

AI may recommend, classify and extract evidence. It cannot approve legal status, publish a business, issue a tax invoice, settle funds or make a visa decision.

## 5. Data and security principles

- D1 is the transactional system of record for relational operational data. Use foreign keys, unique constraints, migration tests and tenant-scoped query helpers.
- R2 stores private document bytes and approved media. Use short-lived authorized access, type/size allowlists, checksums, malware scanning/quarantine, access logs, retention and deletion workflows. D1 stores metadata and opaque object keys only.
- Encrypt transport; protect secrets server-side; minimize personal data; never store raw card data.
- Passport and identity data are sensitive: collect only when necessary, explain purpose, restrict access, define deletion/retention, and never expose to public search or analytics.
- GPS is permission-based and purpose-limited. Driver tracking is limited to an active delivery with consent and short retention.
- Financial ledger entries are append-only; corrections use reversals/adjustments.
- Audit sensitive decisions with actor, action, entity, reason, timestamp and correlation ID.
- Backup/restore tests, incident response and access reviews are release gates.

## 6. Main product modules and journeys

1. Global Search: one discovery API across flights, stays, transport, activities, connectivity, food, local businesses, emergency services and visa information. Category-aware filters, map/list and permission-based distance sorting. Every result exposes source, freshness, availability status and booking responsibility.
2. Destination Hub: country/city canonical page composed from destination content, airports, services, weather, currency, visa evidence, emergency information, community and partner listings. Coverage status is explicit; country selector coverage is not verified destination content.
3. My Trip: trip → destinations → daily itinerary → companions → booking references → documents → expenses/alerts. Manual booking entry is always available; automatic sync is claimed only after a real integration is tested.
4. Travel Wallet: private documents and references with owner permissions, offline cache controls and last-sync timestamp. No card storage.
5. AI Assistant: intent routing and retrieval over authorized APIs and approved sources. Responses include citations, checked-at time, confidence/verification labels and missing-data disclosure.
6. AI Translator: provider-neutral text/voice/image interfaces; microphone/camera require permission. Offline packs are separate. Free providers first; paid providers require exact price, quota, limitations and explicit approval.
7. Map and Location: shared canonical place/coordinate records, licensed provider adapters, permission-aware GPS, geocoding and directions links. Respect provider attribution, caching and storage licenses.
8. Community: destination/business/service reviews, stories, photos, Q&A and cost reports. Verified labels require evidence; insufficient sample sizes are disclosed.
9. Partner Marketplace (Step 5.6): merchant onboarding, verification, stores, catalog, orders, delivery, commissions, invoices and ledger reuse identity, business, location, search, reviews, notifications and audit.
10. CMS, Notifications, Analytics and Admin: shared editorial publishing, user preferences, alert delivery, privacy-minimal analytics, operational queues, audit and country configuration.

## 7. Integration inventory and cost policy

Initial adapter categories are flights/schedules/status; hotels; car rental; taxi/transfers; tours/activities; insurance; eSIM; currency/financial data; maps/geocoding/POI; weather/time; payments; AI/translation/OCR; business and official data.

For every provider, record verified public pricing or mark Quote required / Not verified. Hosting cost must be reported from actual Cloudflare usage and plan limits. No paid provider, plan upgrade or subscription is activated without prior disclosure of exact price, quotas, limitations, purpose and explicit approval.

Payment adapters declare supported countries, currencies, methods, invoice links, refunds, webhooks, reconciliation and marketplace capabilities. Sandbox first. Live payments require legal entity eligibility, corporate banking, underwriting, legal review and separate owner approval. Initial Step 5.6 commercial model remains direct customer-to-merchant payment and separate commission invoices.

## 8. Implementation phases

| Phase | Scope | Exit evidence |
|---|---|---|
| 5.7.1 | schema/API inventory, canonical entity map, RBAC matrix, provider register | no duplicate schema introduced; reviewed ERD/API contract |
| 5.7.2 | shared API envelope, request IDs, validation, idempotency, outbox conventions | unit/integration tests; backward compatibility |
| 5.7.3 | canonical geography/business/provider references and dedup workflow | unique external IDs; safe merge/redirect tests |
| 5.7.4 | unified search orchestration and provenance | live/affiliate/partner/community/unavailable labels tested |
| 5.7.5 | destination hub composition and shared map locations | same canonical IDs across search/map/destination |
| 5.7.6 | My Trip, itinerary, booking organizer, wallet metadata and expenses | tenant isolation, private-file tests, manual booking journey |
| 5.7.7 | AI retrieval, notifications, community, CMS and analytics | grounded answers, moderation, preferences and audit |
| 5.7.8 | integrate Step 5.6 marketplace and cross-module acceptance | end-to-end traveler + merchant journeys in isolated staging |

## 9. Recommended technology and hosting

- Web: existing responsive web/PWA, accessible components and progressive enhancement.
- API: existing Cloudflare Worker as gateway and modular application runtime.
- Database: existing D1/SQLite with ordered migrations, foreign keys and isolated tests.
- Files: private R2 when provisioned and security-tested; never public storage for identity, visa or merchant documents.
- Async work: existing scheduled Worker/Queues only where provisioned; transactional outbox remains durable source of pending work.
- Observability: structured request IDs, redacted logs, provider health and error budgets; no secrets or document contents in logs.
- CI: migration smoke, Worker tests, static checks, browser tests, API contract tests and security/tenant-isolation tests.
- Environments: local/test, isolated staging/Preview and production with separate D1, R2, secrets and origins. Never run production migrations from preview tests.

## 10. Timeline and quotation framework

A credible fixed-price quote requires repository audit, verified provider scopes, target jurisdictions, data licensing, staging resources and acceptance definitions. Do not present speculative pricing as an approved quote.

Planning ranges for a small experienced team, assuming existing code is reused:
- Architecture/schema/API audit and 5.7.1–5.7.2: 2–4 weeks.
- Canonical data, search, destination and map integration: 4–8 weeks.
- My Trip, booking organizer and wallet: 4–8 weeks.
- AI/community/CMS/notifications integration: 4–8 weeks.
- Cross-module security, staging, mobile QA and handover: 3–5 weeks.
- Step 5.6 merchant marketplace/finance is separately gated and overlaps only when shared foundations are stable.

These are planning ranges, not a delivery guarantee. Provider fees, legal advice, licensed datasets, payment underwriting, translation/OCR usage and cloud overages are excluded until independently priced and approved. Every phase quote must itemize engineering, recurring fees, setup, tax, assumptions, exclusions and acceptance evidence.

## 11. Acceptance and release gates

A module is not complete because a page renders or a migration file exists. Each module requires:
1. reviewed source diff and schema/API documentation;
2. unit, migration, authorization, tenant-isolation and regression tests;
3. green required GitHub checks;
4. isolated staging API and browser/mobile evidence from the matching deployment;
5. no fabricated prices, inventory, bookings, visa outcomes, verification or payment status;
6. no production migration, merge or deployment without separate explicit release authorization;
7. rollback, retention and operational handover notes.

## 12. Relationship to Step 5.6 and Steps 5.1–5.5

Step 5.6 is the marketplace/business and merchant-finance domain inside this master architecture. It reuses identity, canonical business/location records, search, reviews, notifications, audit and admin; it is not a separate platform.

After requested 5.6 and 5.7 work is completed and accepted, return to the earlier instruction to resume Steps 5.1–5.5 sequentially. This architecture document does not mark those earlier steps complete.
