# FLYSMARTGLOBAL — Master Module Register
**Last reviewed:** 2026-12-24  
**Candidate:** PR #67, Draft, SHA `e037977bb1430c59fa6620dc3503bf8558c62dd9`  
**Owner:** Product owner / FLYSMARTGLOBAL. Developer role is implementation support; no unconfirmed employee assignment is implied.

## Status vocabulary
Not Started · Planning · In Development · API Integration · Testing · Requires Fix · Ready for Review · Approved · Live · Maintenance.

A separate blocker field records external dependencies. A feature is not Live until production and acceptance evidence are verified.

## Active work register

| ID | Module / deliverable | Priority | Status | Blocker / remaining acceptance |
|---|---|---:|---|---|
| GOV-001 | Master product vision and 12-ecosystem roadmap | P0 | Ready for Review | Owner review of roadmap; no deployment required |
| GOV-002 | Central technical architecture | P0 | Ready for Review | Keep synchronized with implementation |
| GOV-003 | Master module register and ten-step workflow | P0 | Ready for Review | Update after each verified module |
| ENV-001 | Isolated staging Pages/Worker/D1 | P0 | Planning | Provision and configure staging; no migration/deploy run yet |
| AFF-001 | Affiliate link registry and admin manager | P0 | Testing | CI passed on candidate SHA; staging migration/API and real browser tests remain |
| AFF-002 | Provider-confirmed conversion and commission reconciliation | P0 | Planning | Requires approved partner postback/API/report access |
| DATA-001 | Global source/provenance/verification management | P0 | In Development | Existing marketplace source/moderation foundations; consolidate provider/source freshness and admin workflows |
| SEARCH-001 | Global Search across travel/service categories | P0 | Testing | Existing search foundations; cross-category coverage, result contracts, error states and device QA remain |
| DEST-001 | Global Destination Hubs | P0 | In Development | Existing destination/dashboard foundations; complete sourced coverage and page acceptance |
| TRIP-001 | My Trip multi-destination management | P1 | In Development | Existing trip foundations; validate persistence, ownership, sharing, reminders and mobile flows |
| SAFE-001 | Emergency and travel assistance | P1 | In Development | Verify official source, jurisdiction, freshness and real destination coverage |
| PART-001 | Partner/business portal and marketplace | P1 | In Development | Existing applications/moderation; document security and partner roles remain |
| API-001 | Central API/provider registry and health monitoring | P0 | Planning | Define provider inventory, credentials references, limits, cost, expiry and health alerts |
| CONS-001 | Consent management and privacy preference center | P0 | Testing | First EN/ES/VI preference manager added; consent tests pass CI; still needs region-aware rules, server-side consent audit, withdrawal evidence and browser/device acceptance |
| MKT-001 | GA4/Search Console/ads conversion and UTM infrastructure | P1 | Not Started | Needs consent layer, property ownership, tag IDs and test evidence |
| SEO-001 | Multilingual destination/service SEO | P1 | In Development | Existing SEO foundations; verify indexation, content quality, Search Console |
| LAND-001 | 12 marketing landing pages | P1 | Planning | Build only with accurate service scope, CTA, disclosures and measurement |
| MKT-002 | Marketing/admin performance dashboard | P1 | Not Started | Requires analytics events and partner-confirmed conversions/cost data |
| AI-001 | Smart Trip Planner and AI travel assistant | P2 | In Development | Existing UI/foundations; live data and server-side integration acceptance remains |
| MOBILE-001 | Responsive web and future native mobile apps | P1 | Testing | No physical Android/browser acceptance evidence in current checkpoint |
| CRYPTO-001 | Crypto information/referral ecosystem | P1 | In Development | Information-only; custody, transfer, exchange, payment execution and token issuance remain disabled |

## Task record template
For every new task, add:
- Task ID / title / purpose / scope / acceptance criteria.
- Priority and accountable role.
- Start date / target date (TBD if unknown).
- Required status and external blocker.
- Frontend / backend / database / API / source work.
- Remaining work, risks and proposed fix.
- Test command, run URL/ID, result and exact commit SHA.
- Browser/device evidence, or explicit Not Tested.
- Review/approval and release record.
- Last updated and maintenance owner.

## Mandatory gates
- Do not move a task to Ready for Review without acceptance evidence.
- Do not move to Approved without owner review where required.
- Do not move to Live without verified production deployment and real user-journey acceptance.
- If any required test fails, set Requires Fix and stay on that module.
- Do not claim mobile/device testing when only CI or source inspection has occurred.
