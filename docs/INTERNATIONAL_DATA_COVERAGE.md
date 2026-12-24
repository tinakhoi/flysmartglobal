# International data coverage and publication rules

Updated: 2026-12-24

This is a coverage inventory, not a claim that FLYSMARTGLOBAL has a complete global directory or a legal database for every country.

## Current structured coverage

| Dataset | Current source/code coverage | What it does NOT mean |
|---|---|---|
| Country/territory selector | 249 unique ISO 3166-1 alpha-2 country/territory codes in migration 0013; source points to ISO | Not 249 destination pages, business directories, legal guides or verified local service datasets |
| Starter destination hierarchy | 6 country seeds: JP, MX, US, FR, ES, TH; 9 city seeds; 1 neighborhood seed (Shibuya) | Starter records are inserted as drafts; they are not automatically public |
| Service taxonomy | 49 category/subcategory records across accommodation, tours, transportation, travel services, food and shopping | Category labels do not prove services or providers are available in a city |
| Legal/immigration/DMV monitoring seeds | Mexico, United States, Canada, United Kingdom, Spain and Vietnam, with jurisdiction-specific differences | Not complete country/state/province coverage; individual local rules require official sources |
| Public business directory | Query and moderation schema/API exists | No complete licensed global POI/business feed is configured by this code change; only source-backed and approved records may appear |
| Offers | Schema, expiry filters and moderation exist | No offer should be invented; no provider feed or live price should be implied without a source and permission |

## Destination and business publication

- New destinations begin as `draft`; publish only after language-specific editorial content, location hierarchy, canonical URL and source review are complete.
- A country code in the ISO registry is only a selector value. It must not automatically create an indexable SEO destination page.
- Each public destination should have genuinely useful and localized EN/ES/VI content, unique title/description, internal links and a human-reviewed introduction. If a language version is not ready, do not publish a thin duplicate translation.
- Business profiles require a source URL, source name, source-check timestamp, valid address/location and an allowed verification state. Partner submissions remain pending until reviewed.
- Clearly distinguish verified partner businesses from third-party data-provider listings. Do not call a data-provider record “verified by FLYSMARTGLOBAL”.
- Contact details, opening hours, prices, ratings, images and languages are optional. Omit fields that lack reliable source evidence rather than filling them with guessed data.
- Record the data provider, licence/terms, attribution requirements, refresh cadence, geographic coverage and permitted display/use for every imported feed.
- Do not scrape websites or maps against their terms. Respect provider API quotas, caching rules, attribution and privacy requirements.

## International data expansion order

1. Build a verified destination pack for the initial six countries; do not bulk-publish all 249 ISO selector entries.
2. Expand country and city content only from trusted geographic sources with compatible reuse terms.
3. Add local POI/business data only after provider due diligence, commercial-use permission, attribution and refresh strategy.
4. Expand immigration and DMV coverage jurisdiction by jurisdiction using official government pages; record checked/effective dates and human review.
5. Add offers only when the partner contract or source feed authorizes public display and the validity period is known.
6. Measure freshness and missing fields. Automatically expire stale provider data where licence terms or operational risk require it.

## Current release limitation

The repository contains a scalable schema, API and editorial/moderation foundation, but this does not equal a production-ready global data supply chain. Provider contracts/API keys, licensed data imports, editorial staffing and Cloudflare staging resources are external prerequisites. The UI must keep honest empty states until real records are approved.
