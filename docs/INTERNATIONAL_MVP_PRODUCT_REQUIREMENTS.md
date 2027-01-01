# FLYSMARTGLOBAL — International Secure MVP Product Requirements

Status: OWNER-REQUESTED ROADMAP ADDENDUM — requirements recorded; implementation and acceptance are not implied.
Applies to the existing FLYSMARTGLOBAL repository only. Do not confuse it with any FLY Chain repository.
Execution baseline: preserve the ordered module sequence in `docs/ORDERED_EXECUTION_PROGRESS_CONTROL.md`; integrate these requirements as cross-cutting gates and phase deliverables, not as a duplicate roadmap.
Release boundary: no Production merge/deploy, paid service activation, paid-plan upgrade, destructive data operation, or real-money movement without explicit owner approval.

## 1. Product outcome

Deliver a real, secure, internationally usable travel platform MVP across:
- Official responsive website for desktop/laptop/tablet/mobile browsers.
- Windows and macOS through responsive web, not a separate desktop binary by default.
- Android and iPhone/iOS applications sharing the same controlled backend, API and canonical data model.
- FLYSMART TRAVEL SAFE for prepared offline travel essentials.
The MVP must perform real supported operations. Mock UI, invented data, fabricated availability, and unverified partner/commission claims do not satisfy acceptance.

## 2. Platform and architecture requirements

- Audit the current repository, framework/runtime, Worker/backend, D1/database, bindings, routes, auth, deployed environments, existing modules, reusable code, risks and gaps before selecting or replacing technology.
- Keep one canonical backend, identity/authentication system, API contract and database domain model for web, Android and iOS.
- Use independently maintainable modules and documented service boundaries. Add API versioning, request/response schemas, validation, bounded pagination, safe errors, timeouts/retries and idempotency where appropriate.
- Maintain separate development, staging and production environments; CI/CD; domain/DNS/TLS; secrets management; monitoring/alerts; error tracking; backup/restore; rollback and disaster-recovery procedures.
- One failed affiliate/provider integration must not take down unrelated platform features.
- Keep source in the owner-controlled GitHub repository. Never assume a FLY Chain repository is the app repository.

## 3. Web, desktop and mobile experience

### Website / responsive desktop
- Official Flysmart Global website; responsive layouts for Windows/macOS browsers, laptop, desktop, tablet and mobile.
- SEO, performance, accessibility, internationalization and robust navigation.
- Homepage: brand/navigation, Universal Search, destination discovery, featured offers, hotels, flights, tours/activities, travel services, Travel Safe, affiliate offers and customer support.
- Desktop native app is out of scope unless a specific technical need is documented and the owner approves it.

### Android and iOS
- Plan and deliver complete Android and iOS/iPhone apps, not just responsive web screenshots.
- Shared backend/API and controlled account-data synchronization.
- Optimize startup, runtime performance, memory, battery, network use and accessibility.
- Push notifications and location only with explicit OS permission and user controls.
- Prepare store metadata, privacy disclosures, permission rationale, signing/release configuration and Google Play / Apple App Store submission checklists.
- Test on real supported Android and iPhone devices before acceptance.

## 4. Identity, accounts and privacy

Registration, login, email verification, password recovery, profile, favorites, search history, My Trips, notifications, language settings, privacy controls and account deletion.
- Cross-device sync must be authenticated, authorized, owner-scoped and auditable.
- Sensitive travel documents are not silently uploaded to the backend.
- Provide clear consent and controls for profile context shared with AI or other modules.
- Define data retention, export/deletion behavior and privacy notices.

## 5. Affiliate-first business model

Affiliate referrals are the initial core business model. Flysmart initially redirects users to partner websites/apps; it does not process partner booking payments.

Categories:
- Travel/accommodation: hotels, resorts, hostels, apartments and vacation rentals.
- Flights/transport: flight search, airport transfers, car rental, bus and rail.
- Tours/activities: tours, attractions, museums, tickets and experiences.
- Additional travel services: eSIM, travel insurance and airport services.

Required capabilities:
- Partner/network/direct integration management, application/approval status, credentials and provider health.
- Affiliate link and campaign management; deeplinks; tracking parameters; sub-ID; click and redirect events; deduplication and safe redirect allowlists.
- Conversion imports/postbacks only where partner supports them; commission states for reported/pending/approved/paid and reconciliation against partner statements.
- Clearly distinguish click, outbound redirect, partner-reported conversion, pending commission, approved commission and paid commission.
- Never infer a booking or commission from a click. Never mark partner conversion/commission as confirmed without partner evidence.
- Test active/expired/broken links, redirects, deeplinks, parameters, sub-IDs, duplicate events, postback signatures, imports and reconciliation.
- Recommend providers only after checking current eligibility, geography, API, tracking support, fees and terms. No paid integration or subscription without provider, price, limits, rationale and owner approval.

## 6. Universal Search and result integrity

Search destinations and services across hotels, flights, restaurants, attractions, tours, transportation, activities, eSIM and other travel services.
- Search by country/city/location and category; filter by price only when source data supports it; compare prices only where comparable and fresh data exists.
- Favorites and search history for signed-in users, with privacy controls.
- Result fields where available: service name, partner, licensed image, price and timestamp, conditions, source, freshness/availability label and outbound View Deal / Book with Partner action.
- Never represent cached, estimated, affiliate landing-page or unavailable provider data as real-time price or availability.
- Preserve source attribution, provider identity, timestamps and limitations.

## 7. Brand, UI/UX and design approval

Create and maintain brand assets: logo, palette, typography, icon system, reusable components, design tokens, responsive layouts, banners and licensed image library.
- Prefer SVG icons and optimized WebP images when suitable; track commercial-use rights and attribution.
- Produce Figma design/prototype, design system, component library, responsive desktop/mobile screens and design documentation.
- Owner approval of the proposed design is a gate before broad redesign/build-out; preserve existing working functionality while approval is pending.
- Avoid unreadably small text, broken layouts and inaccessible touch targets.

## 8. FLYSMART TRAVEL SAFE

Product name: FLYSMART TRAVEL SAFE.
Tagline: YOUR WORLD. YOUR GUIDE. EVEN OFFLINE.

Capabilities to evaluate and implement in staged slices:
- Offline maps, offline GPS where satellite reception is available, offline search, global travel directory, emergency help, lost-passport guidance, offline phrasebook/language assistant, My Offline Trip, My Travel Documents and download/update manager.
- Evaluate MapLibre, OpenStreetMap, SQLite and a suitable offline routing engine (Valhalla or justified alternative). Routing must be limited to downloaded coverage and supported routing data.
- Directory categories: restaurants, hotels, hospitals, pharmacies, police, embassies, airports, transport, ATMs, shopping, attractions and essential services.
- Each imported place/data record must retain source, license, attribution, coordinates, capture/update time and verification status. Check commercial-use terms before shipping.
- Emergency content already downloaded must open without network and without forcing a new login. Do not invent emergency numbers. Do not promise calls, messaging or location sharing will work without mobile connectivity.
- Personal documents (passport, visa, residence card, flight ticket, hotel details and other travel documents) should be encrypted locally, keys protected using platform secure storage, and user-controlled for viewing/deletion. No automatic backend upload.
- Offline acceptance must include real Android/iPhone devices: download, Airplane Mode, offline map/search, nearby saved services, hotel address, emergency info, document access under local protection, phrasebook, interrupted download recovery, stale-data warnings and refresh after reconnection.

## 9. Backend, admin and partner operations

Backend domains include User, Authentication, Search, Affiliate, Partner Integration, Travel Data, Content Management, Notifications, Analytics and Admin.
Admin controls: users, partners, affiliate links, categories, destinations, content, search/click analytics, conversion/commission reports, system health and staff permissions.
Partner operations: onboarding, program details, link tracking, report imports, commission reconciliation and performance reporting.
Provide API documentation, database schema, versioning, RBAC, MFA where appropriate, secure session management, audit logs and operational dashboards.

## 10. Security and privacy baseline

Security requirements include:
- Secure authentication, authorization and role/owner/tenant isolation; MFA where appropriate.
- TLS in transit and encryption at rest for applicable data; OS-protected local document keys.
- Secure session/cookie handling; CSRF protection where applicable; strict CORS; input/output validation; SQL injection and XSS prevention.
- Rate limiting, abuse controls, idempotency, secure redirects, upload validation and size/type limits.
- Secrets management; never expose keys in source, client bundles, logs or reports.
- Privacy-by-design, consent, minimization, retention/deletion controls and redacted logs.
- Dependency vulnerability scanning, security code review, API/authz tests, appropriate penetration testing, backup security and recovery drills.
- Record findings, severity, evidence, owner, remediation and retest. Do not claim independent certification or third-party penetration testing unless an actual report exists.

## 11. QA and acceptance evidence

Every feature has test cases with expected result, actual result, PASS/FAIL/BLOCKED, bug reference, fix verification and evidence.
Required test families:
- Functional journeys: registration/login, account/profile, search, service categories, affiliate redirect/tracking, admin/partner operations, notifications and Travel Safe.
- Browser/platform: Chrome, Safari, Edge, Firefox; Windows, macOS, Android, iOS/iPhone and tablet.
- Integration: each client to backend, partner adapters, search, analytics, notifications and Travel Safe.
- Performance: page load, API latency, DB behavior, concurrency/load/stress, recovery, mobile memory and battery.
- Offline: Airplane Mode, local database, maps/search/emergency/documents, interrupted downloads, recovery and stale-data labels.
- Security: authentication, authorization, role matrix, owner isolation, API abuse, secrets, privacy and dependency findings.
No feature is accepted on UI appearance, mocked tests or source inspection alone. Status is tied to exact commit, workflow, environment and evidence. RUN FAILED must be investigated from exact job/step/log, fixed at root cause, regression-tested and rerun. Quota-limited checks are marked BLOCKED with evidence; continue independent work without bypassing quotas.

## 12. Delivery phases, cost and approval gates

Map the existing ordered roadmap into these delivery workstreams without duplicating module IDs:
1. Repository/architecture/security audit and UI/UX proposal.
2. Core backend, canonical database, authentication and account privacy.
3. Responsive website and desktop-browser experience.
4. Universal Search, affiliate partner management, tracking and reconciliation.
5. Android and iOS application foundations and device acceptance.
6. FLYSMART TRAVEL SAFE online/offline capabilities.
7. Security, cross-platform integration, performance and offline QA.
8. Production readiness, release, handover and maintenance.

For each workstream provide scope, dependencies, milestones, deliverables, acceptance evidence, timeline, risks and itemized costs: UI/UX, backend, website, Android, iOS, affiliate, Travel Safe, security, QA, deployment, maintenance and third-party services. No unapproved costs or provider subscriptions.
Final handover: source code, owner-controlled GitHub, README, API and DB docs, deployment/environment instructions, test/security reports, design files, maintenance and incident runbooks, and clear commercial/IP/license terms.

## 13. Explicit exclusions

Do not implement in this phase: FLY Chain, FLY Coin, FLYUSD, blockchain, blockchain wallet, crypto payments or FlutterFlow. Desktop-native app is also excluded unless separately justified and approved. Revisit excluded items only after explicit owner authorization.
