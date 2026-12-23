# FLYSMARTGLOBAL — Master Product Roadmap & Implementation Guardrails

**Positioning:** Global Travel Platform — Flights, Hotels, Tours & Global Travel Services  
**Brand line:** One Platform. Every Journey. Worldwide.  
**Initial market:** Mexico. Expand only after validating demand, conversion, partner coverage and operating readiness.

This is the implementation source of truth. It distinguishes existing code, schema foundations, planned integrations and legally gated products. A feature is not live merely because its UI or database tables exist.

## 1. Product principles
- Preserve the existing Cloudflare Pages website, Aviasales/Travelpayouts widgets, affiliate parameters, partner links and AI Assistant.
- Keep EN/ES/VI. Localize real page titles, descriptions, headings and content; do not claim localized SEO URLs until they serve meaningful localized HTML.
- Use modular APIs and provider adapters; partner credentials stay server-side.
- Initial currencies: USD, MXN, EUR and VND. Destination currency belongs in the Destination Dashboard, not a new global selector.
- Show source, timestamp, fees and limitations for exchange rates and estimates. Never fabricate live prices, weather, availability, bookings, rewards or commissions.
- Keep the current affiliate/comparison role. Providers remain responsible for booking, ticket issuance, checkout, changes, cancellations and refunds.
- Payment, custody, money transmission, transferable tokens and exchange remain disabled until legal review, partner approval and operating controls are complete.

## 2. Existing foundation
- Cloudflare Pages hosts the existing website; Pages Functions bridges same-origin /api/* to the Worker API handler.
- D1 migrations 0001 and 0002 were reported successfully applied: accounts/sessions, trips, affiliate events, audit logs and Safe Trip tables.
- Existing backend includes registration/login, My Trips, Safe Trip, admin and partner-postback endpoints. Production readiness still depends on secrets, initial admin bootstrap, account lifecycle security and runtime tests.
- Existing frontend includes EN/ES/VI, Aviasales widgets, affiliate links, Destination Dashboard, My Trips, Safe Trip and AI Assistant UI. UI does not prove a provider/API is connected.
- robots.txt references sitemap.xml. The current sitemap lists only the homepage.

## 3. Phase 1 — Foundation and website structure (P0)
Modules: Home; Flights; Hotels; Tours & Activities; Car Rental; Airport Transfers; Travel Insurance; eSIM; Destinations; Currency & Exchange; Travel Wallet; My Trips; My Account; Partner Hub; Admin Dashboard; Trust & Privacy; AI Travel Assistant.

Delivery order:
1. Preserve and verify current flight and affiliate journeys.
2. Build responsive, accessible navigation and service entry points.
3. Keep destination currency and local context inside Destination Dashboard.
4. Build Mexico-first destination/service content; add markets only with original useful content and relevant provider coverage.
5. Add email verification, password reset, abuse controls, administrator MFA and role checks before broad account rollout.
6. Centralize partner/API access behind server-side adapters and documented contracts.

### SEO requirements
- Homepage title: FLYSMARTGLOBAL – Flights, Hotels, Tours & Global Travel Services.
- Homepage description: Discover and compare flights, hotels, tours, travel experiences, car rentals, airport transfers, eSIMs and currency services worldwide. Explore destinations and plan your next journey with FLYSMARTGLOBAL.
- Localized route plan: /en/, /es/, /vi/; localized metadata/content; canonical and hreflang only when each route resolves to a real, indexable localized page.
- Destination route plan: /destinations/mexico/, /destinations/mexico/mexico-city/, /destinations/japan/, /destinations/japan/tokyo/, /destinations/japan/tokyo/tours/, /destinations/france/paris/, /destinations/vietnam/hanoi/.
- Every published destination page needs unique title, meta description, H1, original helpful copy, internal links and valid canonical.
- Technical checklist: XML sitemap of canonical indexable URLs; robots.txt; Search Console; GA4; HTTPS; mobile performance; canonical; hreflang; breadcrumbs; Open Graph; appropriate structured data; 404/redirect rules.
- Content rules: no mass-generated thin pages, keyword stuffing, fake reviews or unsupported prices.
- Admin SEO fields: title, description, validated canonical override, indexability, social image and localized content. Changes require audit and role protection.
- Reporting: Search Console impressions/clicks/queries/position/index coverage; GA4 organic traffic by country/language; affiliate clicks and conversions where partner data supports it.

**Current limitation:** the language selector changes frontend copy; it does not create independently crawlable /en/, /es/ and /vi/ pages. Do not add hreflang to routes that do not return localized indexable HTML. Do not list destination URLs in sitemap until those pages exist.

## 4. Phase 2 — Travel Wallet + Ledger Engine (P0, before any token)
Wallet experience: per-user wallet; available and pending balances; transaction/reward history; booking payment/refund/reversal history; notifications; admin monitoring. Initial ledger/display currencies: USD, MXN, EUR, VND. Store amounts as integer minor units plus asset code and configured precision. Derive balances from posted ledger entries, never from an editable balance field.

Ledger invariants:
- Double-entry accounting: debits and credits balance per asset for every posted transaction.
- Every operation has transaction ID, unique idempotency key, timestamp, actor/reference and audit trail.
- Posted transactions and entries are immutable. Corrections use a new reversal transaction.
- Pending operations do not become spendable until a validated provider-confirmed event.
- Duplicate provider events are idempotent.
- Admin adjustments require elevated role, reason, audit event and balanced postings.
- Reconcile ledger activity against partner statements and provider references.

Migration 0003 creates asset, wallet, ledger, notification and reward-rule tables plus database guards for immutable entries and balanced posting. This is a schema foundation, not a completed wallet product: wallet UI, posting service, balance API, notification delivery and reconciliation are not claimed live.

## 5. Phase 3 — FLYSMARTGLOBAL Token / rewards (P1, legally gated)
Internal code proposal: FSGT. Start only as a legally reviewed promotional travel reward or booking-credit model, not automatically as cryptocurrency and never promise a fixed cash value. Earning/redemption disabled by default; no cash withdrawal, unrestricted transfers, exchange or trading. Enable only after written market-specific legal review, partner approval, tax/accounting treatment, consumer disclosures and risk assessment. Configure earn/redeem rates, minimum/maximum, eligible services, country restrictions, lawful expiry and refund/cancellation reversals. FSGT is registered disabled and non-transferable by default.

## 6. Phase 4 — Flight booking and reward redemption (P1)
Search through authorized provider; refresh price/availability; authenticate user; calculate eligible discount; show terms; provider handles checkout/payment and confirms booking; only then post approved redemption. Support pending, confirmed, failed, cancelled, refunded and partial-refund states. Reverse rewards through new ledger transactions. Never assume affiliate redirects/widgets support split payment or FSGT; use only approved voucher, discount or partner-funded mechanism.

## 7. Phase 5 — User-to-user exchange (P2, disabled)
Research architecture only. Matching, transfer, custody, trading and settlement stay inactive until country-specific legal approval and licensed-partner contract. FLYSMARTGLOBAL must not collect, pool, hold, net, route or pay out customer money in the initial platform/referral model. Licensed partner owns KYC/AML, sanctions, quote execution, custody, payment rails, settlement and regulated complaints. Calling the product a technology platform does not itself decide licensing status; actual activity and control matter.

## 8. Travel Live and Travel Currency
Prioritize travel utility before payment matching: permission-based GPS off by default; weather, currency and local time with source and timestamp; reference FX clearly distinguished from executable quotes; nearby services based on selected destination or explicitly enabled GPS; travel budget is an estimate, not stored value. Use commercial API terms; do not assume free API tiers allow commercial production use.

## 9. Partner adapter requirements
Document supported countries/currencies/services, quote validity, fees, credentials, webhook signature verification, idempotency, refunds/reversals, data retention, SLA, support ownership, commission and termination terms. Verify legal entity and permissions in official registers. Marketing pages or sandbox credentials do not count as production integration.

## 10. Delivery sequence
| Window | Focus | Release gate |
|---|---|---|
| 0–30 days | Verify affiliate/widget journeys; homepage SEO; account/runtime checks; Mexico content plan; wallet schema | Existing journeys smoke-tested; migration applies cleanly |
| 30–60 days | Wallet read APIs/UI; account lifecycle; first quality destination pages; localized routing | Ledger/auth tests; canonical/hreflang validation |
| 60–90 days | Cheapest Dates/Price Alerts only with partner data rights and scheduled infrastructure; analytics | Real provider data, privacy and consent checks |
| 3–6 months | Partner Hub, supplier outreach, negotiated offers, hotel/tour coverage | Signed contracts, production API approval, reconciliation |
| 6–12 months | Deeper flight search and selected licensed payment integrations | Traffic thresholds, legal/security review and partner approval |

## 11. Definition of done
A feature is complete only when code, migrations, permissions, credentials, error handling, tests, monitoring, disclosures and production deployment are verified. A PR merge is not a production release. A schema migration is not a working wallet. A partner link is not a booking API. A reference FX rate is not a money-transfer quote.
