# FLYSMARTGLOBAL — Technical ownership, affiliate and API audit

**Review date:** 23 December 2026  
**Production:** https://flysmartglobal.pages.dev/  
**Repository:** https://github.com/tinakhoi/flysmartglobal  
**Production branch:** `main`  
**Production baseline reviewed:** `2f420a0efb06b89b1ce8660d3142e5f99845fc77`  
**Development work:** PR #52, branch `feature/commercial-core-stabilization` (open, draft, not merged at time of review).

> Evidence boundary: this is a source-code, repository-history and CI review. The review environment could not retrieve the live Pages/Workers endpoints, Cloudflare account settings, D1 production rows, or affiliate-network dashboards. Therefore no live affiliate redirect, D1 click insertion, conversion, booking, commission or payment is claimed as tested. A CI smoke check that downloads a file or checks markup is not an end-to-end booking or attribution test.

## 1. Executive finding

**Keep and improve the existing codebase. A full rebuild is not justified by the evidence.** The repository already contains a sizeable static HTML/CSS/JavaScript application, a Cloudflare Pages Functions API bridge, a Cloudflare Worker/D1 backend, multiple travel tools, a localized EN/ES/VI frontend, affiliate referral URLs and GitHub Actions checks.

However, the site should not yet be described as a fully verified commercial platform. The largest gaps are operational proof, attribution quality, source/legal coverage, and incomplete provider integrations—not a lack of code.

Production has not been changed by this audit. PR #52 is a draft development branch and is not merged. Do not apply its migration or deploy it until its checks pass and the owner separately approves production rollout.

## 2. Source code, architecture and handover

### Repository findings

- Repository is public under the owner-controlled GitHub namespace `tinakhoi/flysmartglobal`; commit history and branches are available in GitHub.
- Frontend is predominantly static HTML, CSS and vanilla JavaScript, with feature modules loaded from the homepage and standalone route folders for selected sections.
- Backend source includes `functions/api/[[path]].js` (same-origin Pages Functions bridge), `worker/src/index.js` (Worker API), D1 SQL migrations, and Worker configuration/documentation.
- `worker/package.json` declares Wrangler as a development dependency. There is no root application package manifest/build pipeline, consistent with a static site.
- Existing CI validates JavaScript syntax, HTML references, sitemap and selected D1 migration behavior. Production smoke workflow checks selected published assets and page markup.
- The repository tree reviewed did not contain a root `LICENSE` file or a comprehensive third-party notices/SBOM file.

### Ownership and intellectual-property conclusion

**Repository access is demonstrable; exclusive legal ownership of every asset is not established by a GitHub listing.**

1. The owner can access and administer the public repository and its Git history through the GitHub account that owns it. A different developer can clone and continue development.
2. A public repository is not automatically an open-source licence. With no root licence file found, default copyright restrictions may apply to reuse by third parties. Do not add an MIT/Apache licence without the owner's explicit decision.
3. The source includes third-party service URLs, affiliate programme links, provider widgets, external map/geocoding services, hosted images and embedded media. Provider trademarks, APIs, images and fonts remain subject to their own terms/licences.
4. The homepage contains Unsplash-hosted images, a Storyblok-hosted insurance image, a Wikimedia image with an adjacent Creative Commons attribution reference, Aviasales/Travelpayouts widgets and a PlaneTrack.ai embed. A full image-by-image licence and attribution inventory has not yet been completed.
5. I cannot certify contributor assignment, employment/contractor IP transfer, domain ownership, Cloudflare account ownership, or the ownership of affiliate accounts from source code alone.

**Handover status:** repository source/history is transferable by cloning or granting GitHub access. Cloudflare, domain/DNS, D1, API keys, email sender, Travelpayouts and partner accounts must be transferred/owned by the project owner in their respective dashboards. Secrets must be handed over through a password manager or provider secret vault—not email or chat.

### Architecture to retain

| Layer | Current implementation | Assessment |
|---|---|---|
| Frontend | Static HTML/CSS/JS; EN/ES/VI; modular scripts | Keep; gradually consolidate duplicate utilities and translation handling |
| Hosting | Cloudflare Pages | Keep; account plan and billing cannot be inspected from repository |
| API bridge | Pages Functions same-origin `/api/*` | Keep; confirm production D1 binding and secrets |
| Backend | Cloudflare Worker | Keep; separate Worker deploy status must be checked |
| Database | Cloudflare D1 migrations | Keep; production migration state must be read from D1 dashboard/CLI |
| Automation | GitHub Actions | Keep; improve real browser/API tests and deployment gates |
| Build system | No root framework/build requirement | Appropriate for current static product; add bundling only if complexity warrants it |

## 3. Affiliate tracking — evidence and limits

### What production source currently does

- Homepage loads `affiliate-click-tracking.js`.
- The tracker listens for clicks on ordinary same-page DOM links, identifies a known partner hostname, creates a random internal click UUID and sends `POST /api/affiliate/click`.
- Production Worker validates an allowlist of partner/category/language values, rate-limits the request and inserts the event into D1 table `affiliate_clicks`.
- Production click fields include click ID, provider, category, language, source path and timestamp. Production migration 0006 does not include campaign or country fields.
- The current production tracker does not persist UTM campaign/source/medium or a country dimension.
- The Aviasales homepage/widget links include Travelpayouts values such as `trs=620597`, `shmarker=825546`, `marker=825546`, and widget campaign/promo values. The native flight-search handoff also constructs a partner URL with those values.
- Current production short links include Klook, KKday, Tiqets, Kiwitaxi, Localrent and Airalo. Their presence in source does not prove the destination redirect is healthy or that a commission is earned.

### Important tracking blind spots

- The internal FSG click UUID is not a confirmed network-approved SubID and is not appended to the outbound URLs. Cross-network conversion attribution is therefore not established.
- A DOM click listener cannot inspect clicks occurring inside a cross-origin iframe. Aviasales widget interactions inside its embedded frame may be counted by Aviasales/Travelpayouts but not by FSG's own click endpoint.
- No partner-specific postback/report connection is proven active for Aviasales, Klook, KKday, Tiqets, Kiwitaxi, Localrent or Airalo.
- A successful call to the FSG click endpoint only means a click event was accepted; it does not prove the partner received a valid referral or that a booking happened.
- The production API's D1 insertion and exact row count were not inspected because production D1 access was unavailable during this review.

### Status by partner

| Partner / service | Code evidence | Current assessment | Required proof |
|---|---|---|---|
| Aviasales / Travelpayouts | Native search handoff and widget contain marker/tracking values | Partially Working — referral code present | Real redirect chain; Travelpayouts dashboard shows publisher/marker; confirm SubID contract |
| Klook | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| KKday | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| Tiqets | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| Kiwitaxi | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| Localrent | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| Airalo | Travelpayouts short link in homepage | Partially Working — link present | Real redirect and partner click report |
| Hotels | Production homepage says hotel integration is being prepared; no verified FSG tracked booking link | Not Connected | Approved hotel programme and tested affiliate URL |
| Insurance | Provider application/discovery links only | Not Connected | Approval and provider-issued tracking URL |

### Required revenue-state model

- **Affiliate click:** FSG or partner click event recorded.
- **Conversion:** partner network reports an action/booking with a valid event ID.
- **Confirmed booking:** partner confirms booking/action according to its programme rules.
- **Approved commission:** partner marks commission approved/locked.
- **Paid commission:** settlement statement/payment confirms funds paid.

These must remain separate in reports. Clicks must never be added to booking counts or revenue.

### Development branch improvements (not production)

PR #52 adds migration `0010_affiliate_click_attribution.sql` for coarse country code and sanitized UTM campaign/source/medium fields, expands the admin overview by partner/country/campaign, and hardens reporting HTML output. It also clarifies active referral versus booking language. These changes are not in production and require the migration and Worker/Pages code to be deployed together. The branch still does not create a network-approved SubID mapping or partner conversion feed.

## 4. API and travel-tool inventory

Status labels below distinguish source evidence from runtime verification. **No external live API response was independently verified in this review.**

| Feature | Provider / implementation in production source | Status | Freshness and limits | Next action |
|---|---|---|---|---|
| Flight Search | Aviasales/Travelpayouts widget and native referral handoff | Partially Working | Provider search/availability; booking handled by provider | Test real redirects and partner dashboard attribution |
| Flight Tracker | External PlaneTrack.ai embedded map | Partially Working / third-party embed | Coverage, refresh rate and availability controlled by provider | Label as external tracker; verify provider terms, mobile iframe and data coverage |
| Flight Price Calendar | Travelpayouts Aviasales cached fare endpoint in Worker source; token required | Partially Working / not runtime-verified | Cached fare data, not live inventory or guaranteed quote | Verify token, documented response shape, cache age and no-data state |
| Price Alerts | Not present in current production main as a fully deployed alert workflow; earlier draft implementation is not production evidence | Not Connected | Requires deployed D1 migration, scheduler, data token and verified email sender | Keep hidden/Coming Soon until end-to-end test |
| Destination Dashboard | Browser JS module | Partially Working | Depends on external APIs and browser geolocation permission | Add source/error/freshness display and consolidate geocoding |
| Weather | Production dashboard calls Open-Meteo directly | Needs Fix for commercial operation | Free API terms are non-commercial; unsuitable as the commercial FSG default | Use commercial-permitted provider with attribution, fair-use and identifying User-Agent |
| Local Time | OpenStreetMap Nominatim geocoding + TimeAPI.io timezone lookup; browser Intl formats the time | Partially Working | Third-party geocoding/time service; not guaranteed real-time SLA | Test provider quotas/CORS; cache and consolidate geocoding |
| Currency Converter | Frankfurter v2 reference-rate API | Partially Working (code-level) | Published reference rates; date shown; not a payment quote | Runtime check and retain indicative-rate disclaimer |
| Travel Budget | Browser-side calculation and localStorage | Verified in source only | Local device/browser storage; no cloud sync | Explain local-only storage and export/backup |
| Trip Planner | Browser-side itinerary/planning UI; price calendar, AI chat and saved-trip API calls | Partially Working | Some functions depend on API secrets/backend; cached fares are not live quotes | Test each route and disable features whose backend is unconfigured |
| Emergency Locator | Browser geolocation, Nominatim/Overpass, map links and a limited curated emergency-number list | Partially Working | OpenStreetMap community data; not an emergency dispatch service; limited country coverage | Add country-specific official verification dates; never imply every map result is verified |
| Immigration / Driving | Curated official links for selected U.S./Mexico topics plus Google search fallback | Partially Working / limited coverage | Search fallback is discovery, not legal verification | Expand jurisdiction-by-jurisdiction from official sources with last-checked dates |
| AI Assistant | Pages Function calls Gemini API using `GEMINI_API_KEY` | Not Verified / conditional | Depends on valid key, model availability and Google AI billing/free-tier limits | Test only after owner configures a permitted no-cost quota; do not assume free or activate paid billing |
| Contact / support | Existing UI and server routes exist in source; delivery depends on production config | Partially Working / delivery unverified | Email sender, secrets, D1 migrations and admin workflow need production proof | Test submission, ticket storage, admin response, bounce and delivery status |

### External API/provider inventory and likely cost

| Provider | Purpose | Cost position | Caveat |
|---|---|---|---|
| Cloudflare Pages / Workers / D1 | Hosting, API, database | Free tier may be $0 within quotas | Account plan and actual usage/billing not visible from repo; limits and overages must be checked by owner |
| Aviasales / Travelpayouts | Flight referral and cached fare API | Affiliate programme/API access subject to account eligibility; no separate paid service is assumed here | Token and programme approval not verified; cached API is not live flight availability |
| Frankfurter | Currency reference rates | Public API with no API key and free use | Reference rates only; provider uptime/terms can change |
| Open-Meteo | Current production weather source | Free API terms are non-commercial | Replace for commercial use |
| MET Norway | Development branch weather alternative | No API subscription fee; commercial use permitted subject to terms | Requires identifying User-Agent, attribution and fair use; no SLA |
| Photon / Komoot demo | Development branch geocoding alternative | Public demo is open-source/free to use occasionally | No uptime guarantee; throttle/cache; do not use high-volume autocomplete |
| Nominatim / Overpass | Current geocoding and emergency place discovery | Public community services, no guaranteed SLA | Strict usage policy and rate limits; avoid frequent repeated queries |
| TimeAPI.io | Timezone lookup | Pricing/account terms not established in this audit | Verify current free tier and terms before commercial reliance |
| Google Gemini | AI assistant | Not guaranteed free; usage can be billable depending on model/account | Keep disabled unless owner confirms free quota and billing controls |
| PlaneTrack.ai | Embedded flight tracker | Pricing and commercial embed rights not established | Confirm provider terms, uptime and data coverage |
| Unsplash / Storyblok / Wikimedia | Images | Depends on each image's licence/terms | Maintain attribution and licence inventory |
| Affiliate partners | Referrals | Usually no upfront integration charge assumed; commissions depend on programme | Programme terms, eligibility and attribution windows vary |

## 5. CI and test evidence

### Evidence available

- Production repository has GitHub Actions for static validation and a Pages smoke test.
- The Pages smoke workflow downloads selected live assets and checks expected HTML/JS markers on the public website. It includes an affiliate-tracking asset check, but this is **not** a test click through each partner, a D1 insert assertion, or a conversion test.
- The API deployment workflow has distinct steps for migrations, Worker deploy and Worker smoke tests. A successful validation-only run does not prove those deployment steps executed.
- PR #52 has automated validation for syntax, references, sitemap and local SQLite migration behavior. This does not validate Cloudflare production bindings, external provider responses, or live partner attribution.
- Live Pages/Workers fetch attempts from this audit environment were unavailable; no real redirect or click event evidence can be attached.

### Actual affiliate click test status

**Not performed / not verified in this audit.** No booking or payment was made. To provide the requested evidence, an authorized staging test must:
1. Click one normal partner link per provider from a staging build.
2. Capture the outgoing redirect chain and confirm the final destination.
3. Query the staging D1 `affiliate_clicks` row for the generated click ID and expected provider/category/language/source path.
4. Confirm the partner dashboard records the click under the correct publisher account.
5. Repeat once with an iframe Aviasales widget to determine whether FSG's first-party tracker can observe it.
6. Do not create a booking; stop at the partner landing/search page.

This requires access to the owner-controlled staging Pages environment, D1 and affiliate dashboards. No secret needs to be sent by email or chat.

## 6. Security and operational issues to resolve

1. Verify all Cloudflare Pages D1 bindings, Worker bindings, environment variables, secrets, cron triggers and deployment history in the owner's dashboard.
2. Verify production D1 migration history, especially whether migration 0010 has been applied. It must not be assumed applied.
3. Verify rate limits and retention/cleanup for click telemetry, login attempts and geocoding. The click endpoint uses a hashed IP-derived rate-limit key in the shared attempts table; ensure cleanup and table growth are monitored.
4. Add an explicit affiliate-click retention period and disclose coarse country/UTM processing before enabling migration 0010 in production.
5. Confirm the Pages bridge and Worker use the same database and session secret; do not deploy separate session environments accidentally.
6. Confirm no secret is present in frontend source or Git history. Repository review alone cannot certify Cloudflare secret settings.
7. Verify account email verification, password reset, MFA and abuse controls before broad public account rollout.
8. Confirm support email delivery and admin access with a real test ticket; API acceptance is not mailbox delivery.
9. Review external API CORS, usage policies, attribution and commercial terms. Nominatim and Overpass are not scalable high-volume backends.
10. Add a full third-party dependency/image licence inventory and a root project licence decision.

## 7. Value assessment and recommended work

### Keep

- Current static frontend and localized page structure.
- Aviasales affiliate search handoff and current approved referral links, after redirects are verified.
- Worker/D1 foundation and migration-based schema.
- Existing Frankfurter reference currency tool.
- Browser-side budget tool.
- Official-source immigration/safety content where sources are explicitly identified.
- CI and smoke-test framework.

### Fix or improve before commercial scale

- Real partner redirect + click evidence and partner dashboard reconciliation.
- SubID mapping only after each network confirms its exact parameter.
- A single partner registry and truthful service-state labels.
- Flight tracker third-party disclosure.
- Replace production Open-Meteo usage for commercial use.
- Consolidate Nominatim/Overpass use and apply caching/throttling.
- Add data-source, update timestamp and stale/error states.
- Verify price calendar token/response and remove unsupported Price Alerts UI.
- Complete legal-source country coverage and manual verification workflow.
- Complete source/IP/image licensing and operational handover documentation.

### Engineering estimate (not a vendor quote)

| Phase | Scope | Estimate | New recurring software cost target |
|---|---|---:|---:|
| A — Production proof and stability | Partner redirects, D1 click proof, fix source/status wording, API health/error states, mobile/desktop QA, security config review | 3–6 developer days | $0 if existing free quotas suffice |
| B — Commercial reporting | Partner registry, campaign/subID contracts, conversion imports, reconciliation and reports | 5–9 developer days plus partner waiting time | $0 target if partners provide free reporting/API; not guaranteed |
| C — Global travel ecosystem readiness | Official country/state sources, legal review workflow, support operations, translations, SEO/accessibility and full handover | 6–12 developer days for priority jurisdictions; ongoing for global coverage | $0 API target; qualified legal review and professional translation are excluded and may cost money |
| Final QA / handover | Staging tests, security review, deployment/restore runbook, access inventory | 2–4 developer days | $0 new paid test tooling target |

**Initial total estimate:** 16–31 developer days, excluding partner approval delays, legal counsel, paid provider tiers, content/legal translation and any custom domain fee. Monthly spend cannot be confirmed from source code; the target is $0 new services on Cloudflare Free and public APIs within their permitted quotas, but the owner must check actual Cloudflare plan/usage, domain renewal and any provider billing.

## 8. Handover checklist

- [ ] Owner retains GitHub repository ownership, main branch and full commit history.
- [ ] Owner retains Cloudflare account, Pages project, Worker, D1 database and DNS/domain.
- [ ] Owner controls Travelpayouts and each partner programme account.
- [ ] Owner controls AI/email/analytics accounts and billing settings.
- [ ] Secrets inventory is delivered by name and purpose only; values are transferred through a secure vault.
- [ ] D1 schema and applied migration list are exported and backed up.
- [ ] Deployment, rollback, backup and restore instructions are tested.
- [ ] Third-party API, licence and attribution inventory is completed.
- [ ] A new developer can clone the repository, configure a staging environment and run validation without the original developer's personal account.

**Final assessment:** FLYSMARTGLOBAL is a transferable codebase with meaningful technology already built, but the current evidence does not support valuing it as a proven revenue-generating platform. Its commercial value today is primarily the source code, partner referral setup, product structure and backend foundation—not verified users, bookings or commission. The next investment should be a measured verification/stabilization phase, not a full rewrite or a large feature expansion.
