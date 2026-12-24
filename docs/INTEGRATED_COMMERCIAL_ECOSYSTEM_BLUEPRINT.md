# FLYSMARTGLOBAL — Integrated Commercial Ecosystem Blueprint

**Version:** 1.0  
**Date:** 2026-12-24  
**Status:** Product/engineering blueprint; not a launch or commercial approval  
**Working branch:** release/marketplace-staging-on-main  
**Scope:** Traveler platform + Business Partner platform + centralized administration

## 1. Product outcome

FLYSMARTGLOBAL is one connected global travel platform, not three separate websites. The traveler experience, business portal and admin console share one identity system, API, data model, design system, localization layer and permission model.

The product must remain useful to free/guest travelers. Essential search, safety information and basic trip organization are not paywalled. Paid membership and business promotion add optional capabilities; neither changes factual ranking, safety guidance or provider terms.

### Three connected ecosystems

1. **Traveler:** Explore, Flights, Hotels, Transportation, Things to Do, Destinations, Travel Services, Crypto Travel information, My Trip, My World, AI Travel Assistant, Travel Wallet and optional Premium membership.
2. **Business Partner:** application and verification, business profile, service listings, destination targeting, offers, sponsored campaigns, package/subscription management, billing, invoices and analytics.
3. **Administration:** users/roles, business applications, verification, listing moderation, sponsored inventory, packages, subscriptions, payments/refunds, affiliate programs, revenue reconciliation, source quality, support and immutable audit history.

## 2. Existing foundations to reuse

| Existing component | Current foundation | Reuse / remaining work |
|---|---|---|
| Public flight search | Aviasales / Travelpayouts widget and affiliate identifiers | Preserve existing working widget; verify route/date/passenger handoff and click attribution; do not replace tracking IDs during redesign |
| Affiliate partner links | Existing Travelpayouts short links for Klook, KKday, Tiqets, Localrent, Kiwitaxi and Airalo; /go/{slug} registry and admin verification API | Audit each redirect and provider account; centralize all outbound links; import conversions only from provider evidence |
| Flight fare intelligence | Affiliate Growth plan documents a server-side Travelpayouts price-calendar adapter and cached-price disclosure | Verify endpoint, credentials and API terms before calling it Available; show source/time/cache age and final-provider-price disclaimer |
| Global Search / destination | Search UI, destination discovery/dashboard/map and source/verification foundations | Connect supported provider adapters and licensed destination data; preserve source/freshness metadata |
| My Trip / My World | Existing trip storage, booking references/checklists and destination collections | Extend only after owner isolation, persistence, deletion and mobile flows pass acceptance |
| Partner portal | Authenticated /partner/, application workflow, owner-scoped profiles and service moderation | Reuse as Phase 1 base; add missing organization roles, richer registration, document controls and business self-service |
| Admin marketplace | Existing listing manager, approval/claims/reports and audit/security foundations | Extend into centralized commercial operations; enforce server-side permissions on every API |
| Account/security | Password hashing, secure sessions, verification/reset foundations | Add robust role/organization model, MFA/passkeys later, account recovery and session controls |
| Consent and support | EN/ES/VI consent manager; Contact Center email outcome handling | Finish staging verification before relying on email for business or paid subscription lifecycle |
| AI planner | Existing /api/chat planning foundation | Keep estimates distinct from live supplier data; premium features only after entitlement enforcement and tests |

## 3. Affiliate and provider onboarding register

A provider is not "active" merely because a public application page exists. Track these separate states:

1. Application page available.
2. Application submitted.
3. FLYSMARTGLOBAL approved.
4. FSG tracking URL/API credentials received.
5. Redirect or API integration tested.
6. Click attribution tested.
7. Provider conversion/postback/report connected.
8. Commission reconciled and paid.

### Existing tracked links in current website source

| Provider | Service | Current configured FSG link | Treatment |
|---|---|---|---|
| Aviasales / Travelpayouts | Flights | Existing embedded Travelpayouts widget; current tracking values include publisher ID 825546 and source ID 620597 | Preserve; audit on real provider handoff; do not replace with a generic link |
| Klook | Tours, activities, attractions | https://klook.tpo.li/J6j8f2SN | Existing tracked link; verify redirect and dashboard attribution |
| KKday | Tours / travel products; other categories only if provider contract supports them | https://kkday.tpo.li/57Qm6Uso | Existing tracked link; verify actual eligible product categories |
| Tiqets | Attraction tickets | https://tiqets.tpo.li/gIrl6alA | Existing tracked link; verify destination/product handoff |
| Localrent | Car rental | https://localrent.tpo.li/5xKPxf9s | Existing tracked link; verify markets and attribution |
| Kiwitaxi | Airport transfers | https://kiwitaxi.tpo.li/2Fze38Lu | Existing tracked link; verify route/date support |
| Airalo | eSIM | https://airalo.tpo.li/FzRR9rih | Existing tracked link; verify destination packages and attribution |

These URLs are source-code inventory, not proof that a click or booking has been accepted or paid. Keep each provider's actual contract, market coverage, commission terms, cookie window and paid-search restrictions in the private partner register. Do not expose account credentials or publisher secrets in public code.

### Programs to investigate, not activated

- **Hotels:** Agoda, Booking.com, Expedia/Hotels.com, Trip.com, Stay22 and eligible Travelpayouts offers.
- **Cars:** DiscoverCars, EconomyBookings, QEEQ and Localrent.
- **Transfers / rides:** Uber (publisher approval required), Welcome Pickups, Mozio, GetTransfer and existing Kiwitaxi.
- **Tours:** GetYourGuide, Viator and current Klook/KKday/Tiqets.
- **Insurance:** VisitorsCoverage, SafetyWing, World Nomads, WorldTrips, IMG, IATI and InsureMyTrip, only for eligible customer residence/nationality/destination combinations.
- **eSIM:** Holafly, Saily and Yesim in addition to Airalo.
- **Flights:** Skyscanner, Kiwi.com and Trip.com only after program approval and technical/market terms are confirmed.

First inspect the owner's existing Travelpayouts account for available offers before opening duplicate direct publisher applications. Skyscanner has previously been reported as In Review; do not call it approved without a current approval notice. No application approval, tracking link or API access may be inferred from a public program page.

### Partner onboarding checklist

For every provider store: legal provider name, category, application URL, FSG account owner, application date/status, approved countries, target markets, allowed channels, prohibited keywords, cookie window, commission model, tracking URL/template, subID support, API/widget terms, price-data freshness, data licence, contact, credential secret reference, last tested timestamp, click test, conversion evidence and payout reconciliation.

## 4. Flight comparison and fare intelligence

### Traveler-facing comparison criteria

When comparable provider data is available, rank and explain options using:
- Total displayed price and currency, including known mandatory fees; explicitly mark fees not included or unknown.
- Baggage allowance and paid-baggage caveats.
- Departure/arrival local times, total duration, stops and layover duration.
- Airport changes, self-transfer and separate-ticket risks.
- Fare family, change/refund rules and important restrictions when supplied.
- Booking provider, source and checked timestamp.
- Confidence/freshness state: provider live result, cached affiliate fare, estimated planning range or unavailable.

Offer separate views:
- **Lowest displayed price** — lowest comparable fare from the available data.
- **Best value** — transparent criteria (e.g. price, duration, stops, baggage and self-transfer risk); never present an undisclosed paid ranking.
- **Flexible dates** — cached fare calendar where provider terms/API allow it.
- **Price alerts** — only after opt-in subscriptions, scheduled polling, consented notification delivery, expiry, unsubscribe and rate-limit controls pass end-to-end tests.

A widget/deep-link-only partner does not give FSG permission to claim it independently compared all market fares. If the provider only owns the search/results page, label it as a provider handoff, not an FSG live comparison engine. Never invent baggage, fare rules, prices, seats or inventory. Final price and ticket conditions are confirmed by the provider.

### Fare calendar and alerts

A server-side Travelpayouts Data API adapter is documented as a target foundation. Verify actual route implementation and credentials before enabling. The browser must never receive the API token. Cached fare results must show checked time/cache age and state that prices may change.

Price alerts are a separate feature and remain Coming Soon until all of the following exist: opt-in D1 records, compliant scheduled polling within API limits, observed-price history, duplicate suppression, expiration/deletion, verified email/push delivery, consent and unsubscribe.

## 5. Coupons, promotions and offers

Create one normalized offer registry rather than manually adding unverified coupon text to pages.

Required offer fields:
- provider/business ID and source URL;
- offer title and plain-language description;
- coupon code only when provider explicitly supplies one;
- discount type/value, currency and eligible product;
- eligible destination, market, customer residence/nationality if relevant;
- minimum spend, exclusions, new-customer/loyalty conditions;
- valid-from, valid-until, timezone and redemption instructions;
- landing/deep link with affiliate tracking;
- source evidence, last-verified timestamp, status and reviewer;
- disclosure of whether FSG earns commission.

Lifecycle: Submitted → Evidence Review → Approved → Scheduled/Active → Expired/Paused/Rejected. Expired offers automatically disappear from active search. Recheck on a schedule appropriate to source terms. Never fabricate coupon codes, countdown timers, discount percentages, original prices or scarcity. Do not combine coupon claims with affiliate links unless the partner permits it. Display "terms apply" and link to provider terms. Sponsored offers remain clearly labelled.

## 6. Business Promotion and Sponsored Marketplace

### Registration and verification

Reuse authenticated Partner Portal and expand registration to include company name, category/subcategory, country/city/address, authorized contact, business email/phone, website, multilingual description, service area, hours, services, indicative prices, logo/images and licensing declaration where applicable.

Do not collect passports, bank account details or licence documents until private object storage, encryption, malware scanning, scoped admin access, retention/deletion and audit controls are ready. Store verification states separately:
- registration submitted / pending review / verification required;
- identity checked;
- business registration checked;
- licence checked where legally relevant;
- website checked;
- service information reviewed;
- approved / rejected / suspended / expired.

Payment never grants verified status. A business edit or service change returns the affected content to review. Business contact details are published only with authorization and explicit policy.

### Initial business categories

Accommodation (hotel, resort, hostel, vacation rental, apartment); transportation (car rental, taxi, transfer, private car, bus/shuttle); experiences (tour, activity, attraction, guide); food/local discovery (restaurant, cafe, local food, shopping); travel support (insurance, eSIM, assistance, licensed immigration/visa services); crypto/local services (crypto ATM, exchange information, crypto-friendly businesses). Admin-managed taxonomy must support future categories and country restrictions.

### Listing and sponsored rules

- Standard approved listings remain discoverable.
- Sponsored inventory is a separate placement layer, not a hidden ranking override.
- Every paid placement is labelled **Sponsored** or **Featured** and identifies the business.
- Targeting supports destination, category, service area, dates and eligible market.
- Public results use verified source, listing status, freshness, location and service availability.
- Map/list view, detail pages, contact, website, directions and booking/inquiry links appear only when supplied and verified.
- Paid placement does not buy reviews, verification, safety status or an objective ranking.
- Monitor impressions, clicks, CTR and inquiries; do not claim bookings/revenue without provider-confirmed evidence.

### Proposed packages (configuration only, not prices for sale)

| Package | Initial planning price | Candidate benefits |
|---|---:|---|
| Basic Listing | Free | Standard profile, limited service information, subject to approval |
| Featured Listing | US$19/month | Featured profile/eligible destination placement, extra images, basic statistics |
| Premium Business | US$49/month | More services, offers, enhanced profile and analytics |
| Sponsored Placement | US$99–199/month | Campaign placement in selected destinations/categories, duration and reporting |

All prices are owner-configurable examples, not final offers. Admin controls package price, billing period, benefits, listing/campaign limits, geography, discounts, tax treatment and duration. Paid campaign approval is separate from content approval. No charge or paid placement is activated until a payment provider, refund/cancellation terms, tax treatment and webhook tests are approved.

## 7. Traveler Premium Membership

### Free tier

Keep basic flight search, destination guides, basic tools, basic AI planning where available, My Trip essentials, saved items/bookmarks, public emergency information and access to available provider links free.

### Candidate paid tiers (not yet offered)

- Premium Monthly: proposed US$4.99/month.
- Premium Annual: proposed US$39.99/year.
- Free: US$0.

Premium benefits may include more trips/destinations, advanced multi-destination itineraries, schedule/checklist organization, budget tracking, saved confirmations and references, shareable selected trip details, advanced AI planning and optional ad-free experience. Benefits must be individually entitlement-gated and tested before marketing. Do not promise offline secure documents, priority support or premium AI context until implemented and operationally supported.

Travel Wallet must not store raw card data, unnecessary passport details, seed phrases or sensitive documents in ordinary D1 fields. Use payment-provider hosted checkout and, if documents are later supported, private encrypted object storage with access controls, malware scanning, retention and deletion policies.

### Subscription lifecycle

Free → Trial (if offered) → Active → Past Due → Cancelled / Expired / Suspended. Use provider-confirmed signed webhooks, idempotency keys, event replay protection, server-side entitlement checks, invoice/payment ledger and audit log. Cancellation/expiration removes premium entitlements according to published terms but preserves free account and essential trip information. Clearly disclose renewal date, amount, taxes, cancellation route and refund rules before checkout.

## 8. Payment and finance architecture

Select a PSP only after evaluating country availability for the legal merchant, recurring billing, marketplace/connected-account capability, payout availability, refund/dispute support, supported currencies, tax tooling, fees and compliance. Stripe is a candidate, not a selected or connected provider. Do not collect card numbers or CVV.

Payment states: created → pending → authorized/paid → failed/refunded/partially refunded/disputed. Only signed server-side webhooks may activate a paid entitlement or campaign. Idempotency prevents duplicate charges and duplicate fulfilment. Store provider customer/subscription/payment references, amount/currency, tax/fee/refund amounts and reconciliation metadata, not raw card details.

Keep separate ledgers:
- affiliate click;
- provider-reported booking/conversion;
- commission pending/approved/reversed/paid;
- sponsored campaign gross receipt/refund/payment fee;
- business subscription revenue;
- traveler Premium revenue;
- display-ad revenue only when a real consent-compliant ad integration exists.

Never report the gross value of a traveler's booking as FSG revenue. Calculate MRR/ARR, active paid subscribers, churn, ARPU, CTR and conversion only from authoritative event data. Distinguish gross, net of refunds, payment fees and tax liabilities.

## 9. Unified data model and API domains

Keep Cloudflare D1 as current canonical database until a separately approved architecture change. Use versioned Worker/Pages APIs and shared IDs across all portals.

Proposed domain entities (add only after schema review and migration design):
- users, sessions, user_roles, organizations, organization_members;
- business_applications, businesses, business_verifications, business_documents (private storage metadata only), business_services, business_locations;
- listing_reviews, listing_sources, sponsored_packages, sponsored_campaigns, campaign_targets, campaign_events;
- offers, offer_sources, offer_redemptions (only provider-reported redemption where available);
- membership_plans, subscriptions, entitlements, payment_customers, payment_events, invoices, refunds;
- affiliate_partners, affiliate_programs, affiliate_links, affiliate_clicks, affiliate_conversions, commission_ledger, payouts;
- admin_audit_events, moderation_actions, provider_health, data_refresh_jobs.

Every business-owned row must be tenant-scoped. Admin actions require role-specific authorization and audit records. Public search returns only approved/published records with provenance/freshness. Avoid copying private user trip data into analytics.

## 10. Roles and authorization

- Guest: public search, public guides, safety information, approved listings.
- Traveler Free: own account, basic trips/bookmarks and free tools.
- Traveler Premium: Free permissions plus active entitlements.
- Business Owner: only own organization, applications, profiles, listings, campaigns, invoices and analytics.
- Business Staff: explicitly invited, scoped permissions; not implemented until organization membership/invitation flows exist.
- Moderator: listing/application review, no payment-provider secret access.
- Finance: read/resolve billing and reconciliation within assigned scope; no arbitrary user impersonation.
- Support: scoped ticket access; sensitive trip/payment fields minimized.
- Admin: assigned operational scopes.
- Super Admin: sensitive configuration and role management with strong authentication and audit.

Hiding admin links is not authorization. Enforce permissions on every API read/write, organization ownership, document download and billing action.

## 11. Centralized administration

Admin sections: overview; users/roles; partner applications; business verification; listing/service moderation; categories; sponsored inventory/campaigns; promotion packages; Premium plans/entitlements; payment/refund monitoring; affiliate partners and link registry; commission reconciliation; coupon/offer review; destination/source freshness; support; analytics; API/provider health; audit log.

Use least-privilege roles and append-only audit history for approval/rejection, role changes, package/price edits, refunds, subscription overrides, listing suspension and partner-link activation.

## 12. Phased delivery and acceptance gates

Complete one module at a time. The following phases describe dependency order; they do not authorize a broad simultaneous rewrite.

| Phase | Scope | Indicative engineering effort | External blockers / acceptance |
|---|---|---:|---|
| 0. Stabilize foundations | Finish Contact Center staging gate; mobile-first UX; auth, tenant isolation, API/provider registry, consent and audit foundations | 3–6 person-weeks remaining, subject to current code audit | Owner-approved staging, Resend sender/secrets, device/browser acceptance; no production changes |
| 1. Business registration foundation | Partner registration, expanded categories, verification workflow, business profile/service CRUD, admin approval, role/tenant isolation, public approved listing | 6–10 person-weeks | Staging D1, email verification, secure file storage decision; business can submit, admin review, approved business creates public listing |
| 2. Sponsored listings and offers | Packages, campaign targeting, Sponsored labels, coupon/offer lifecycle, hosted checkout, webhook ledger, expiry, campaign analytics | 8–12 person-weeks | PSP account/merchant eligibility, legal/tax/refund review, signed webhooks; test paid/failed/refund/renewal in sandbox |
| 3. Traveler Premium | Free/Premium entitlements, monthly/annual plans, checkout, webhook sync, cancellation, invoices, advanced My Trip/Wallet/AI entitlements | 6–10 person-weeks | PSP recurring billing approval, terms/privacy review; test subscribe, renew, past due, cancel, refund and expiry |
| 4. Advanced commercial operations | Admin financial reports, affiliate conversion reconciliation, partner analytics, promotions/campaign optimization, international market targeting | 6–10 person-weeks | Partner postbacks/report APIs, tax and data-source licensing, verified transaction evidence |
| 5. Global expansion | More provider adapters, multilingual destination coverage, licensed POI/marketplace data, localization/legal market rules and scale/performance | 8–16 person-weeks | Partner approvals, data licences, local legal review and operating budget |

These are planning effort ranges, not a vendor quotation or a guaranteed calendar deadline. For a small dedicated team, person-weeks translate to calendar weeks depending on staffing and external approval delays. The current repo already contains reusable search, destination, affiliate, account, support, marketplace and partner-portal foundations; avoid rebuilding those modules.

### Budget estimation method

A responsible cash quotation requires a scoped delivery team, final acceptance criteria, merchant country, selected PSP, data/API licences and operating model. Use this transparent calculation rather than presenting an invented fixed quote:

- Engineering cost = approved person-hours × contracted hourly rates.
- QA/security/legal/localization costs = separately scoped specialist hours.
- Third-party costs = Cloudflare, email, PSP processing, maps/POI, AI usage, monitoring, data licences and taxes.
- Contingency = separately approved reserve for provider onboarding and integration changes.

No PSP, paid data API, paid advertising campaign, external contractor or new subscription should be purchased/activated without owner approval. Current infrastructure/third-party cost must be inventoried from actual accounts and invoices before publishing a monthly operating-cost figure.

## 13. Testing and delivery evidence

Each commercial module must pass:
- unit and schema/migration tests on isolated SQLite;
- API authorization, CSRF/origin, rate-limit, idempotency and tenant-isolation tests;
- business/partner/traveler end-to-end journeys;
- payment-provider sandbox and signed webhook tests before any real charge;
- affiliate redirect, click attribution, provider conversion and commission reconciliation tests;
- offer validity, expiry, destination eligibility and coupon-condition tests;
- EN/ES/VI tests, responsive browser tests, accessibility and privacy review;
- audit-log, refund, cancellation, deletion and backup/restore tests.

Production readiness is separate from code readiness. Do not run migrations against production D1, merge PR #67, deploy a Worker, activate a payment provider, charge a customer or publish legal terms without explicit owner approval.

## 14. Known external dependencies and current limitations

- Staging D1/Worker setup and migrations require explicit owner approval; production D1 is off-limits.
- Contact Center email sender/domain and Resend delivery require staging configuration and real inbox evidence.
- PSP/merchant account, recurring billing, international payouts and tax handling are not selected or connected.
- Partner approvals and affiliate API/postback access cannot be created by source-code changes.
- Licensed global POI/business data and mapping/geocoding terms need a selected provider and budget.
- Secure document storage, scanning and retention controls are required before accepting licences or identity documents.
- MFA/passkeys and partner staff invitations remain future security work.
- Coupon availability and price freshness depend on partner-issued data; no scraping or invented offers.
- Premium benefits, paid listings and analytics must not be advertised before their technical and operational acceptance.

## 15. Owner decisions required before commercial activation

1. Confirm legal merchant entity/country and who owns the PSP account.
2. Select approved PSP after country/fee/recurring-billing comparison.
3. Approve final public prices, cancellation/refund terms, taxes and business advertising terms.
4. Supply/confirm verified public company and support identity details.
5. Approve secure document storage and retention policy before collecting regulated documents.
6. Provide partner approval evidence and FSG-issued affiliate/API credentials through secure secret configuration.
7. Explicitly approve staging deployment/migrations and later production release.

**Delivery principle:** implement and test the next dependency in sequence; preserve all working affiliate attribution; show truthful availability; never equate a source-code placeholder, application form, payment attempt, provider click or estimated fare with a completed commercial transaction.
