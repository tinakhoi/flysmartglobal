# FLYSMARTGLOBAL — Product Strategy & Delivery Roadmap

**Brand line:** Build smart. Grow globally.  
**Core promise:** We do not only help people search for flights. We help them discover the most economical practical way to travel within their needs and budget.

## 1. Product goal

Move FLYSMARTGLOBAL from an affiliate-service introduction website toward a measurable travel platform with real visitors, useful repeat-use tools and affiliate revenue.

The platform should:
- Attract international travelers with clear comparison journeys.
- Help users compare practical trip choices, not just headline ticket prices.
- Turn searches into qualified partner referrals and measurable bookings.
- Build repeat usage through My Trips, saved searches, price alerts and an AI Travel Assistant.
- Keep the website and a future iOS/Android app on shared APIs and account services.

FLYSMARTGLOBAL is an independent comparison and affiliate platform. It is not the ticket issuer or booking merchant unless a future, explicitly approved product integration changes that role. Providers remain responsible for booking, payment, changes, cancellation and refunds.

## 2. Customer value features

| Capability | Intended customer value | Dependency / honest launch rule |
|---|---|---|
| Cheapest Dates | Compare dates across a flexible travel window and reveal lower-fare days. | Requires suitable date-search API/data. Do not invent calendar prices from a single-date widget. |
| Nearby Airports | Compare airports near both origin and destination. | Requires airport geo-data and provider search support for multiple airport codes. |
| Flexible Routes | Explore connecting flights and multi-leg options. | Requires provider/API support and clear total journey details. |
| Price Alerts | Save a route and notify a customer when a monitored fare changes. | Requires persistent user accounts, scheduled fare checks, notification delivery and partner data rights. |
| Total Trip Cost | Compare fare, baggage, fees and ground transport. | Show known costs separately; label estimates and unknown fees. Never imply all ancillary fees are included if they are not. |
| AI Travel Assistant | Understand intent, compare trade-offs, explain options and organize a trip. | AI must use approved live data sources for factual prices/availability; secrets stay server-side. |
| My Trips | Save and organize plans across devices. | Requires authenticated accounts and a shared persistent database; current browser-local data is not cross-device sync. |

### Example journey

A customer wants to travel from Mexico City to Tokyo in April. The product should eventually compare:
1. Flexible departure and return dates.
2. Nearby departure and arrival airports.
3. Direct and connecting / multi-leg possibilities.
4. Fare plus baggage and known fees.
5. Ground transport and other relevant trip costs.
6. A clear explanation of trade-offs and a link to the booking provider.

The system must only display live prices and availability when returned by a connected provider. Otherwise it should explain what is not yet available.

## 3. Delivery plan

### 0–30 days — Validate the foundation
- Test the full experience on common mobile and desktop screen sizes.
- Verify Aviasales search and all affiliate destinations: KKday, Localrent, Kiwitaxi, Klook, Tiqets and Airalo.
- Confirm each affiliate account's approval, tracking ID, active program and payout configuration from the partner dashboards.
- Set up and verify Google Analytics 4 events and Google Search Console ownership/sitemap.
- Review Privacy, Terms and Affiliate Disclosure for accuracy and consistency.
- Confirm the canonical domain and redirects.
- Define the first AI Travel Assistant scope, data sources and safety boundaries.

**Evidence rule:** Do not mark any item complete until it has been tested and its result recorded. Repository presence alone does not prove an affiliate account is approved, an analytics property is receiving data, or a page is legally sufficient.

### 30–60 days — Smarter discovery
- Design and validate Cheapest Dates.
- Implement Nearby Airports comparison.
- Prototype Flexible Routes only where provider data supports it.
- Define Price Alerts data model, monitoring frequency, consent and notification channel.
- Build route landing pages with useful, accurate content.

### 60–90 days — Measure real customer behavior
Track:
- Search starts and completed searches.
- Search-to-partner click-through rate.
- Partner-reported bookings and commission, where reporting is available.
- Price-alert subscriptions and return visits.
- AI assistant engagement and helpfulness feedback.
- Mobile performance, errors and page speed.

Use partner-reported conversion data rather than claiming a booking from an outbound click.

### 3–6 months — Grow partner value
- Expand relevant supplier relationships.
- Use traffic, search demand and conversion evidence to negotiate improved commission rates, coupon codes, exclusive offers or commercial terms.
- Prioritize providers based on customer value, data quality, conversion and support.

### 6–12 months — Deeper integrations
- Evaluate deeper flight search APIs when traffic, partner approval, data rights, technical capacity and unit economics justify the investment.
- Expand multi-country and multi-currency support.
- Consider a React Native + Expo app after the shared API, account and trip workflows are stable.

## 4. App-ready architecture

### Target principles
- API-first: website and mobile app call the same versioned backend APIs.
- Provider adapters: flight, hotel, transfer and activity suppliers are accessed through server-side adapters; provider-specific details do not leak into the app UI.
- Central identity: one account and authorization model for web and mobile.
- Shared data: My Trips, saved searches, alerts, preferences and consent are stored centrally.
- Secure AI: model keys and partner credentials exist only in server-side secrets; never ship them in browser or mobile bundles.
- Observability: record errors, latency and business events without logging passwords, tokens, payment details or precise location unnecessarily.
- Localization: EN/ES/VI from the beginning; design data and API responses to support additional locales and currencies.

### Proposed stack direction
- Website: keep the existing Cloudflare Pages site and preserve working affiliate widgets/links.
- Mobile: React Native + Expo for iOS and Android when the product is ready.
- API: versioned, shared service layer (initial target: `/api/v1`).
- AI: server-side orchestration through the API; never expose provider/model keys to clients.
- Database target proposed by product owner: Supabase (Postgres + Auth) for centralized accounts and application data.

### Existing infrastructure and migration guardrail
The repository already contains a Cloudflare Pages Functions API bridge and a Cloudflare D1 database with migrations applied. Do not abruptly replace or delete this working foundation. Before adopting Supabase as the canonical database:
1. Inventory the current D1 tables, API routes, authentication/session model and live data.
2. Map each table and constraint to a Supabase/Postgres schema.
3. Define migration, validation, rollback and backup procedures.
4. Confirm ownership, access policies (including row-level security), secrets and production environment setup.
5. Migrate and test in staging before changing production traffic.

Until that migration is explicitly completed and verified, the existing D1 runtime remains the current backend. Avoid split-brain writes between D1 and Supabase.

### Proposed API surface (design target, not a claim of implementation)
- `GET /api/v1/airports/nearby`
- `POST /api/v1/flight-search`
- `GET /api/v1/flight-search/calendar`
- `POST /api/v1/price-alerts`
- `GET /api/v1/price-alerts`
- `DELETE /api/v1/price-alerts/:id`
- `GET|POST /api/v1/trips`
- `GET|PATCH|DELETE /api/v1/trips/:id`
- `POST /api/v1/assistant/chat`

All endpoints require documented authentication/authorization where personal data is involved, input validation, rate limits and consistent error responses. Provider calls and AI calls must be server-side.

## 5. Revenue and partner strategy

The first revenue engine is qualified affiliate referrals, not collecting ticket payments. Focus on:
- Accurate search experience and partner tracking.
- Relevant service coverage around a trip (stays, transfers, activities, eSIM and insurance).
- Clear disclosures and trustworthy content.
- Measurement from search to outbound click to partner-reported booking/commission.
- Negotiating better terms only after credible traffic and conversion evidence exists.

Do not present a partner as approved until its dashboard confirms approval. Do not display fabricated prices, fake bookings, fabricated reviews or guaranteed savings.

## 6. Launch-readiness checklist

The following are verification tasks, not automatically completed by adding this document or a UI section:
- [ ] Mobile and desktop QA recorded.
- [ ] Aviasales widget and each affiliate link tested end-to-end.
- [ ] Affiliate approval and payout status confirmed per partner.
- [ ] GA4 events receiving test traffic and Search Console verified.
- [ ] Privacy, Terms and Affiliate Disclosure reviewed and published.
- [ ] Canonical domain selected, DNS and redirects checked.
- [ ] AI Travel Assistant v1 scope and live-data limitations documented.

## 7. Definition of success

The first milestone is not “many features on a page.” It is a dependable product that:
- helps a real traveler make a better-informed trip decision,
- sends accurate and properly tracked referrals to providers,
- measures what customers actually do,
- earns trust through transparent limitations,
- and can grow into a shared web-and-mobile platform without rebuilding the core twice.
