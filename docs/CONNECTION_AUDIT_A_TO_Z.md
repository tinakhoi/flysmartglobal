# FLYSMARTGLOBAL A–Z Connection Audit

**Audit branch:** `build/global-integrated-platform`  
**Tracking PR:** #247 (Draft)  
**Production:** no intentional deployment from the integration branch. A temporary test-file commit was accidentally created and then removed on `main`; the current `main` tree compares to the protected baseline with zero file changes. The Production API deploy workflow for the temporary commit failed in its Worker regression test step before the D1 migration or Worker deploy steps. Cloudflare Pages reported success for the removal commit; the intermediate Cloudflare Pages check remained pending at the last inspection, so a transient static Pages deployment cannot be ruled out.  
**Purpose:** distinguish source-code wiring, automated contract coverage, Preview behavior, and verified live provider connectivity. These are separate evidence levels.

## 1. Executive status

The 12-domain module registry and system blueprint describe the integrated platform. They are an architecture and coverage inventory, not proof that all 12 modules are complete.

The integration branch now has:
- A machine-readable registry of frontend entry points, client API contracts, Worker routes, providers, and known limitations.
- A static client-to-Worker contract test.
- Worker regression coverage for authentication, affiliate events, translation, provider configuration reporting, and 15-locale API handling.
- Preview browser smoke tests and Pages Advanced Mode routing checks.
- An API health response that distinguishes configured credentials/bindings from provider checks that have **not been performed**.

The latest completed Worker suite at the time of this audit passed **220/220 tests** and applied all current migrations to an isolated SQLite database. The full Site Validation run on commit `624c7e6` passed responsive, translator, admin, destination, My Trips, flight-alert, pre-booking visa and Visa & Immigration browser checks, plus Preview deploy and Gemini chat smoke. It then failed at the new Preview health-evidence assertion: Preview `/api/health` returned HTTP 200 but did not include `connectionEvidence`, indicating the staging Worker currently serving the Preview bridge is older than the branch health-evidence implementation. The later auth/visa/15-locale checks were skipped. This is a real staging-version drift signal, not a passing connection test. The staging deploy workflow is blocked before Worker deploy by D1 quota 7500.

## 2. Module connection matrix

| Domain | Frontend / Worker connection | Audit result | Remaining work |
|---|---|---|---|
| Flight Search & Discovery | Aviasales/Travelpayouts handoff; airline/airport catalogues; price calendar | Source wiring and browser smoke exist | Verify real search redirects, partner tracking, airport/airline data freshness and IATA coverage |
| Flight Status, Price Alerts & Watches | FlightByte, OAG schedule route, alerts, trip watches, notifications | Worker tests and Preview route coverage exist | Live OAG/FlightByte request and quota behavior remain unverified |
| Destination Discovery | Destination intelligence, weather, currency and destination pages | Preview destination search smoke exists | Verify provider failure handling, source freshness and all destination paths |
| Accounts, Traveler Profile & My Trips | Auth, sessions, trips, notifications and saved visa reports | Worker auth and My Trips tests exist | Complete authenticated Preview test with test credentials; verify every account-owned row is isolated by user |
| Safe Trip & Emergency | Safe Trip contacts/shares, emergency geocoding and nearby resources | API paths made explicit; browser and Worker coverage exists | Safe Trip language coverage is not yet complete; verify geocoding/nearby providers live |
| Visa & Immigration Intelligence | Visa check, assistant, official sources, coverage, application offices/routes and reports | Visa Engine CI passes; admin route session-order defect fixed | Legal coverage is blocked by D1 daily row-read quota; source review and real verified-rule coverage remain incomplete |
| Affiliate & Partner Revenue | Click tracking, partner applications, postbacks, admin sync | Click/postback error semantics and 15-locale click storage fixed | Live redirects, provider sub-ID propagation, postback signatures and actual commission reconciliation remain unverified |
| Localization & Website Language Bridge | 15-locale routing, text translation, Reader, partner locale adapters | Reader language metadata detection and nested link handling improved | Some feature copy still falls back to EN/ES/VI; unlabelled source pages still assume English; partner route strategies need live verification |
| AI Assistant & Visual Translator | Pages Advanced Mode Gemini handler, Worker AI fallback, visual assistant, M2M100 translation | Preview chat/translator smoke and 15-locale Worker chat tests exist | Live model inference, image-provider behavior and quota/fallback behavior need Preview probes |
| Admin & Operations | Admin overview, users, legal source review, partner review, visa application offices/routes | Role checks and browser smoke exist; admin visa session-order bug fixed | Credentialed Preview admin workflow remains unverified because A2 credentialed test is skipped |
| Wallet & Travel Budget | Wallet API and budget UI | Registry and Worker route coverage exist | Verify user-owned data isolation and all CRUD flows in Preview |
| Global Search, News & Safety Sources | Global search, cached global news, monitored safety sources | Cached news fallback wired; safety source frontend registered | News freshness and live Brave availability remain unverified; third-party news stays unverified |

## 3. Fixes made during this audit

1. **Universal Website Language Bridge:** verified native partner locale paths now bypass the Reader; affiliate shortlinks and attribution parameters are preserved.
2. **Reader links:** relative links are resolved against the source page before opening the next Reader page; Travelpayouts shortlinks and known affiliate query parameters navigate directly to the provider.
3. **Reader source language:** language is read from HTML lang attributes (quoted/unquoted), Content-Language response headers, and language metadata; Chinese script tags map to the matching FSG locale.
4. **Admin visa application routes:** session state is initialized before application-office and application-route handlers use it.
5. **Affiliate persistence:** only actual unique-constraint failures are acknowledged as duplicate events; D1/quota/storage failures return retryable 503 responses.
6. **Emergency geocoding:** browser geocoding calls now use the same-origin Worker endpoint rather than calling Nominatim directly from the browser.
7. **Global news:** the country-law search page falls back to previously collected news when live news search is unavailable and clearly labels it unverified/potentially stale.
8. **Module registry:** the existing Safety Guidance source caller and Global News fallback are registered; client API paths are checked against Worker route declarations.
9. **Preview/Production isolation:** the homepage chat fallback selects the Production Worker only on exact production hostnames and uses the staging Worker for Preview hosts.
10. **Affiliate locale attribution:** migration 0044 expands click analytics from EN/ES/VI to all 15 supported locales while preserving existing rows; both click trackers accept all 15 and the Pages Worker injects the tracker on served HTML pages without double tracking.
11. **Travel AI and Global Search:** Worker APIs accept all 15 FSG locales; Chinese simplified/traditional use provider-compatible search language tags.
12. **Health evidence:** `/api/health` reports credential/binding presence separately from live checks marked `not_probed`; it does not expose secrets or overstate provider connectivity.
13. **Safe Trip contracts:** client API paths are explicit and included in the registry.

## 4. Provider and data verification

The health endpoint reports whether credentials/bindings are configured. A configured secret is not a successful live provider call.

| Provider / dependency | Current evidence | Not yet proven |
|---|---|---|
| Cloudflare D1 | Binding and bounded table checks exposed by Preview health; local migration smoke | Remote staging migration state and full legal query success |
| FlightByte | API-key presence and webhook/watch table checks exposed | Successful live status lookup, monthly quota behavior and webhook delivery |
| OAG | Subscription-key presence exposed | Successful live schedule response and field normalization |
| FlightAware | Optional commercial credential/license presence | Live schedule response; do not enable without the required license |
| Travelpayouts / Aviasales | Affiliate URLs and click logging in source | Final redirect, sub-ID correlation, conversion postback and cash commission |
| Klook, KKday, Tiqets, Kiwitaxi, Localrent, Airalo | Configured shortlinks are preserved; adapters have differing locale strategies | Real redirects, locale landing pages, availability, postbacks and commission reports |
| Brave Search | Credential presence exposed | Successful live web/news query and freshness |
| Cloudflare Workers AI | Binding presence and language catalogue checks | Live inference success, quota and model failure fallback |
| Gemini | Pages Advanced Mode binding/route smoke | Production/Preview key parity and sustained live inference |
| Resend | API key/sender presence exposed | Live email delivery, domain reputation and bounce handling |
| FreeAirportDB / OurAirports / OpenStreetMap | Source adapters and fallback code | Live availability, catalogue completeness and refresh freshness |

**Affiliate redirect limitation:** live partner shortlinks were not declared verified in this audit. Their exact URLs must be tested in Preview without creating bookings or claiming commissions. No commission or partner availability is inferred from a successful click.

## 5. Known blockers and incomplete requirements

- `/api/legal/coverage` previously returned HTTP 503 `D1_DAILY_ROW_READ_LIMIT`. Visa checks must continue to fail closed; do not bypass source verification or invent rules.
- The integrated staging deployment was attempted on 2026-12-31. Local tests and migration smoke passed, but the remote staging D1 migration step failed with Cloudflare D1 free-tier daily row-read limit code 7500. The workflow stopped before secret sync, staging Worker deploy and live OAG smoke. Migrations 0041–0044 are therefore not confirmed remotely. Retry after the UTC quota reset; do not upgrade the Cloudflare plan without explicit approval.
- The credentialed A2 Preview authentication test is skipped when test credentials are unavailable. Anonymous auth-boundary checks were skipped in the latest run because Preview health-evidence assertion failed first. They do not replace a credentialed end-to-end account/admin test.
- Some feature-specific UI dictionaries (including Safe Trip and parts of Visa/Global Law) still contain only EN/ES/VI copy. The 15-locale route and selected API paths do not prove every dynamic string, form, date, currency, RTL and SEO path is fully localized.
- If a source website has no usable HTML language attribute, Content-Language header or language metadata, the Reader still uses its documented English fallback; it does not claim reliable automatic language detection.
- Reader translation is for public readable HTML, not interactive forms, login, checkout, payment or booking workflows.
- Partner locale adapters are conservative: KKday supports a limited root-path strategy, Tiqets a leading-locale path, Klook manual selection; Airalo, Localrent and Kiwitaxi locale behavior remains unverified.
- Government source discovery is not the same as a verified visa rule. Official content must be captured, versioned, attributed and reviewed before it can drive eligibility decisions.

## 6. Release acceptance gates

Do not merge PR #247 to `main` or deploy Production until all are true:

1. Full Site Validation passes on the exact final PR head, including browser smoke, Preview deployment, API bridge, 15-locale routing, a staging Worker health response containing connectionEvidence, and anonymous auth boundaries.
2. Worker regression suite and all D1 migration smoke tests pass on the exact final PR head.
3. Remote staging D1 migrations are confirmed applied; legal coverage returns a healthy response after quota reset.
4. Live Preview checks confirm FlightByte and OAG responses, AI inference, translation and email behavior without exposing credentials.
5. Every configured affiliate redirect preserves tracking; postback idempotency and provider-side conversion reconciliation are demonstrated.
6. Authenticated account, My Trips, Safe Trip, Wallet and Admin flows pass with test accounts and confirm user/role isolation.
7. Remaining localization gaps and official visa-source coverage are reported explicitly; no mock data or unverified rules are represented as live/verified.
8. The user reviews the acceptance report and explicitly approves merge/deployment.

## 7. Environment protection

- Work remains on `build/global-integrated-platform` and PR #247.
- No intentional Production deployment was initiated from this integration work. The Production API Worker deployment was blocked before any migration/deploy step by the regression suite. The removal commit received a successful Cloudflare Pages check; the intermediate static Pages check was still pending, so do not claim the Pages deployment history is fully verified.
- No paid translation provider, paid Cloudflare upgrade or new paid provider is introduced by this audit.
- Never print, commit or include API secrets in test output or health responses.


## 8. Frontend/backend frame completion assessment

The overall frame exists in source form: the homepage loads the established module scripts, the 12-domain registry maps frontend entry points to the shared Worker, the architecture blueprint describes the shared identity, locale, D1 and provider layers, and a source-derived inventory lists 84 Worker route matchers. This is **not yet an accepted complete frame**.

Evidence still required before the frame can be called complete:
- A source-derived inventory of 84 Worker route matchers has now been added at `docs/WORKER_API_ROUTE_INVENTORY.md` (75 have explicit method checks on the same source line). It is a navigation aid, not a security sign-off. Still required: verify method, public/authenticated/admin role, CSRF/origin policy, request/response schema and owning module for every Worker API.
- A screen/route inventory for every frontend module, including empty/error/loading states and locale fallback behavior.
- Cross-module account ownership checks for trips, wallet, Safe Trip, visa reports and notifications.
- Preview health response from the current staging Worker build; current Preview returns HTTP 200 without the expected `connectionEvidence` object.
- Full Site Validation rerun after staging Worker deployment; latest run failed at health evidence and skipped subsequent auth/visa/15-locale Preview checks.

Therefore the foundation is **partially built, not fully accepted**. Continue frame completion and API contract hardening before the detailed provider-by-provider integration phase.


## 9. Frontend frame inventory and automated contract gate

Added `docs/FRONTEND_PAGE_ASSET_INVENTORY.md` for the primary product pages and their declared local script/style references. Added `tests/frontend-frame-contract.test.mjs` and wired it into Site Validation. The regression checks:
- Every HTML page's local script and stylesheet references resolve to repository files.
- The primary frontend module set is represented in the 12-domain registry.
- Required product pages and HTML document roots exist.

This is a static frame-integrity gate. It does not prove visual completeness, dynamic imports, API runtime behavior, role-based access, D1 ownership, or provider availability. The new test is awaiting CI execution on the latest branch head.


## 10. Latest implementation and environment verification (2027-01-01 UTC)

This section supersedes older workflow-status statements above where they conflict.

- Latest exact-head Step 5.1 Visa Engine workflow on `154412c8b432b365e55892d254855a383c5c0628`: **SUCCESS** (run `53059645993`).
- Latest exact-head full Site Validation on the same SHA: **SUCCESS** (run `53059645884`). Browser smoke, responsive layout, Pages Preview deployment, Advanced Mode routing/Gemini binding, AI chat, Preview health evidence, anonymous auth boundaries, Visa API bridge, Workers AI language catalogue and 15-locale Preview routing all passed.
- The anonymous `/api/auth/me` contract is now tested correctly as HTTP 200 with `ok:true,user:null`; protected Admin endpoints continue to require authorization. The test change is not a relaxation of Admin access controls.
- Staging deployment workflow run `53014575516`: **SUCCESS**. Local migration-chain validation, remote staging D1 migration, staging secret sync, Worker deployment, OAG live schedule smoke, Global Visa reference APIs, authenticated visa diagnostics and staging API health steps passed.
- Live OAG staging smoke returned `LIVE_SCHEDULE_RESULTS` for JFK / AA on 2027-01-02 with 10 schedule records. This verifies the OAG staging schedule request only; it does not prove all FlightByte status, webhook or trip-watch behaviors.
- Staging authenticated diagnostics reported 420 monitored legal sources across 198 countries, 337 sources with snapshots, 338 snapshots, 83 sources awaiting initial capture, 12 recorded sync failures and 0 open failures. Critically, verified visa rules, verified application routes and verified consular offices remain **0**. A global reference catalogue of 199 destinations, 199 passport nationalities and 97 portal destinations is reference coverage, not verified immigration-rule coverage.
- The same diagnostics reported source-capture attempts with errors and official-source HTTP/network failures. Government source discovery and snapshots must not be promoted to approved visa rules without evidence review.
- `docs/WORKER_API_ROUTE_INVENTORY.md` was regenerated from the current Worker source and registry. It now records 83 literal exact/prefix matcher declarations and has zero registry-owner gaps. This is still a source/registry consistency audit, not route-level security certification.

### Remaining Platform Frame acceptance work

1. Complete route-by-route method, auth/RBAC, Origin/CSRF, validation, response/error schema, rate-limit and D1 owner-isolation audit; source-line method hints are not sufficient.
2. Complete authenticated Preview end-to-end coverage for user, admin and super-admin roles using safe, repeatable test credentials and cleanup; do not create a risky public cleanup endpoint.
3. Reconcile the frontend inventory against dynamically loaded module scripts, navigation routes and loading/empty/error states.
4. Verify FlightByte live status, webhook and trip-watch behavior; test partner redirects and postback attribution without claiming commission until provider reconciliation.
5. Resolve source-capture failures and grow the count of officially captured, manually reviewed and approved visa rules. Current verified legal coverage remains zero.
6. Rerun full Site Validation on the new head after the route inventory documentation commit. Keep PR #247 Draft and Production gated.
