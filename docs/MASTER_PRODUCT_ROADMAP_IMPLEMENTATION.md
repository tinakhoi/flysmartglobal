# FLYSMARTGLOBAL — Master Platform Plan & Ordered Delivery Roadmap

**Product:** Independent global travel discovery, comparison, planning and affiliate referral platform.  
**Brand line:** One Platform. Every Journey. Worldwide.  
**First operating market:** Mexico, then expand country by country when demand, partner coverage, support and compliance are verified.  
**Languages:** English (EN), Spanish (ES), Vietnamese (VI).  
**Website:** https://flysmartglobal.pages.dev/  
**Source repository:** https://github.com/tinakhoi/flysmartglobal

This document is the single implementation checklist for the product. Work must follow the dependency order below. Do not skip a release gate because a later feature has a visible UI. A feature is complete only when its backend, data source, permissions, security, tests, disclosures and release evidence are verified.

## 0. Non-negotiable product and safety rules

1. FLYSMARTGLOBAL is an independent travel discovery, comparison and referral platform. It is not the airline, hotel, tour operator, ticket issuer, booking merchant or payment processor.
2. The travel provider owns the final quote, availability, checkout, payment, booking confirmation, ticket issuance, changes, cancellations, refunds, chargebacks, KYC/AML and regulated customer complaints.
3. FSG may receive only contractual affiliate/referral commissions from approved partners. Do not receive, pool, hold, route, exchange, transmit, custody, lend, stake or settle customer money or crypto.
4. No escrow, customer-to-customer payment matching, private offsetting, netting or settlement.
5. Crypto wallet custody, private-key storage/recovery, signing, deposits, withdrawals, transfers, exchange, token transactions and crypto payments remain OFF. Any future external wallet connection must be optional, read-only and separately reviewed.
6. FSGT remains a disabled placeholder. Do not sell it, promise cash value, enable transfers/trading/staking/yield, or present it as an active token.
7. If a rewards pilot is later approved, begin with closed-loop promotional benefits only: non-transferable, non-purchasable, no cash redemption, no external exchange, no P2P and subject to written legal/tax review.
8. Safe Trip / Safe on Road is opt-in, time-limited, revocable and shared only with contacts the traveler chooses. Never publish live GPS on public social networks.
9. Never request or store passwords, OTPs, card/bank details, seed phrases or unnecessary identity documents in chat, social sharing or support forms.
10. Never fabricate live prices, availability, ratings, reviews, popularity rankings, booking counts, partner approvals, commission amounts, exchange quotes or safety claims.
11. A partner logo, application page, sandbox key, affiliate link or UI card is not proof of production approval or API integration.
12. No merge into `main` and no production deployment without the owner's explicit approval after the release checklist is presented.

## 1. Language, currency and localization rules

### Flight search currency defaults
The primary flight-search currency follows the selected website language:

| Website language | Default flight-search currency |
|---|---|
| English | USD — US dollar |
| Español | MXN — Mexican peso |
| Tiếng Việt | VND — Vietnamese đồng |

- The currency control is display-only; the visitor changes currency by changing the site language.
- On language change, reload the flight search, popular routes and map widgets with the corresponding currency.
- Preserve Aviasales/Travelpayouts tracking IDs and all existing partner parameters.
- Do not let an old localStorage currency preference override the language mapping.
- If the visitor selects a destination whose local currency differs, show that destination's local currency separately in the Destination Dashboard as a clearly labeled local/reference value. Do not silently override the flight-search language default.
- Display FX source and timestamp. A reference exchange rate is not an executable payment or remittance quote.

### Localization quality gate
- Every user-facing feature, error, email, consent screen, safety warning and policy summary must support EN/ES/VI before release.
- Do not translate only the buttons while leaving critical legal, safety or error text in another language.
- Do not add canonical/hreflang or sitemap entries for a language URL until it serves complete, indexable localized HTML.
- Keep translation keys centralized and test language switching without changing unrelated content.

## 2. Current baseline — verify before changing

Known repository / infrastructure context:
- GitHub repository: `tinakhoi/flysmartglobal`; production Pages project: `flysmartglobal`.
- Existing live website includes Aviasales flight search, Travelpayouts tracking, affiliate service links, EN/ES/VI UI, My Trips / My World areas, AI Assistant UI and other feature foundations.
- Current PR work is staged in a dependency chain: PR #7 (base main), PR #9 (based on PR #7), PR #10 (based on PR #9). These PRs must be reviewed and reconciled in order.
- Cloudflare Pages D1 binding was configured as `DB` for database `flysmartglobal`. Before any migration or data write, verify the actual applied migration history and database tables; never rerun migrations blindly.
- Repository contains migration files `0001_initial.sql`, `0002_safe_trip.sql` and `0003_wallet_ledger_foundation.sql`. Their presence in GitHub does not prove that any migration was applied to the live D1 database. Verify the D1 migration history first. Do not apply the wallet/ledger migration merely because the SQL file exists; inspect it and obtain a go/no-go decision first.
- The Pages catch-all route `functions/api/[[path]].js` imports the Worker API handler and uses the Pages runtime environment. The Pages project therefore needs its own working `DB` binding and required secrets/vars for the bridge to function.
- `worker/wrangler.toml` still contains the placeholder `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`. Do not deploy the standalone Worker using that placeholder. If a standalone Worker is ever chosen, replace the ID, configure its secrets and route, then test it separately. Do not create two competing API deployments.
- Worker README confirms the current account foundation has password login and sessions, but email verification, password reset and MFA are not yet implemented. Browser geolocation may pause in background/locked-screen conditions; Safe Trip is not an emergency dispatch service.
- Worker / Pages API bridge and frontend feature shells exist in the repository. Existence of source code is not proof of a working production endpoint.
- The homepage currency-by-language change is staged in the feature PR chain. It has not been confirmed by a full browser/device test in this roadmap revision.
- A Mexico City Ángel de la Independencia hero photograph has been added to the PR #10 homepage branch. Source and attribution: Eneas De Troya, Wikimedia Commons, CC BY 2.0. This is a staged preview change, not a production release.

### Baseline audit checklist
- [ ] Record current `main` commit and production Pages deployment commit.
- [ ] Compare main against PR #7, PR #9 and PR #10; confirm dependency order and conflicts.
- [ ] Inspect all Cloudflare Pages Functions routes and Worker routes.
- [ ] Confirm D1 binding `DB` and inspect migration history before applying anything.
- [ ] Confirm required Cloudflare secrets exist by name and are not exposed in source, logs or chat.
- [ ] Confirm production API health with non-destructive requests.
- [ ] Record current flight widget parameters and affiliate links before any widget edits.
- [ ] Test homepage, mobile navigation, language selector and current outbound links.
- [ ] Record what is actually live versus preview-only, planned, unavailable or legally gated.

**Gate 0:** Do not start a destructive migration, replace the database, change the flight widget provider, or deploy until the baseline evidence is recorded.

## 3. Ordered delivery roadmap

### Phase 1 — Protect and stabilize the existing travel website (P0)

**Goal:** Keep the current site reliable before adding more services.

1. Freeze a known-good copy of the current homepage and record its commit.
2. Test the Aviasales search widget on desktop and Android/mobile.
3. Test the affiliate tracking path for each existing provider link: Klook, KKday, Tiqets, Kiwitaxi, Localrent and Airalo.
4. Verify that the provider opens correctly and that FSG tracking parameters remain intact.
5. Verify the EN=USD / ES=MXN / VI=VND mapping in the actual widget, not only in the HTML source.
6. Check Popular Routes and Flight Map behavior after switching languages.
7. Remove stale demo destinations or sample prices only after confirming the exact widget source; do not break the Aviasales widget to remove a placeholder.
8. Check responsive layout, keyboard focus, labels, contrast, loading states and broken links.
9. Add monitoring for page errors and API health without logging sensitive data.

**Done when:** all existing journeys pass a written desktop/mobile smoke-test record, affiliate redirects work, language/currency behavior is verified and no existing working widget is broken.

### Phase 2 — Destination Discovery and Destination Dashboard (P0)

**Goal:** After a visitor searches flights, help them discover useful services at the arrival destination.

1. Keep the existing flight search widget unchanged except for the approved locale/currency parameters.
2. Because Aviasales is cross-origin, do not attempt to read its private search results or claim automatic destination extraction.
3. Provide a clear destination input where the traveler enters or selects arrival city/country.
4. Store the selected destination in the current trip context only with appropriate consent.
5. Show a destination dashboard with:
   - local date, time and time zone;
   - local currency and clearly labeled reference FX rate/source/time;
   - weather and forecast only from a connected provider, with update time;
   - useful local transport and airport information;
   - reputable tours, activities, attractions and tickets;
   - accommodation, car rental, airport transfer, eSIM and travel insurance options;
   - local safety guidance and official emergency information where verified.
6. Present destination services in useful groups such as Things to Do, Tours & Tickets, Getting Around, Places to Stay, Connectivity and Travel Essentials.
7. Use existing affiliate tracking links only where the partner supports the service. Label category-level links honestly; do not imply the link is a destination-specific offer if it is not.
8. Prioritize providers with verifiable business identity, clear customer support, published cancellation terms, secure checkout and credible reviews from independent sources.
9. Never rank a provider as “best”, “safest” or “most popular” without a defined, auditable source and methodology.
10. Provide EN/ES/VI destination copy and localized service labels.

**Done when:** destination entry works, all displayed local data has a source/time, every provider card has a verified destination or category link, and the system never invents live inventory or reads Aviasales cross-origin data.

### Phase 3 — Accounts, registration and login (P0)

**Goal:** Secure identity before cross-device personal data is enabled.

1. Verify D1 schema and API routing before making schema changes.
2. Confirm password hashing, secure session cookies, CSRF protections where applicable, input validation and rate limiting.
3. Implement email verification and safe resend flow.
4. Implement password reset with short-lived, single-use tokens.
5. Add MFA for administrators before admin features are exposed.
6. Add account recovery, logout-all-sessions and session/device management.
7. Implement account export and deletion workflow, including retention exceptions explained to users.
8. Add privacy consent records and a clear privacy settings page.
9. Enforce role-based authorization on every admin and partner endpoint; UI hiding is not authorization.
10. Add abuse monitoring, alerting and a security incident runbook.
11. Keep public registration disabled or show service unavailable until all required secrets, database checks and lifecycle flows pass.

**Done when:** registration, verification, login, reset, logout, MFA for admins, access control, export/deletion and abuse tests pass in staging and are reviewed before public launch.

### Phase 4 — My Trips and travel organizer (P0)

**Goal:** Make trip planning persistent and useful across devices.

1. Define trip ownership and access rules.
2. Store destination, dates, travelers, notes and user-added itinerary items with validation.
3. Let users save a flight search reference without pretending FSG issued a ticket.
4. Let users save provider booking references only when the traveler explicitly enters them and explain that the provider remains the booking authority.
5. Add trip timeline, checklist, saved destinations and travel documents metadata; do not store sensitive passport/payment contents by default.
6. Sync trips across devices through authenticated APIs and D1.
7. Add conflict handling, deletion, export and audit events.
8. Add reminders only after reliable notification delivery is configured.

**Done when:** the same account sees the same trips on two devices, authorization prevents cross-account access and data export/deletion works.

### Phase 5 — Safe Trip / Safe on Road (P0, privacy-sensitive)

**Goal:** Voluntary safety sharing with trusted contacts.

1. GPS is OFF by default. Explain what is shared, with whom and for how long before asking for browser/device permission.
2. Allow the traveler to choose trusted contacts and revoke them.
3. Create time-limited trip-sharing links with unguessable tokens, scoped access and expiry. The current signed-in Safe Trip GPS session is capped at four hours server-side; expiry deactivates the session and deletes its last stored coordinates. A traveler must explicitly start a new session to share again.
4. Add a visible sharing status and one-tap Stop Sharing control.
5. Display stale-location status and stop presenting old coordinates as live. Hide stale live location after the configured short freshness window.
6. Let the traveler record transport details when relevant: service/company, vehicle type, plate number, vehicle color, driver name or identifier if voluntarily provided, pickup point and destination.
7. Keep trip details private to the traveler and selected contacts; do not post them to social networks.
8. Do not promise emergency dispatch or guaranteed rescue unless a real contracted service exists.
9. Minimize retention; define deletion schedule and audit access to sensitive trip data.
10. Test permission denial, GPS unavailable, offline mode, expired link, revoked link, stale location and unauthorized access. Apply migration `0004_safe_trip_expiry.sql` only after verifying the live D1 migration history; never infer that a migration is applied because its file exists in Git.
11. Localize all consent, warnings and stop-sharing controls in EN/ES/VI.

**Done when:** consent, selected recipients, expiry, revocation, stale-data handling and privacy/security tests all pass on real devices.

### Phase 6 — Trusted social sharing and community (P1)

**Goal:** Help travelers share useful public destination content without exposing private trip data.

1. Offer user-initiated share links for public destination guides.
2. Prioritize established networks requested for the product: WhatsApp, Facebook, LinkedIn, Pinterest and Telegram; use the device-native share sheet and copy link.
3. Do not request social passwords or tokens for ordinary share links.
4. Do not auto-post or publish a user's itinerary, booking references, contact list or live location.
5. Add a moderation/reporting policy before any user-generated content or community feed is enabled.
6. Verify business/creator identity before giving a “verified” label.
7. Provide clear rules for reviews, conflicts of interest, affiliate disclosure, impersonation, scams and takedown requests.
8. Do not imply a social platform endorses FSG or guarantees a travel provider.

**Done when:** share actions are manual, private trip data is excluded, abuse reporting and moderation owners are defined, and all three languages are covered.

### Phase 7 — Partner marketplace and supplier quality (P1)

**Goal:** Grow destination coverage without misleading customers.

1. Maintain a partner register with legal entity, official website, service category, countries served, customer support, cancellation/refund terms and verification date.
2. Track application, pending, approved, rejected and active API states separately.
3. Do not label a provider “partner” or “approved” until the relevant programme or contract is confirmed.
4. Separate affiliate deep links from API integrations and direct supplier contracts.
5. Start with current tracked providers: Klook, KKday, Tiqets, Kiwitaxi, Localrent and Airalo.
6. Add hotels, apartments, car/bike rentals, insurance and other services only after verifying the programme, market eligibility and tracking.
7. For every API, document credentials, supported countries, currencies, quote expiry, fees, webhooks, idempotency, refunds, SLA, data retention and support ownership.
8. Show the provider's final terms and checkout responsibility clearly.
9. Add provider quality scoring only after defining evidence, weights, freshness and conflict-of-interest controls.
10. Never invent Airbnb affiliate approval or commission, provider prices, ratings or availability.

**Done when:** each displayed provider has a verified status and the user can distinguish an affiliate redirect from a live API-powered offer.

### Current staged implementation note — Transfer comparison UI

The Partner Center now includes an EN/ES/VI corridor-selection interface with sending country, receiving country, amount and payout-method preference. It provides direct official-site links for Wise, Xe, Remitly, WorldRemit and Western Union, plus separate links to their partnership application pages. The UI explicitly says that live quotes, fees, exchange rates, corridor eligibility and delivery estimates are not yet connected inside FSG; users must obtain current terms from the provider. It does not calculate or invent quotes, collect recipient/bank details, create a transfer, or claim FSG tracking/commission approval.

Wise's official website-partnership page describes an application and Partnerize tracking link issued after approval. Xe and WorldRemit publish affiliate/referral partnership paths; Remitly describes website/publisher affiliate applications with partner-country eligibility rules; Western Union's affiliate terms limit approved affiliates to marketing referrals and prohibit handling customer funds or performing customer KYC. These are programme candidates, not approved FSG partners. Keep every card in pending status until written approval, eligible market confirmation and a personal tracking URL are verified.

### Phase 7A — International money-transfer and currency-conversion referrals (P1)

**Goal:** Help travelers compare reputable providers for converting currency or sending money internationally, while FLYSMARTGLOBAL earns referral commissions from approved programmes.

1. Build a dedicated “International Transfers & Currency Conversion” area inside Travel & Money Partners and the Destination Dashboard.
2. Let users choose a sending country, receiving country, amount band, source currency, destination currency and preferred payout method. Do not request bank login details, card numbers, OTPs or identity documents on FSG.
3. Show provider eligibility by corridor and payout method only when confirmed by the provider or a trusted data/API source.
4. Compare provider-returned quote fields when available: exchange rate, transfer fee, recipient amount, delivery estimate, quote timestamp and quote expiry. Clearly label indicative estimates versus executable provider quotes.
5. The customer selects a provider and continues to that provider's official website/app. The provider performs KYC/AML, screening, quote acceptance, payment collection, conversion, transfer, payout, complaints and refunds.
6. FSG must never receive, hold, exchange, route, match, pool, offset, net, transmit or settle customer funds. Do not build customer-to-customer remittance matching or private settlement.
7. Register only providers with verifiable legal identity, country/corridor coverage, support channels, transparent fees, complaint process, privacy/security information and appropriate regulatory authorization for the relevant markets.
8. Start with Wise and Xe as programme-application candidates only. Their current links in the Partner Center are application pages, not approved FSG tracking links. Do not mark them active or forecast commissions until written programme approval and a working tracking link are verified.
9. Research additional licensed transfer providers corridor by corridor; do not imply that a provider supports every country or payout method.
10. Record outbound referral clicks with consent-aware analytics. Count commissions only from authenticated partner postbacks/API reports, then reconcile pending, approved, reversed and paid events with the partner dashboard.
11. Disclose affiliate compensation beside the comparison and explain that the provider controls the final quote, eligibility, checkout and transaction.
12. Localize the entire flow, including fees, quote expiry, eligibility, warnings, disclosures and errors, in EN/ES/VI.

**Done when:** the comparison uses verified corridor data, the provider owns every regulated transaction, approved tracking links are tested, real partner conversions reconcile, and no customer funds pass through FSG.

### Phase 8 — Affiliate revenue and analytics (P1)

**Goal:** Measure actual referrals and partner-reported revenue.

1. Audit affiliate IDs, campaigns, sub-IDs and deep links.
2. Verify approval and payout setup in each partner dashboard.
3. Record outbound click events with consent-aware analytics and no sensitive personal data.
4. Ingest partner postbacks only after signature/authentication verification and idempotency checks.
5. Separate clicks, pending conversions, approved bookings, reversed bookings and paid commissions.
6. Never count an outbound click as a booking or an unapproved conversion as earned revenue.
7. Build a Partner & Revenue Center with real events only; empty data remains empty.
8. Track conversion by destination, language, service category and partner where lawful and supported.
9. Configure GA4 and Search Console; verify events and ownership with real test traffic.
10. Review affiliate disclosures and partner terms regularly.

**Done when:** click and conversion reports reconcile with partner records, payout status is accurate and no fabricated metrics appear.

### Phase 9 — AI Travel Assistant (P1)

**Goal:** Help users plan and understand travel choices using trusted sources.

1. Keep all model and provider API keys server-side.
2. Define supported intents: destination ideas, itinerary organization, explain travel terms, compare known options and find relevant FSG pages.
3. Use live provider data only when a connected API returns it; label cached or reference data.
4. If a source is unavailable, say so rather than inventing a fare, opening hour, weather condition or booking status.
5. Do not ask for or accept passwords, OTPs, card/bank data, seed phrases or unnecessary identity documents.
6. Do not let AI execute payments, bookings, money transfers or crypto transactions.
7. Add abuse controls, rate limits, cost monitoring, feedback and safety testing.
8. Support EN/ES/VI consistently.

**Done when:** source-grounded answers, privacy boundaries, failure states and language tests pass.

### Phase 10 — Currency tools and future wallet boundary (P1/P2)

**Current scope:**
- Language-based flight search default: EN/USD, ES/MXN, VI/VND.
- Destination dashboard may separately display local destination currency and reference conversion.
- Currency conversion must show provider/source and timestamp.
- No money transfer matching, customer balances, stored value, custody or settlement.

**Future research only — not enabled:**
- The user has expressed interest in a future wallet area and crypto options. For current phases, keep this as a non-financial Travel Organizer / Future Wallet Plan screen only.
- No wallet address, private key, seed phrase, signing, custody, deposits, withdrawals, transfers, crypto payment or active token balance.
- If ever considered, first obtain country-specific legal opinions, licensed partner contracts, AML/KYC allocation, sanctions screening, consumer disclosures, tax/accounting design, security audit, incident response and explicit go/no-go approval.
- A read-only external self-custody wallet connection may be evaluated only after security/legal review; the user controls keys and FSG never stores or signs them.

**Done when:** the public product clearly separates reference currency tools from regulated financial services and all prohibited money/crypto functions remain disabled.

### Phase 11 — Trust, legal, privacy and support (P0 before public account/safety launch)

1. Identify the operating legal entity, jurisdiction, address and responsible contact.
2. Obtain qualified review of Terms, Privacy Notice, Cookie Notice, Affiliate Disclosure, community rules and Safe Trip consent.
3. Document data controller/processor roles, purposes, lawful basis, retention, deletion, international transfers and user rights.
4. Publish a real monitored support and abuse-reporting channel before asking users to submit reports.
5. Define security incident, privacy breach, account takeover, scam, provider complaint and law-enforcement request procedures.
6. Publish clear provider responsibility and affiliate compensation disclosures.
7. Verify consumer protection and advertising rules for every launch market.
8. Do not promise “no legal issues”, guaranteed safety or guaranteed refunds.

**Done when:** counsel-reviewed policies match actual product behavior and support/reporting channels are staffed and tested.

### Phase 12 — SEO, destination content and growth (P1)

1. Build useful Mexico-first destination pages before scaling globally.
2. Create original city and country guides with transport, attractions, seasonal advice and relevant services.
3. Publish EN/ES/VI routes only when each has complete localized content.
4. Validate title, description, H1, canonical, hreflang, sitemap, robots, Open Graph, breadcrumbs and structured data.
5. Do not mass-produce thin AI pages, fake reviews or unsupported claims.
6. Add destination tour pages only where provider coverage and useful editorial content exist.
7. Track organic performance and affiliate conversion, not vanity page counts alone.

**Done when:** every indexed page is useful, localized, technically valid and has an owner/review date.

### Phase 13 — Operations, resilience and app readiness (P2)

1. Define staging and production environments with separate secrets and databases.
2. Add automated static validation, unit/API tests and browser/device smoke tests.
3. Add backups, restore drills, database migration records and rollback plans.
4. Add uptime/error monitoring, alert ownership, incident runbooks and audit retention.
5. Test accessibility, mobile performance, slow networks and supported browsers.
6. Keep versioned APIs so a future iOS/Android app can reuse accounts, trips, destination data and safety services.
7. Consider React Native/Expo only after web workflows, API contracts and support operations are stable.
8. Do not replace Cloudflare D1 or introduce a second database without a documented migration, backup, validation, rollback and explicit approval.

**Done when:** a release can be monitored, restored and rolled back, and the shared API contract is stable.

## 4. Dependency order — do not jump ahead

| Order | Phase | Priority | Must be true before moving on |
|---:|---|---|---|
| 0 | Baseline, backup, PR/deployment inventory | P0 | Known-good commit and real environment state recorded |
| 1 | Existing website, flight widget, currency, affiliate smoke tests | P0 | Search and tracked links work on mobile/desktop |
| 2 | Destination Discovery and Dashboard | P0 | Manual destination flow and source-labeled data work |
| 3 | Account security and lifecycle | P0 | Verification, reset, MFA/admin, authorization and recovery tested |
| 4 | My Trips cross-device sync | P0 | Persistent authenticated API and privacy controls tested |
| 5 | Safe Trip / Safe on Road | P0 | Consent, expiry, revocation, stale GPS and real-device tests pass |
| 6 | Trust/legal/support launch gates | P0 | Real policies and monitored reporting/support exist |
| 7 | Partner quality + social sharing/community | P1 | Verified partner status, privacy and moderation controls |
| 8 | Affiliate analytics/revenue | P1 | Partner events reconcile and reports are truthful |
| 9 | AI Travel Assistant | P1 | Server-side keys, source limits and safety controls |
| 10 | SEO and destination growth | P1 | Localized pages are real, useful and technically valid |
| 11 | Wallet/crypto legal research only | P2 | Written legal/partner go-no-go; financial functions stay off meanwhile |
| 12 | Operations and mobile app | P2 | Stable APIs, monitoring, backups, rollback and support |

## 5. Release checklist — every PR, every release

- [ ] Scope states exactly what changed and what did not change.
- [ ] No unrelated widget, affiliate parameter, translation or page was altered.
- [ ] EN/ES/VI content and error states checked.
- [ ] Mobile and desktop tests recorded.
- [ ] API authentication, authorization, validation and rate limits tested.
- [ ] D1 migrations verified against applied history; rollback/backup plan exists.
- [ ] No secrets or personal data exposed in source, browser bundles or logs.
- [ ] No invented price, availability, rating, review, commission or provider approval.
- [ ] Legal, privacy, consent and provider responsibility text matches behavior.
- [ ] Accessibility, loading, empty, error and offline states checked.
- [ ] Cloudflare Preview build is successful and runtime behavior is manually tested.
- [ ] PR dependencies, conflicts, branch freshness and review status checked.
- [ ] Owner receives a concise report and explicitly approves merge/deploy.

## 6. Immediate next actions

1. Finish review of PR #7, #9 and #10 in dependency order; reconcile stale branches and inspect the final diff.
2. Preview the homepage hero image and confirm its crop/contrast on Android and desktop. The staged image credit links to the author/source and CC BY 2.0 license.
3. Verify EN/USD, ES/MXN and VI/VND in the actual Aviasales flight widget and the two supporting widgets.
4. Audit Cloudflare Pages API bridge, D1 binding and migration history before applying any schema change.
5. Test account endpoints and document every missing lifecycle/security control before public signup.
6. Test My Trips and Safe Trip across two devices, including revocation and stale-location handling.
7. Complete the destination manual-entry → local services flow with clear provider status and no invented live data.
8. Verify support/reporting channel, privacy policies and partner approvals before public release.
9. Run the full release checklist and present evidence before requesting merge/deploy approval.

## 7. Definition of done

A task is not done because a button, page, database table or PR exists. It is done only when:
- implementation is complete;
- required provider/data source is connected and authorized;
- security, privacy, localization and legal requirements are met;
- automated and manual tests pass;
- monitoring and support ownership exist;
- the preview is inspected on real devices;
- the change is documented and reviewed;
- and production release is explicitly approved.

**Default release policy:** keep work in feature branches and Cloudflare Preview until the owner reviews the evidence and approves the merge and production deployment.

## 14. Growth, traveler acquisition and affiliate conversion playbook

**Objective:** grow qualified traveler traffic and earn only from useful, disclosed referrals—not intrusive ads or misleading claims.

### Acquisition priorities
1. Start with destination and route clusters that can be maintained accurately: Mexico inbound/outbound travel, Mexico City, major Mexican airports and city guides, then expand only when local partner coverage and content quality are verified.
2. Publish genuinely useful EN/ES/VI pages for each destination: airport arrival, transport options, SIM/eSIM, local transit, attractions, tours, luggage storage, accommodation areas, accessibility, seasonal travel and practical safety.
3. Build route-intent pages around traveler questions (for example, airport-to-city transport, where to stay, what to book ahead, local connectivity) rather than mass-producing thin city pages.
4. Add clear internal links from flight search and destination pages to relevant services; the traveler must choose the destination manually because third-party flight widgets are cross-origin.
5. Use structured data only when the page qualifies and the values are visible and accurate. Never add fabricated ratings, reviews, prices, availability, event dates or aggregate offer data.
6. Keep canonical, hreflang, sitemap, page title, description, image alt text and language-specific internal navigation consistent. Do not publish a translated URL until the translation is complete.
7. Share useful destination guides through user-initiated WhatsApp, Facebook, LinkedIn, Pinterest, Telegram and native share actions. No auto-posting, purchased followers, cookie stuffing, pop-up redirects or unsolicited messages.

### Conversion design
- Put the primary next step close to the traveler's intent: search flights, choose destination, compare relevant services, then continue to the provider.
- Explain whether a link is an active FSG tracking link or only an official partner application/customer link.
- Prefer relevant partner cards over showing every partner on every destination. Use a provider only for the service it actually supplies.
- Add clear affiliate disclosure near outbound recommendations and a short provider-responsibility note before the outbound click.
- Keep the traveler in control: no forced redirects, fake countdowns, fabricated scarcity, preselected paid add-ons or dark patterns.
- Measure privacy-conscious funnel events: destination selected, partner card viewed, outbound click, account signup, trip saved and partner-confirmed conversion. Do not count outbound clicks as bookings or revenue.
- Attribute revenue only from authenticated partner reports/postbacks and reconcile currency, reversal/refund, event time and partner transaction identifiers. Never estimate commission as confirmed income.

### Partner and data-source strategy
- Skyscanner: use only widget options/code permitted by the current official widget terms. The programme FAQ says some widgets may be available without signing up, while tracked affiliate widgets require approved Impact access and the correct tracking code. Do not claim FSG commission until approval and attribution are verified.
- Wise: apply through the official website-partner programme. Wise says comparison sites seeking real-time exchange rates and fees should contact it about API access. Keep the current referral UI separate from any future live quote/API integration.
- Xe: evaluate referral approval separately from Xe Rates API licensing. Its published API plans have request and refresh limits and may involve paid subscriptions; trial/sample data must never be shown as real market rates. Budget approval and API terms are required before integration.
- Remitly, WorldRemit and Western Union: keep corridor coverage and payout method provider-determined until reliable country-pair eligibility data is contractually available.
- Add new partners only after verifying the official application page, countries served, exact service, tracking method, customer support, cancellation/refund responsibility and prohibited promotion rules.

### Traveler trust and quality scorecard
Track real, privacy-conscious measures: organic search visits, engaged destination sessions, outbound click-through rate, returning travelers, saved trips, broken-link rate, language coverage, partner-confirmed conversion, reversal rate and support response time. Publish no public statistics until the data source, time window and calculation are defined.

### Release gate
Every growth page or affiliate module must pass EN/ES/VI review, mobile layout, link validation, accessibility checks, affiliate disclosure, source/date checks and the site's no-fabrication policy. Search ranking and revenue are goals, never guarantees.


## 15. Free-first API integration policy

See `docs/FREE_API_INTEGRATIONS.md` for the live inventory, licensing, no-key rules, cost guardrails and provider approval gates. The first no-key commercial-use integration is Frankfurter reference FX, with EN/USD, ES/MXN and VI/VND source-currency mapping, manual destination currency choice, date stamp, one-hour in-memory cache and graceful unsupported-pair handling. This is a reference estimate only, never a payment quote.


## Step 5.1 — Global Visa & Immigration Intelligence (after B1, before B2)

**Product promise:** “Know Before You Go. Check Before You Book.” The pre-booking visa/transit check is a first-class part of flight discovery, not an AI-only widget.

### 5.1A — Pre-booking entry point
- Put “Before You Book, Know If You Can Go.” immediately before flight search.
- Capture passport nationality/type, legal residence, destination, departure date, third-country visas/residence permits, transit countries/airports and route conditions (separate tickets, self-transfer, baggage re-check, airport/terminal changes, overnight transit).
- Never request passport numbers, document scans, payment data or identity uploads in this initial check.
- Until an exact verified rules-engine match exists, show “NOT YET VERIFIED” independently for visa eligibility, airline boarding readiness and border entry readiness.
- Explain that a destination visa exemption does not automatically remove transit or airline requirements; a visa does not guarantee boarding or admission.

### 5.1B — Unified visa and transit domain
- Build versioned, jurisdiction-aware passport, nationality, third-country visa recognition, residence-permit, destination-entry and multi-leg transit rule records.
- Store issuer/category, eligible nationality, validity, remaining validity, single/multiple entry, used/unused conditions, purpose, maximum stay, exceptions, effective dates, official source, last verification, status, rule version and history.
- Support nationality-based visa-free, third-country-visa exemption, residence-permit exemption, eVisa, ETA, visa on arrival, visa required, special conditions and unconfirmed.
- Evaluate every transit country/airport, airside/landside, terminal/airport change, overnight transit, baggage collection/re-check, self-transfer and separate tickets.
- Missing data, conflicts, stale evidence or unsupported routes must return unconfirmed—not a positive eligibility decision.

### 5.1C — Connected product capabilities
- Passport Explorer and Global Visa Checker.
- Visa application guide with embassy/consulate/VAC jurisdiction determined by legal residence and clearly classified document requirements.
- AI Immigration Assistant grounded only in retrieved current rules and sources; ask for missing information one question at a time.
- Travel Readiness Report with three separate statuses: visa eligibility, airline boarding readiness and border entry readiness.
- My Trips storage and alerts only after consent, access controls, retention and deletion safeguards are implemented.

### 5.1D — Monitoring and governance
- Reuse the existing legal-source monitor and admin review queue; do not create a duplicate monitoring pipeline.
- Expand curated sources to visa recognition, border entry, airport transit, authorized airline data, embassies, VACs, fees and processing times.
- Scheduled/event-driven jobs only; the existing Worker checks curated sources every six hours (individual sources may use 6–24 hour intervals). Do not poll continuously.
- Store bounded, versioned source snapshots. When an official source changes, Cloudflare Workers AI compares the previous and current snapshots and prepares a private structured candidate with topic, affected groups, explicit dates, confidence and evidence excerpts.
- Cap new and retried AI analyses at three per six-hour run; queue overflow/failures and expose freshness, AI status and review candidates to administrators.
- A page hash change is a review signal, not a legal change. AI candidates are never rules and cannot affect traveler eligibility or public legal updates until an authorized human verifies the official source and approves publication.
- Distinguish in-force law, future-effective official notice, licensed-provider data and unconfirmed reports; retain version and audit history.
- Assess IATA Timatic and Sherpa commercial/API terms, coverage, update cadence, redistribution rights and cost before integration. Do not scrape against terms.

### 5.1E — Coverage and acceptance
- Expand country and jurisdiction coverage incrementally; a country selector or government link is not proof of verified rule coverage.
- Test Vietnamese passport + U.S. Green Card; Mexican passport + U.S. visa; Canadian, Schengen, UK and Japanese visas; permanent residence permits; multiple transit airports; separate tickets; baggage re-check; airport changes; overnight transit; conflicting, expired and future-effective rules.
- Test provenance, validity and entry-count conditions, route completeness, stale data, localization, privacy, admin approvals and no-false-positive behavior.
- No global coverage, boarding guarantee, admission guarantee or legal-advice claim without authoritative/licensed evidence and operational review.

**Sequencing:** Step 5.1 establishes the homepage entry point, intake contract, source governance and safe unverified behavior. Proceed to Step 6 / B2 after this foundation is reviewed. The full rules engine, expanded sources, route engine, visa guides and My Trips alerts are delivered incrementally in their dependent modules; this milestone does not claim those capabilities are complete.


---

## Roadmap amendment — Step 5.0.1 Smart Alert & AI Price Intelligence

**Placement:** Step 5.0.1 is added immediately after the Step 5.0 foundation as an architecture/data-readiness workstream. Its implementation is staged at dependency-safe points in the existing locked delivery sequence; it does **not** reorder or bypass the security, account, visa, localization or assistant foundations.

**Existing execution order remains:**  
`5.0 → 5.7A → 5.3 → 5.1 → 5.4 → 5.2 → 5.5 → 5.6 → 5.7B`.

### Step 5.0.1A — Architecture audit and provider/data readiness (start now; audit-only PR)

- Audit existing accounts/auth, D1 schema, Worker routes, flight alerts, FlightByte notifications, cron jobs, provider integrations, secrets, quotas and UI.
- Reuse existing user identity, D1, Worker and audit logs. Do not create another user/account system.
- Preserve existing Flight Price Alert and FlightByte flight-status notifications as distinct capabilities.
- Confirm provider rights, API semantics, coverage, freshness, rate limits, storage/history rights and costs before ingestion.
- Hotel provider remains unconfigured until a real provider test proves room availability, total stay price including taxes/mandatory fees, room/occupancy details and cancellation conditions.
- Deliver reviewed architecture, data contracts, threat/privacy review, cost/quota model and migration plan before feature implementation.

**Gate:** audit and architecture accepted; no feature code or provider purchase is implied by this audit.

### Step 5.0.1B — Shared Smart Alert foundation (after 5.7A security foundation and relevant 5.3/5.1 account/API integration)

- Use the existing account/session and authorization model.
- Introduce one shared alert lifecycle and one account-scoped Smart Alert Center.
- Support create/list/detail/edit/pause/resume/cancel, consent, expiry, audit and per-user limits.
- Refactor the existing flight price alert behind a compatibility adapter; do not break its current API/UI during migration.
- Keep FlightByte status notifications as a separate event source, surfaced through the shared center without duplicating or replacing their source-of-truth tables.
- Add a durable notification outbox, idempotency/deduplication, retry and delivery status. Reuse Resend for email where already configured. Add Web Push only after permission/subscription lifecycle and Android/iOS browser testing. SMS/WhatsApp are deferred pending provider and cost approval.

**Gate:** account isolation, migration/rollback, API contract, notification dedupe/retry and end-to-end tests pass.

### Step 5.0.1C — Real-data Flight Smart Alert

- Expand flight criteria only where provider fields support them: origin/destination, dates, return, passengers, cabin, stops, budget, price-drop threshold and last-minute windows.
- Capture provenance-rich, timestamped real provider observations and maintain an honest distinction between cached/search estimates and live revalidated bookable offers.
- A last-minute alert may fire only after a provider confirms current bookability and the remaining time is sufficient for purchase/check-in. Flight schedule/status alone is not seat inventory.
- Respect provider quotas and batch polling; never claim guaranteed availability or final price from a cached fare.

**Gate:** real provider contract/rights verified, price freshness and revalidation behavior tested, false/stale alert suppression verified.

### Step 5.0.1D — Hotel Smart Alert (only after a qualified hotel provider is approved)

- Integrate a server-side hotel provider adapter only after exact provider, commercial rights, country coverage, costs, quotas and owner approval are recorded.
- Support destination, check-in/out, guests, rooms, budget, category, amenities, refundability and supported last-minute windows.
- A match must include currently available room/offer, total stay price, taxes/mandatory fees, currency, occupancy, room type, cancellation terms and quote expiry.
- Suppress or clearly qualify alerts if any material availability/price field cannot be verified. Do not use affiliate links or scraped pages as proof of live room availability.

**Gate:** successful real provider test quotes across supported markets and end-to-end revalidation, with no synthetic inventory or prices.

### Step 5.0.1E — Shared FLYSMART AI Price Intelligence Engine (data-gated; after real observations accumulate)

- Build one shared engine with two specialized pipelines: **Flight Pricing Model** and **Hotel Pricing Model**. Do not build two independent AI platforms.
- Common services: observation quality/provenance, feature and cohort definitions, model registry, backtesting, confidence calibration, drift monitoring, release gates and auditability.
- First establish deterministic price-drop matching and baseline evaluation. This is not predictive AI.
- Do not train, publish predictions, recommend “best time to book”, or produce a predictive Deal Score until there is sufficient legally usable real price history.
- Evaluate against time-ordered held-out real data and a documented baseline. Report MAE/WAPE or suitable metrics, calibration/interval coverage, sample size, geography, seasonality and forecast horizon separately for flight and hotel.
- Forecasts are visible only for segments that pass predeclared quality thresholds and freshness/coverage gates. Otherwise return “insufficient data” or “forecast unavailable”; never imply certainty.
- Deal Score bands (0–100) remain disabled until the scoring cohort, evidence window and calibration are independently testable.

**Gate:** independently reproducible evaluation meets predeclared domain-specific quality thresholds; production monitoring can automatically disable degraded forecasts.

### Cross-cutting release conditions

- No fabricated prices, inventory, historical observations, ratings or deals.
- No paid provider/API without presenting exact provider, cost, quota/limits, rights and rationale and receiving explicit owner approval.
- Keep all alert and observation records scoped to the existing account; minimize personal data and provide consent/retention/deletion controls.
- Never merge or deploy without explicit owner approval and a release evidence summary.
- The web platform remains the shared product surface; do not create separate account or mobile-only backend systems.

**Current Step 5.0.1 status:** architecture audit document is drafted in PR #253. Steps 5.0.1B–E are roadmap-only and have not been implemented. The audit PR is based on the Step 5.0 feature branch and must be reviewed with that dependency chain; it is not a production release.
