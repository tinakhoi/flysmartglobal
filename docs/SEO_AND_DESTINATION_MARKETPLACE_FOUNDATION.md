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
