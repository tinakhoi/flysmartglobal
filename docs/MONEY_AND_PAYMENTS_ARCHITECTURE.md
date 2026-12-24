# FLYSMARTGLOBAL — Money & Payments Architecture and Delivery Plan

**Module:** MONEY-001  
**Requested:** 2026-12-24  
**Status:** Phase 0 hub and navigation implemented on the release candidate; existing indicative currency converter is reused. ATM, remittance, crypto-location feeds and financial-provider APIs are not live; approved data rights and provider access remain required.  
**Target:** Integrate into the existing FLYSMARTGLOBAL web app, account, Global Search, marketplace, maps, partner portal, AI assistant and admin—not a separate product.

## 1. Product boundary

Money & Payments is an information, discovery, location, comparison and referral layer. FLYSMARTGLOBAL does not receive or hold remittance funds, execute currency exchange, issue financial products, process cash pickup, custody/convert cryptocurrency, execute crypto payments or act as a regulated agent unless a separately licensed entity and approved product design are established.

Five landing-page groups:
1. Money & Currency
2. Global ATM Locator
3. Money Transfer & Cash Services
4. Crypto Places & Services
5. Travel Payments & Financial Services

Subroutes should be nested under a shared /money-payments/ route family, with a shared provider/location/search contract. Individual category pages are navigation and SEO surfaces over common services, not duplicated systems.

## 2. Reusable FLYSMARTGLOBAL foundations

Reuse before building:
- Existing Global Search query normalization, destination/country registry and locale routing.
- Marketplace business/service/location records, source provenance, moderation, public profiles and partner claims.
- Existing map/geocoding/GPS opt-in pattern from Travel Safety; reuse map UI and provider abstraction, not emergency-service assumptions.
- Existing provider adapter/API registry direction and Cloudflare Worker API.
- Existing affiliate-link registry and /go/{slug} tracking redirect; provider approval and conversion evidence remain separate.
- Existing account, consent manager, My Trip, AI assistant, admin role/audit and EN/ES/VI UI conventions.
- Existing D1 database and migration/test conventions. Do not create another database or map stack for each financial category.

## 3. Shared domain architecture

### Core normalized records
- financial_categories: stable key, parent, localized labels, active state.
- financial_providers: provider identity, category, official URLs, supported countries, integration state, legal/partner status, credential reference (never secret value), API terms, rate limits, contact and review date.
- financial_locations: provider ID, normalized address, country/region/city/postal code, coordinates, timezone, source record ID, source URL, source type, licence/usage terms, first/last seen, last checked, next refresh, data status, publication status.
- financial_location_capabilities: location ID, capability code, direction (send/receive/buy/sell/deposit/withdraw/merchant-pay), evidence/source, verified-at, expiry.
- financial_location_hours: location ID, day, opening intervals, timezone, source and last checked; unknown remains unknown.
- financial_rates: base/quote, rate, source/provider, rate type, effective date/time, fetched time, stale-after and indicative/live classification.
- financial_provider_sources: provider, source/API, contract/terms, permitted purposes, countries, attribution, caching/retention, refresh policy.
- financial_user_reports: correction/closure/service mismatch reports, moderation state, evidence and audit.
- financial_partner_applications: organization, requested categories/locations, verification and approval state.
- financial_campaigns: provider/listing, targeting, sponsored disclosure, budget/billing reference and audit.
- financial_events: privacy-minimal search/click/directions/referral events; no precise GPS or sensitive financial data in analytics.

All provider-owned IDs are namespaced. Location identity must not rely on name/address alone. Tenant-owned partner changes are moderated before public publication. Public responses expose provenance, status and checked timestamp.

### Verification states
Use the requested statuses with precise semantics:
- Official Provider Data: response/data directly from the provider's authorized source.
- Authorized Data Source: licensed/contracted data feed.
- Verified Location: FSG has performed a documented check against a reliable source; include checked date and scope.
- Partner Location: submitted by an approved business/partner, not automatically independently verified.
- Community Submitted: user submitted; not verified.
- Pending Verification: awaiting review.
- Information Outdated: freshness threshold passed or source marks stale.
- Service Availability Not Confirmed: location exists but a specific transaction/capability is not evidenced.

Do not collapse source type and verification state into one field. An official-source record can still be stale. A verified address does not prove cash-pickup, buy/sell, deposit, card-network or 24-hour capability.

## 4. Shared Global Map and location search

One map/search service supports ATMs, remittance agents, crypto ATMs, crypto cash-out, crypto-friendly merchants and future financial POIs.
- Search inputs: country, city, address, provider, category/capability, and optional GPS after explicit user action.
- Manual address search must work without GPS.
- Geocode address → resolve ambiguity → user selects country-qualified candidate → query approved provider adapters and eligible first-party records.
- Normalize coordinates and distance; do not merge duplicates unless matching rules and source IDs justify it.
- Results: map/list toggle, distance, address, provider, supported evidenced capabilities, opening hours only when sourced, directions, official provider link, source and last-checked timestamp.
- Do not cache or display third-party POI data beyond each provider's licence.
- GPS coordinates are transient request data; do not persist precise coordinates in D1 or analytics by default.
- Empty/error/partial/stale states must say what was searched and which sources did or did not respond.

## 5. Provider and data-source assessment

| Provider/source | Public evidence found | Integration decision |
|---|---|---|
| MoneyGram Agent Locator API | Official developer documentation describes OAuth 2.0 client-credentials access and GET /agentlocator/v2/locations; requires address, ISO-2 country and search radius; returns address, hours, contact, coordinates/distance and locationServices. | Technically documented. Production access, credentials, permitted display/caching, countries, quotas, fees and contract must be confirmed with MoneyGram before activation. Do not assume approval. |
| Western Union | Official customer help directs users to its agent locator; official partner/agent onboarding exists. No public, generally available agent-location API contract was established in this research. | Phase 2 initially link to official locator by country. Seek written partner/API/data access; do not scrape or reverse-engineer website endpoints. |
| Walmart Money Services | Walmart developer ecosystem documents Store Service Locator API using OAuth, but the public material located describes store access points/fulfilment categories, not proof that Money Services or money-transfer/cash-pickup capabilities are returned. | Do not map generic Walmart stores as money-transfer agents. Request approved API scope and verify specific money-services capabilities; until then link to official Walmart store/services pages only. |
| Visa Global ATM Locator | Official developer docs permit sandbox access for developers; production requires issuer status or Visa pre-approval and a licensing agreement. Coverage depends on its availability matrix. | Candidate for card-network ATM locations only after production approval/licence. It does not establish every bank's full ATM capabilities. |
| OpenStreetMap / Overpass | Community map data, not a verified ATM/remittance feed. Use only where relevant tags exist and applicable ODbL attribution/share-alike and service policies are met. | Optional discovery fallback, explicitly Community Submitted/Unverified; never infer cash services, card acceptance or 24-hour operation from a generic ATM node. |
| Frankfurter API | Official site describes 219 currencies and 39 other assets from 133 central banks/official sources; rates are reference rates updated during the day, not guaranteed real-time retail quotes. Its data terms state source terms still apply and data may be late/missing/revised. | Candidate for indicative/reference currency conversion with date, source and indicative disclaimer. Validate each currency pair and underlying source terms; not a cash-exchange quote. |
| CoinATMRadar / crypto ATM directories | Public search surfaced operator reporting integrations and third-party references, but no authoritative public commercial API licence, SLA, coverage or fee schedule was confirmed. | No integration until direct written API/redistribution permission, field definitions, update cadence and buy/sell capability evidence are obtained. |
| Crypto ATM operator feeds | Operator systems can publish location, online status, buy/sell flags, fees/limits to directory partners (examples documented by operator support materials). | Future direct operator integrations; per-machine capability and freshness must be verified. |
| Crypto-friendly businesses | Existing marketplace partner profiles and moderated listings can be extended. | Accept partner-submitted payment claims only with evidence and date; label Partner Location until checked. |

No provider API costs, quotas, production country coverage or commercial rights should be invented. Record the vendor's written answers and contract in the provider registry before coding production adapters.

## 6. Currency data rules

- Initial converter may use Frankfurter v2 as an indicative reference-rate candidate after a terms/attribution check.
- Show base, quote, numeric rate, source, effective date/time, fetched time and "Indicative reference rate — not a cash exchange quote".
- Never label reference rates "live market rate". Distinguish the source publication timestamp from FSG fetch time.
- Do not imply fees, spreads, card issuer rates or cash bureau rates are included.
- Unsupported pairs return a clear unavailable state; never silently substitute USD/EUR or a guessed rate.
- Country currency guide content must cite an official central bank/government source and be reviewed; local cash/card guidance varies by merchant and jurisdiction.

## 7. Category-specific behavior

### Money & Currency
Base/target currency selector, amount, converter, source/date, country currency profile, local cash/card tips and international payment guide. No remittance quote or exchange transaction.

### Global ATM Locator
Only source-backed ATMs. Filters: bank/network/independent where provider type is explicit; withdrawal/deposit/24-hour only where per-location evidence exists. Card-network logo or ATM brand is not a guarantee of acceptance for a particular user's card.

### Money Transfer & Cash Services
Separate Send Money and Receive/Cash Pickup filters. Each result lists provider, address, hours (if available), source, freshness, and capability evidence. MoneyGram's locationServices may support capability-specific filtering when the approved API response supplies it. A generic agent marker is not proof of every transaction type.

### Crypto Places & Services
Separate Buy Crypto, Sell Crypto for Cash, Crypto-to-Crypto, Merchant Payments and spend/referral services. No inference from "crypto ATM" alone. Fees, limits, supported coins and operating status are shown only when current source evidence exists. Gift-card/eSIM/travel referrals use the existing affiliate registry and approved provider terms.

### Travel Payments & Financial Services
Information and comparison only initially: card networks, prepaid cards, wallets, cashless payment, travel budget and digital-nomad money guides. Referral links only after approval and tracking verification. No FSG payment processing.

## 8. AI assistant contract

Intent router recognizes category, provider, requested capability and location. Example:
- "Western Union near me" → Money Transfer → provider Western Union → request GPS only after user tap or ask manual location.
- "Receive MoneyGram cash in Mexico City" → filter Receive/Cash Pickup; show only capability-confirmed records.
- "Sell Bitcoin for cash" → Crypto Places → Sell for Cash; exclude buy-only or unknown capability.
- "ATM near my hotel" → ask hotel/address if missing; no GPS assumption.

AI can invoke the same search API and render returned results. It must never generate location, hours, fee, rate, cash-out capability or availability itself. If no verified records are returned, say so and offer the official provider locator.

## 9. Navigation and localization

Add Money & Payments to the existing service taxonomy and desktop menu. Mobile retains the existing five primary dock destinations; Money & Payments is an Explore/service category, not a sixth dock item. Use localized EN/ES/VI labels, route slugs stable across locales, keyboard-accessible desktop menu and expandable mobile menu. Each landing page has localized metadata and honest integration state.

## 10. Admin and governance

Admin manages provider registry, categories, source contracts/terms, country coverage, capabilities, data refresh status, verification queue, partner applications, correction reports, affiliate links, sponsored inventory and analytics. Every privileged change is role-checked and audited. Provider onboarding fields include owner, technical contact, agreement status, credential reference, allowed purpose, coverage, rate limit, costs, attribution, cache limits, SLA, last health check and expiry.

## 11. Monetization boundaries

Reuse existing affiliate redirects for eligible financial referrals after written program approval and link tests. Sponsored placements require separate labels, targeting rules, billing, review and ad-policy compliance; emergency or safety results must not be pay-to-rank. Business subscriptions and Premium entitlements depend on the existing future PAY-001 design and cannot be activated by this module alone. Never imply FSG earns a commission from a provider unless conversion evidence confirms it.

## 12. Delivery phases, effort and planning budget

Indicative engineering effort for a small experienced team; excludes external partner waiting time, legal advice and vendor fees. These are planning ranges, not fixed quotations.

| Phase | Scope | Effort | Planning calendar (one small team) |
|---|---|---:|---:|
| 0 — foundation | taxonomy, routes, shared provider/location contracts, currency reference API, map/search reuse, provenance, admin source registry, EN/ES/VI | 3–5 person-weeks | 3–6 weeks |
| 1 — ATM and global map | basic ATM discovery, map/list, manual search, consented GPS, provider adapter interface, verified capability filters, test coverage | 4–7 person-weeks | 4–8 weeks |
| 2 — remittance | MoneyGram adapter after credentials/contract; WU official locator handoff until API access; Walmart info/locator only after service capability evidence | 4–8 person-weeks | 4–10 weeks plus partner onboarding |
| 3 — crypto places | licensed crypto ATM data, buy/sell cash capability, crypto-friendly listings, moderation and provider profiles | 5–9 person-weeks | 5–10 weeks plus data licensing |
| 4 — advanced services | travel payment guides/referrals, approved affiliate providers, sponsored placements, AI intent routing, analytics and admin reporting | 5–8 person-weeks | 5–9 weeks |
| **Total** | Sequential delivery; scope may change after source contracts and coverage review | **21–37 person-weeks** | **21–43+ weeks** for one small team, excluding external delays |

Planning engineering budget scenario only: at an illustrative blended rate of US$40–100/hour and 40 hours/person-week, 21–37 person-weeks implies approximately US$33,600–148,000 engineering. This is not a quote or commitment; actual local rates, team mix, QA, security, legal, localization and rework can change it materially. Do not present it as the user's payable cost.

### Monthly operating costs
Cannot responsibly quote a single amount before choosing licensed map/POI and provider data plans. Cost buckets:
- Cloudflare Workers/D1/Pages and observability: actual usage/account plan.
- Maps tiles/geocoding/routing: selected provider, requests, cache/display licence.
- Provider API access: contract-specific, may be free, usage-based or unavailable.
- Email/notifications: actual provider plan and volume.
- AI: model and token usage, only when AI provider is configured.
- Security, backups, legal/compliance and support: operating budget.
Do not assume OpenStreetMap public tile servers are a free commercial production SLA. Use a compliant tile/geocoding provider or self-host within licence and operations budget.

## 13. Test and release gates

1. Unit/schema tests for provider adapters, provenance, capability filters and rate freshness.
2. API tests for input validation, rate limiting, secret isolation, provider timeout/partial failure and cache policy.
3. Geocoding tests for accented names, duplicate city names, country qualification, postal codes and numeric street addresses.
4. Map tests for GPS denial, manual search, map/list consistency, directions, no-results and stale data.
5. Capability tests proving Send ≠ Receive, Buy ≠ Sell, Crypto ATM ≠ crypto cash-out, and unknown ≠ supported.
6. EN/ES/VI tests, keyboard/screen-reader checks, mobile widths and slow/offline provider behavior.
7. Provider sandbox tests and written commercial permission before production adapter.
8. Staging D1 migration + Worker + browser end-to-end only after explicit owner approval; never production D1 during development.
9. No merge/deploy/paid API activation/contract/payment without explicit owner approval.

## 14. Immediate implementation order

1. Add MONEY-001 to the module register and roadmap.
2. Inspect and reuse current route/navigation, map, global search, provider registry, affiliate redirect and admin foundations.
3. Implement Phase 0 only; test and review before Phase 1.
4. Do not implement mock financial locations or show fictional provider integrations.
5. Continue one module at a time and report exact commit, test result, browser/device evidence and blockers.
