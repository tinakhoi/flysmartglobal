# FLYSMARTGLOBAL — Central Technical Architecture
**Version:** 1.0 | **Date:** 2026-12-24 | **Status:** Architecture baseline / candidate

## 1. System context

```mermaid
flowchart TB
  Traveler[Traveler: Web / Future Mobile] --> UX[Experience Layer]
  Partner[Partner / Business User] --> UX
  Admin[Administrator] --> UX
  UX --> API[Versioned FSG API / Pages Functions]
  API --> Auth[Identity, Roles, Consent, Audit]
  API --> Domains[Travel Domain Modules]
  Domains --> Search[Global Search Orchestrator]
  Domains --> Trips[My Trip Service]
  Domains --> Marketplace[Destination & Business Marketplace]
  Domains --> Affiliate[Affiliate & Revenue Service]
  API --> Data[(Cloudflare D1 / approved storage)]
  Domains --> Adapters[Provider Adapter Layer]
  Adapters --> External[Approved APIs / Widgets / Affiliate Deep Links]
  API --> Official[Official Sources & Licensed Datasets]
  API --> Events[Privacy-aware Analytics Events]
  Events --> Reports[Admin / Partner Reporting]
  Ops[CI, Monitoring, Backups, Release Gates] --> API
```

## 2. Module boundaries and ownership

| Module | Owns | Depends on |
|---|---|---|
| Identity & access | accounts, sessions, roles, recovery, authorization | D1, email provider, security controls |
| Consent & privacy | consent purposes, version, region, timestamp, withdrawal | identity/session, analytics tags |
| Global Search | query normalization, filters, source aggregation, result routing | destination registry, provider adapters |
| Destination Hub | destination pages, local content, related services | global data registry, search, localization |
| My Trip | trips, destinations, itinerary items, reminders, sharing permissions | identity, destinations, notifications |
| Marketplace | businesses, services, offers, claims, moderation | data provenance, partner portal, maps |
| Provider adapters | partner-specific requests, deep links, health and errors | approved credentials, provider terms |
| Affiliate & revenue | link registry, clicks, conversions, commissions, reconciliation | provider adapters, consent, reports |
| Emergency & safety | official resources, jurisdiction, freshness and disclaimers | official source registry, destination data |
| Marketing & analytics | UTM, consent-gated events, attribution, reports | consent, affiliate events, confirmed conversions |
| Partner & support | applications, organizations, support cases, admin review | identity, audit, marketplace |
| Admin & operations | module register, API registry, moderation, health, audit | role access, all operational modules |

## 3. Cross-cutting data contracts

### Source and verification
Every sourced record should carry source/provider, source URL or identifier, licence/terms, source type, verification status, last checked, next refresh and moderation/audit metadata. Allowed data states: Verified, Partner Data, Pending Verification, Community Submitted, Outdated.

### Provider adapter
Every adapter exposes: provider ID, service category, supported countries/currencies/languages, capability flags, integration status, auth reference, rate limits, terms, timeout/retry policy, normalized error, health check and last successful connection. Secrets are never returned to clients.

### Analytics event
Every event should include event ID, event type, UTC timestamp, anonymous/session correlation where lawful, page/service/provider, campaign UTM fields, locale, coarse country/device where lawful, consent purpose and source. Exclude passport, payment, health, immigration, seed phrase, precise GPS and other sensitive values.

### API response
Use stable IDs, explicit status, source/freshness, typed result categories and predictable error codes. Partial data must be identified. Do not silently treat unavailable values as zero.

## 4. Data-flow rules
1. Client submits a minimal, validated request.
2. API authenticates and authorizes private operations.
3. Consent and legal purpose are checked before non-essential analytics or ad-platform transmission.
4. Domain service queries first-party records and approved adapters.
5. Adapter validates provider response and normalizes it without inventing missing values.
6. Results include source and freshness metadata.
7. User action to external provider passes through an approved tracking redirect where appropriate.
8. Conversion/commission is imported from partner evidence and reconciled separately from clicks.
9. Admin changes are permission-checked and audited.
10. Scheduled refreshes mark stale data Outdated and preserve history.

## 5. Security and privacy controls
- Role-based access and owner-level data isolation.
- CSRF/CORS/origin checks, request limits, schema validation, rate limiting and abuse controls.
- Server-side secrets only; no secrets in browser bundles, source control or logs.
- Consent by purpose; withdrawal honored; non-essential tags suppressed when denied.
- Minimize retention and data collection; define deletion and backup retention.
- Encrypt sensitive data at rest/in transit; do not collect identity documents until private storage, malware scanning, scoped access and retention controls exist.
- Audit privileged operations without recording sensitive payloads.
- External provider failures must degrade gracefully.

## 6. Environments and release flow
Local/CI → isolated staging Pages + staging D1 + staging Worker → owner review → production approval → production release → monitoring/rollback.
Production D1 must never be used for staging tests. Do not apply migrations or dispatch deployment workflows without explicit owner approval. A successful CI run is not proof of staging or physical-device acceptance.

## 7. Observability
Monitor API latency/error rates, provider health, rate limits, scheduled job freshness, email delivery, affiliate callback failures, click-to-conversion reconciliation, data staleness and client errors. Alerts must avoid sensitive values and identify the owning module, environment and runbook.

## 8. Architecture decisions requiring future review
- Keep D1 as current canonical database until a separately approved migration is fully planned, tested and rolled back safely.
- Future mobile app should use the same versioned APIs, not a separate business logic stack.
- Select analytics/consent vendors only after regional privacy requirements and budget are reviewed.
- Use only licensed mapping/geocoding/POI services and respect caching/display restrictions.
