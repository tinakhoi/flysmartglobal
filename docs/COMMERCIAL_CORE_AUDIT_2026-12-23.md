# FLYSMARTGLOBAL — Commercial Core Audit
**Audit date:** 23 December 2026  
**Repository:** `tinakhoi/flysmartglobal`  
**Production URL:** https://flysmartglobal.pages.dev/  
**Production branch:** `main`  
**Audited production commit:** `2f420a0efb06b89b1ce8660d3142e5f99845fc77`  
**Separate development PR:** [PR #51](https://github.com/tinakhoi/flysmartglobal/pull/51), draft and not merged at audit time.

> This is a source-code and CI-evidence audit. It is not a live browser, provider-account, Cloudflare dashboard, affiliate-network or legal certification. A feature is not marked operational merely because its UI or route exists.

## Executive assessment

**Recommendation: retain the existing codebase; do not rebuild from scratch.** The repository already has a substantial static front end, a same-origin Pages Functions API bridge, a Cloudflare Worker/D1 backend, affiliate click collection, account/trip and safety modules, and automated CI. The commercial core should be stabilized around flight referrals, the six already-linked travel-service partners, reliable click measurement, and useful destination tools.

The most important gaps are operational verification and data integrity, not a need for a new architecture:
1. Affiliate click events do not yet carry campaign, country, or a partner-approved SubID; they do not prove bookings or commission.
2. Hotel and insurance categories have no active FSG-tracked booking link in the inspected production UI.
3. The production destination weather script on `main` uses Open-Meteo; its free API terms are non-commercial, so it should not be used as the production data source for a commercial affiliate site. The unmerged PR changes this to MET Norway, subject to its identification, attribution and fair-use terms.
4. Local time and emergency location tools make separate Nominatim calls; geocoding should be consolidated and throttled.
5. The flight tracker is a third-party PlaneTrack.ai iframe, not an FSG-operated flight-status API.
6. The global legal search has broad country selection but only curated source coverage for a small number of jurisdictions; search-engine fallback is discovery, not verification.
7. Price alerts and the enhanced support-center implementation are in PR #51, not production. Required secrets, sender verification, and migrations 0011/0013/0014 are not verified as applied to production.

## Production evidence and limits

- The current `main` SHA is `2f420a0efb06b89b1ce8660d3142e5f99845fc77`.
- GitHub Actions for that commit report success for the static-site validator and Cloudflare Pages production smoke workflow. The smoke workflow checked published homepage assets, mobile navigation, country-law search, My Trips behavior, localized Aviasales handoff, affiliate-tracking asset and PWA service worker.
- The API deployment workflow completed its validation job, but its **Apply D1 migrations**, **Deploy Worker**, and **Worker smoke test** steps were skipped. A green workflow therefore does not prove that the standalone Worker was deployed in that run.
- The Pages Functions bridge at `functions/api/[[path]].js` forwards same-origin API requests to `worker/src/index.js`; it requires the Pages D1 binding and private environment values.
- Historical production D1 migrations 0003–0009 were reported as applied. Migrations 0010–0014 are in the separate draft PR and are not confirmed in production.
- The audit environment could not directly fetch the live Pages or Workers.dev URLs. This report therefore does not claim live API, third-party redirect, booking or email delivery tests.

## Service-by-service status

| Service | What source code shows | Commercial status | Main gap |
|---|---|---|---|
| Flights / Aviasales | Native search form builds an Aviasales affiliate handoff with marker/tracking parameters; Travelpayouts widgets are in the homepage | Partner referral integration present | Verify the actual redirect chain and Travelpayouts dashboard attribution with a real test click; FSG does not sell tickets |
| Hotels | Production homepage explicitly says partner integration is being prepared; second stay card says Coming Soon | Not integrated | No active FSG hotel affiliate URL in the inspected homepage |
| Car rental / Localrent | Active Travelpayouts short link in partner center and journey module | Referral link present | Test redirect and partner dashboard; no native inventory/price comparison |
| Airport transfers / Kiwitaxi | Active Travelpayouts short link | Referral link present | Test redirect and partner dashboard; no native quote engine |
| Tours / Klook, KKday, Tiqets | Active Travelpayouts short links | Referral links present | Test each redirect and attribution; booking happens on provider site |
| eSIM / Airalo | Active Travelpayouts short link | Referral link present | Test redirect and partner dashboard |
| Travel insurance | VisitorsCoverage, SafetyWing and InsureMyTrip application pages are listed, not active tracked FSG links | Application / discovery only | Partner approval and approved tracking URL required |
| Uber / rideshare | Service discovery tile exists | Discovery only | No confirmed affiliate integration |
| Flight tracker | External PlaneTrack.ai iframe | Third-party embedded map | Not an FSG flight-data API; provider controls coverage, update frequency and uptime |
| Price alerts | API/UI code exists only in PR #51; requires Travelpayouts token, Resend and D1 migration 0011 | Not production-verified | API token, provider data shape, scheduled run, email sender and end-to-end test |
| Destination weather | Production `main` script uses Open-Meteo | Must be replaced for commercial use | Use a commercial-permitted source and show attribution/update time |
| Local time | Nominatim geocoding + TimeAPI.io timezone lookup | External API-dependent | Duplicate geocoding and provider availability/rate limits |
| Currency converter | Frankfurter v2 reference rates; source date is displayed | Useful reference tool | Must remain clearly labelled indicative, not an executable transfer quote |
| Trip planner | Browser-side planner; API calls for price calendar, AI chat and saved trips | Partially implemented | API availability and tokens not verified; price calendar is not a live quote |
| Emergency locator | Browser geolocation / Nominatim / Google Maps search handoff | Location discovery, not dispatch | Verify country-specific emergency numbers from official sources; map results are not verified emergency providers |
| Immigration / driving rules | Curated U.S. and Mexico content plus global search fallback | Limited official-source guide | Country/state coverage and manual verification are incomplete |
| Contact / Help Center | Existing general contact UI; enhanced ticket system is in PR #51 | Partially implemented | Production email delivery, spam protection, admin workflow and privacy retention need end-to-end verification |

## Affiliate measurement and revenue

### Present
- The production homepage loads `affiliate-click-tracking.js`.
- It recognizes known provider domains, creates a random click ID, and sends provider, service category, language and source path to `POST /api/affiliate/click`.
- The Worker validates allowed provider/category/language values, applies rate limiting, and stores privacy-minimal events in D1 `affiliate_clicks`.
- The current click table stores click ID, provider, category, language, source path and timestamp. It intentionally does not store IP address, email or booking details.

### Missing / not proven
- No campaign or UTM attribution, destination country, device class or partner-approved SubID is stored in the current production click schema.
- The current click event is not automatically attached to the partner booking. A network-specific postback or report import is required before a conversion can be attributed.
- The existence of a partner-postback endpoint does not mean Aviasales, Localrent, Kiwitaxi, Airalo, Klook, KKday or Tiqets are configured to send events.
- No click should be reported as a booking. No booking should be reported as approved commission until the partner confirms it. Paid commission requires a separate payment/reconciliation record.

**Recommended reporting states:** Click → Partner-reported conversion → Approved commission → Paid commission. Display unverified/missing data as “not connected”, never as zero bookings or estimated revenue.

## Technical architecture

- Front end: static HTML/CSS/JavaScript with EN/ES/VI translation scripts and multiple standalone modules.
- Hosting: Cloudflare Pages; same-origin `/api/*` bridge via Pages Functions.
- Backend: Cloudflare Worker module with D1 binding.
- Database: D1, with historical migrations 0001–0009 on production according to prior deployment records; current main contains the corresponding source.
- Automation: GitHub Actions static validation, Pages smoke checks and a manual-gated Worker/migration workflow.
- Repository is public and the default branch is `main`.

**Keep:** existing front end, Aviasales integration, privacy-minimal click endpoint, D1 schema, account/session foundation, trip tools, official-source registry and CI checks.

**Improve:** partner link registry and tests, campaign-safe click IDs, conversion reconciliation, destination API consolidation, legal-source coverage metadata, contact ticket operations, browser/mobile regression tests and secrets/configuration inventory.

**Do not activate in this phase:** Partner Hub, business self-registration, direct booking/payment processing, wallet/crypto movement or custody.

## Priority plan

### Phase 1 — Commercial core stabilization (highest priority)
- Verify all existing affiliate redirects and IDs without changing partner-issued identifiers.
- Standardize service states: Active tracked referral / External discovery only / Coming soon.
- Keep Hotels and Insurance visibly unavailable for tracked bookings until approved URLs exist.
- Make one click-tracking path authoritative; record campaign fields only where consent and privacy policy permit.
- Add partner-specific link health checks and documented manual dashboard reconciliation.
- Replace commercial weather source and consolidate city geocoding.
- Correct third-party flight-map wording and add source/coverage caveats.

### Phase 2 — Conversion and destination tools
- Add partner-approved SubID mapping only after confirming each network's exact parameter contract.
- Build admin reports for clicks, partner-reported conversions, approved and paid commissions, by partner/service/language/campaign/country where available.
- Add API status, source attribution, data timestamps and clear stale/error states to weather, local time and currency.
- Verify Trip Planner API paths and distinguish cached indicative fares from live availability.
- Run real mobile/desktop browser tests and privacy/security checks.

### Phase 3 — Trust, support and global legal coverage
- Complete Help Center/FAQ and Contact ticket workflow after testing sender verification, deliverability and retention.
- Expand official immigration/driving/safety sources country-by-country and U.S. state-by-state; require human review before publishing legal changes.
- Keep source scope, last-checked date, last-verified date and jurisdiction visible.
- Review EN/ES/VI content, SEO metadata, canonical/hreflang and accessibility across every public route.

## Time and cost planning

These are engineering effort ranges, not a vendor quotation or a promise of completion without access to accounts and test data.

| Work package | Estimated effort | External service cost target |
|---|---:|---:|
| Phase 1 commercial core stabilization | 3–6 developer days | $0 new paid services; within free quotas |
| Phase 2 conversion reporting and destination tools | 5–9 developer days | $0 if existing free-tier quotas and partner APIs remain available |
| Phase 3 trust, support and legal coverage | 6–12 developer days for initial priority countries; global coverage is ongoing | $0 API target; legal counsel is not free and is excluded |
| Cross-device QA, security and handover | 2–4 developer days | $0 new paid test tooling target |

**Total initial engineering estimate:** 16–31 developer days, excluding partner approval waiting periods, legal counsel, translation review by qualified professionals, and any paid provider tier. Free tiers have quotas and no guaranteed SLA; usage beyond limits may require stopping or separate owner approval. Domain registration, professional legal review, email/domain verification and paid APIs are not assumed to be free.

## Required operator-owned access for final production verification

The owner should retain full ownership of GitHub, Cloudflare account, domain/DNS, Travelpayouts and each affiliate network, email provider and analytics accounts. Developer access should be least-privilege and revocable. Secrets must be configured directly in Cloudflare/GitHub secret settings and must never be pasted into chat or committed to the repository.

## Acceptance criteria before calling the platform production-ready

1. All active partner links pass redirect tests and show the correct FSG publisher/marker in each partner dashboard.
2. A test click is stored once, with correct provider/category/language/source/campaign; no personal or sensitive data is stored.
3. At least one verified partner conversion is reconciled end-to-end before conversion reporting is enabled.
4. No unapproved service is labelled as an active tracked booking service.
5. All destination tools show source, freshness, units and failure states.
6. Flight tracker is clearly labelled as a third-party embed.
7. Every legal source is scoped by country/jurisdiction and human verification status; unverified search results are not presented as law.
8. Contact submission, ticket retrieval, admin reply and email delivery are tested with a real verified sender.
9. Desktop and mobile browser tests pass for EN/ES/VI.
10. No paid plan, payment method, auto-overage or paid API is enabled without explicit owner approval.


## Development branch improvements (not yet production)
The focused commercial-core branch adds a coarse country and UTM campaign dimension to the click event schema, updates the homepage service status labels, removes duplicate hotel/tour placeholder cards, adds the KKday tracked referral link to the Tours section, and changes the weather module to MET Norway + throttled Photon geocoding. These changes remain pending CI, staging and production verification. Migration 0010 is not applied to production.

- The branch also extends the admin report by partner/service, country and campaign and fixes the month-matrix parser to consume Travelpayouts' documented `data[]` payload. These are development changes only until migration 0010 and the Worker/Pages code are deployed together.
- Weather is now proxied through the same-origin Worker so the server can send the required MET Norway identifying User-Agent. Production weather remains unverified until `METNO_USER_AGENT` is configured and the API route is tested in staging.
