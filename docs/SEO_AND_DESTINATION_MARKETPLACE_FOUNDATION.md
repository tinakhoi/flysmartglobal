# FLYSMARTGLOBAL — SEO & Destination Marketplace Foundation Audit

Audit baseline: `main` branch repository tree and source files inspected on 2026-12-23.
Production URL: https://flysmartglobal.pages.dev/
Working branch: `feat/destination-marketplace-seo-foundation`

> This is a source-code audit, not a live crawl. HTTP status, Google indexing, Core Web Vitals, mobile rendering and external provider/API behaviour still require separate verification.

## 1. Existing HTML pages found

The repository tree contains 22 `index.html` pages:

| Language | URL path | Initial finding |
|---|---|---|
| EN | / | Title, description, canonical, OG and Organization JSON-LD present |
| EN | /airport-transfers/ | Title, description, canonical, hreflang (4 tags), one H1 |
| EN | /cheap-travel/ | Title, description, canonical, hreflang (4 tags), one H1 |
| EN | /esim/ | Title, description, canonical, hreflang (4 tags), one H1 |
| EN | /tours-tickets/ | Title, description, canonical, hreflang (4 tags), one H1; description needs full review |
| EN | /travel-tools/ | Title, description, canonical, hreflang (4 tags), one H1 |
| EN | /travel-guide/ | Title, description, canonical, one H1; hreflang not found in source inspection |
| EN | /travel-safety/ | Title, description, one H1; canonical and hreflang not found in source inspection |
| EN | /trust-safety/ | Title, description, canonical, hreflang (3 tags), one H1 |
| EN | /legal/ | Draft title and description; canonical and hreflang not found |
| ES | /es/airport-transfers/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| ES | /es/cheap-travel/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| ES | /es/esim/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| ES | /es/tours-tickets/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| ES | /es/travel-tools/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| ES | /es/trust-safety/ | Localized title, description, canonical, hreflang (3 tags), one H1 |
| VI | /vi/airport-transfers/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| VI | /vi/cheap-travel/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| VI | /vi/esim/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| VI | /vi/tours-tickets/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| VI | /vi/travel-tools/ | Localized title, description, canonical, hreflang (4 tags), one H1 |
| VI | /vi/trust-safety/ | Localized title, description, canonical, hreflang (3 tags), one H1 |

## 2. Sitemap and robots baseline

- `robots.txt` allows crawling and points to `/sitemap.xml`.
- The current sitemap contains 21 URL entries.
- The sitemap includes the homepage, several EN/ES/VI service pages and selected guide/safety pages.
- The sitemap does not include every one of the 22 discovered HTML pages: notably `/legal/` is absent. It also has no hreflang `xhtml:link` alternates.
- Sitemap dates and priorities must be maintained from real content updates; they must not be used to imply freshness that has not occurred.

## 3. Confirmed initial SEO issues

1. `/travel-guide/` lacks hreflang tags in the inspected HTML.
2. `/travel-safety/` lacks a canonical link and hreflang tags in the inspected HTML.
3. `/legal/` is explicitly labelled Draft and lacks a canonical link and hreflang tags in the inspected HTML. Legal copy must be reviewed before publication; do not silently present draft terms as final.
4. Sitemap coverage and language alternate declarations are incomplete.
5. EN/ES/VI coverage is uneven: several useful pages have no localized counterpart. Do not create thin translated pages merely to fill URL slots.
6. This initial audit has not yet validated unique metadata site-wide, structured data correctness per page, image alt text quality, internal-link depth, live response codes, indexing or mobile/desktop rendering.

## 4. Page inventory versus requested roadmap

The user-requested capabilities (Flight Search, Hotels, Destination, Trip Planner, Budget Calculator, Currency, Weather/Local Time, Flight Tracker, Emergency Assistance, Immigration, DMV/Driving, Contact, About, FAQ, Partner, Affiliate Disclosure, Privacy, Terms) are not all represented as separate `index.html` routes in the repository tree.

Some may be embedded tools, JavaScript modules, or sections on existing pages. Before creating new SEO landing pages, map each capability to its actual working UI and API. Create a dedicated indexable URL only where it offers distinct, useful, localized content and a functioning user journey.

## 5. Destination Marketplace architecture — proposed boundaries

Reuse where technically suitable:
- `destination-dashboard.js` and `destination-discovery.js` for existing destination discovery and weather experience.
- Existing EN/ES/VI language selector and localized UI patterns.
- Cloudflare Pages + Pages Functions/Worker + D1.
- Existing affiliate click tracking and affiliate event foundation.
- Existing user sessions, admin roles and audit log patterns.

Build new, isolated marketplace modules:
- Destination registry and translated destination content.
- Service category registry and translations.
- Business directory, public profile, provider/source provenance and verification state.
- Business services, service areas, locations, contact channels, hours and media.
- Offers with provider, evidence/source, terms, validity window and expired-state handling.
- Partner application and moderation workflow (public submissions must remain pending until approved).
- Search/filter API and map integration behind a provider abstraction.
- Admin moderation UI and audit trail.
- Partner self-service dashboard only after application, authorization and moderation controls are tested.

Suggested public status labels:
- Verified business (only after documented checks)
- Partner-submitted — pending review (not public)
- Listed by data provider (name the source)
- Not independently verified

Ranking must not be determined solely by commission. Paid placements must be labelled. No direct payments are needed for the initial marketplace.

## 6. Destination data and privacy rules

- Support country, city, region/neighbourhood and address-level search.
- Use ISO country codes and stable internal destination IDs; keep display names translated separately.
- Store coordinates only for published business/destination locations where there is a legitimate purpose.
- Never persist a traveler's precise GPS location for ordinary nearby search. Request browser permission only after an explicit user action; process coordinates transiently.
- Provide manual city/address search when GPS is declined.
- Store source URL/provider, source checked time and verification status for imported public business data.
- Do not invent contacts, prices, ratings, opening hours, licences or discounts.
- Treat provider availability, map terms, API limits and attribution requirements as integration acceptance criteria.

## 7. Implementation sequence

### Step 0 — audit and safety baseline
- Finish route inventory and static SEO checks.
- Confirm what is an actual page versus an embedded module.
- Keep all work on a feature branch; no production deployment.

### Step 1 — SEO foundation
- Correct canonical and hreflang for real language equivalents.
- Build accurate sitemap coverage and x-default policy.
- Add page-specific metadata, OG/Twitter metadata, suitable schema and breadcrumbs.
- Create genuinely localized content, not word-for-word translation.
- Add automated static SEO checks to CI.

### Step 2 — Marketplace Phase A
- Destination landing pages and destination search.
- Category navigation and service filters.
- Public listing/profile shell with source and verification labels.
- Map provider abstraction and opt-in GPS/manual address fallback.
- EN/ES/VI support.

### Step 3 — Phase B
- Business directory management, services, offers, moderation and affiliate tracking.
- Source and expiry validation for every offer.

### Step 4 — Phase C
- Partner applications, document-review workflow, account permissions and partner dashboard.
- Admin approval required before publication.

### Step 5 — Phase D
- Paid profiles, featured placement and sponsored inventory only after legal, pricing, billing and disclosure design is approved.
- Do not enable payment execution without explicit authorization and compliance review.

## 8. Release gates

- Static tests pass.
- Worker/API tests pass in a non-production environment with required D1 bindings and secrets.
- Provider API tests and map attribution verified.
- GPS consent and no-storage behaviour verified.
- EN/ES/VI content reviewed.
- Accessibility and responsive checks completed.
- Production release remains a separate explicit approval.


## 9. Implemented on the feature branch (not deployed)

Working branch: `feat/destination-marketplace-seo-foundation`.

- Added three destination marketplace landing pages: `/destinations/`, `/es/destinations/`, `/vi/destinations/`, each with localized title, description, H1, introduction, canonical, reciprocal hreflang including x-default, Open Graph, WebPage and BreadcrumbList JSON-LD.
- Added destination search controls for country, city, neighbourhood, manual area/address text, service category and nearby radius.
- Added public API routes for service categories, destination lookup, published business search, nearby search, active offers and public business profile details.
- Nearby search requests browser GPS only after the visitor presses the location button. Coordinates are sent in a POST body for the request, are not written to D1, and are not placed in the URL. Hashed rate-limit keys use the existing auth-attempt table.
- Added an interactive Leaflet map with markers for published businesses that have coordinates. It uses OpenStreetMap standard tiles for low-volume development only; production scale requires a tile provider with suitable commercial terms and capacity.
- Added additive D1 migrations 0010–0012 for destination hierarchy/translations, service categories/translations, business directory/profile data, offers, affiliate-link metadata, partner applications and moderation history. Seeded 49 service categories in 3 languages and 16 starter destination records in 3 languages.
- No fake businesses, ratings, opening hours, prices or offers have been seeded. Public API search returns only businesses whose listing status is published. Partner submissions remain pending by default.
- Updated existing page metadata with missing canonicals and WebPage/BreadcrumbList JSON-LD. The legal page is explicitly noindex while its content remains a draft. Sitemap now includes the destination pages and reciprocal xhtml language alternates for translated page groups.
- Added a static SEO audit to CI and extended migration validation to check marketplace tables, seed counts and public API route presence.

## 10. Current validation and remaining release gates

- GitHub Actions static site validation and the multilingual SEO audit have passed on the feature branch; latest confirmed SEO audit reported 25 HTML pages, 0 errors and 0 warnings.
- The full SQLite migration chain 0001–0017 has passed isolated in-memory validation, including required tables, foreign-key checks and SQLite integrity. Worker security and public-marketplace visibility regression tests also pass.
- No Cloudflare D1 migration has been applied. No production deployment or merge has occurred.
- No live Cloudflare Worker/D1 end-to-end test has been performed for the new API routes. The preview must have the new migrations applied in a separate staging D1 database before API testing.
- Country selection now supports all 249 ISO 3166-1 alpha-2 country/territory codes, with localized display names generated for EN/ES/VI. The D1 destination hierarchy currently contains a small starter set (Japan, Mexico, United States, France, Spain, Thailand and selected cities/neighbourhoods); a complete global city/region gazetteer is still not loaded.
- No business/offer records exist yet; the marketplace must show an honest empty state until real records are sourced and reviewed. Public destination lookup now excludes draft starter records, so only explicitly published destination data can appear.
- Partner application intake, partner account-scoped dashboard, business/service submission, administrator moderation UI and offer-management UI are implemented on the feature branch. Secure document upload/review, paid commercial placement and real partner billing remain unimplemented.
- The map is interactive when approved location records exist, but no actual business pins can appear until real published records with coordinates are added.
- Responsive behaviour has been authored with mobile breakpoints but has not yet been visually verified on real mobile/desktop browsers.
- Before production: review map tile terms/provider, test API with staging D1 and secrets, test GPS consent and rate limits, validate source provenance and content moderation, complete EN/ES/VI content review, then request separate production release approval.


## 11. SEO quality controls added after the initial pass

- Public pages now receive Open Graph title/description/URL and Twitter summary metadata where missing; duplicate social tags were removed.
- The static SEO audit now checks canonical uniqueness and URL match, required social metadata, duplicate titles/descriptions, hreflang reciprocity, sitemap coverage and sitemap hreflang targets.
- The legal page remains explicitly noindex and is intentionally excluded from the public sitemap while it is still a draft.
- The destination pages include visible breadcrumbs and links to related travel tools and service pages.
- The keyword map is recorded in `docs/SEO_KEYWORD_MAP_EN_ES_VI.md`. Search-volume claims are intentionally omitted until Search Console/Keyword Planner data is available.


## 12. Phase B administration foundation

- Added administrator-only API endpoints to create/list business records and update listing/verification status.
- New business records are always created with `listing_status='pending'`; partner-originated records start as `pending_review`.
- Publishing requires an English display name and a location. A business marked Verified requires explicit administrator confirmation and a source URL. Pending/rejected/expired verification states cannot be publicly published.
- Publishing an approved business also publishes its pending service records; suspending/removing a business suspends its published services.
- Added administrator-only offer create/list/status endpoints. Offers are created as pending and cannot be published without a source URL, source-check date and a non-expired validity period.
- Added a multilingual administrator management panel inside the existing Admin Dashboard. It authenticates through the existing account session; server-side role checks remain authoritative.
- Existing public Partner Hub form is still a local-device draft only and clearly tells applicants it has not been sent. It is not being treated as a real partner application workflow; Phase C must replace it with the server-side pending-review application system.


## 13. Global country selector

- The destination country selector now returns the 249 ISO 3166-1 alpha-2 country/territory codes and localizes display names with the runtime `Intl.DisplayNames` API for EN/ES/VI.
- Only selected starter cities and one neighbourhood are currently in D1. For countries without a city gazetteer entry, visitors can still select the country and manually enter a city, neighbourhood or address; search is constrained by country code and locality/address text.
- A full city/region/address gazetteer and production geocoding provider remain a separate data-integration task.


## 14. Partner application intake foundation

- Replaced the old local-device-only Partner Hub draft form with a multilingual EN/ES/VI server-side application form.
- Applications collect business name, ISO country code, city, full address, category, contact person, business email/phone, website, description, services and optional license/certification notes.
- The applicant must explicitly consent to contact about the application. The API rate-limits repeated submissions and stores applications with `status='pending'`.
- Applications are not public business listings. Admins can view the review queue and mark an application in review, approved or rejected, with a moderation note.
- No partner user account, dashboard, document upload or public listing is automatically created. Secure private document upload and partner accounts remain future Phase C work.
- The form explicitly warns applicants not to submit passports, bank details or sensitive identity documents because secure document upload is not enabled. Applications are linked to the signed-in account and remain pending until administrator review.


## 15. Global manual geocoding

- Added a same-origin `POST /api/marketplace/geocode` proxy using Photon / OpenStreetMap to resolve typed city, neighbourhood and address searches.
- The destination page uses the geocoded point for a nearby business search, while country selection constrains results when available.
- GPS remains a separate explicit user action. Both typed-address geocoding and GPS nearby search send location data in POST bodies; the application does not write those coordinates to D1.
- Geocoding and nearby requests use hashed-IP rate-limit keys. Photon and public OpenStreetMap infrastructure are best-effort public services, not a production SLA; commercial-scale rollout needs a contracted provider or a self-hosted service.


## 16. Account security improvements

- Added D1 migration 0017 for single-use email verification and password-reset tokens. Existing accounts created before this migration are marked verified to preserve their access.
- New registrations do not receive a session until email verification is completed. Verification tokens expire after 24 hours; password-reset tokens expire after 30 minutes. Only token hashes are stored.
- Password-reset requests use a generic public response to reduce account enumeration; successful resets invalidate all existing sessions.
- Added multilingual EN/ES/VI account controls for resend verification and password recovery. Single-use tokens are removed from the browser URL immediately after being read.
- Requires staging configuration of `FSG_AUTH_FROM_EMAIL`, Resend sender-domain verification and actual mailbox acceptance testing. MFA/passkeys and self-service device/session management remain outstanding.

## 17. Latest branch validation

- Static site/JavaScript validation and multilingual SEO audit passed.
- Worker security tests and marketplace public-visibility regression tests passed.
- All 17 D1 migrations passed isolated SQLite application, foreign-key and integrity checks.
- These checks are code/schema validation only. They do not prove live Cloudflare Pages/Worker/D1 configuration, email delivery, external provider availability or production readiness.
