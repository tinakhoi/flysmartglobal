# FLYSMARTGLOBAL — Universal Search Intelligence Standard

**Status:** Approved product direction; implementation is phased and must be verified module by module.  
**Applies to:** Every search bar, selector, finder, calculator input, filter panel, destination picker, and AI-assisted discovery flow across the platform.  
**Languages:** English, Spanish, Vietnamese (EN/ES/VI).  
**Non-goal:** A visual-only search mockup, static sample dropdown, or AI answer that invents unavailable data.

## 1. Product requirement

Every search experience must behave as a complete, domain-aware workflow from input to a usable next action. It must be as thorough as the Global Visa & Immigration Intelligence experience: collect the right context, progressively narrow choices, validate constraints, query the best available data, explain the result, cite its source or partner, and offer a real next step.

A shared design system and reusable technical primitives should prevent every module from implementing incompatible search behavior. Domain-specific rules and data remain owned by the relevant module.

## 2. Mandatory A–Z search lifecycle

1. **Intent and context:** identify what the traveler is trying to accomplish; collect only fields that materially affect the result.
2. **Progressive selection:** broad-to-specific cascading choices (for example continent → country → city → airport; country → visa class → status → document conditions).
3. **Global discovery:** support worldwide coverage where the domain allows it, including country names, localized aliases, city names, airport IATA/ICAO codes, provider identifiers and common spelling variants.
4. **Smart query:** accept exact values, partial text, aliases, accents, common abbreviations and natural-language questions where appropriate.
5. **Constraint validation:** validate formats, dates, ranges, dependencies, eligibility, conflicting values, required fields and stale selections.
6. **Live data and provenance:** use approved APIs, maintained datasets, official sources or approved partner inventory. Show freshness and provenance. Do not label a static list as live.
7. **Result interpretation:** show matching options, relevant conditions, exclusions, price/availability or confidence only when supported by data.
8. **Decision explanation:** tell the traveler why a result matches, what conditions remain, and what is not known.
9. **Action path:** connect to a real provider/official application/booking/contact/save/share action. Do not fabricate links or claim that a booking/application was submitted.
10. **Recovery:** empty, loading, timeout, rate-limit, offline, partial-data and provider-unavailable states must be understandable and retryable.
11. **Accessibility:** keyboard operation, visible focus, labels, combobox/listbox semantics, screen-reader status announcements and touch-sized controls.
12. **Localization:** translate labels, validation, empty/error states, explanations and result metadata; preserve original legal/provider names where needed.
13. **Privacy and security:** request the minimum necessary personal data; never put passport/document numbers or secrets in URLs, analytics or logs; obtain consent before persistence.
14. **Responsive behavior:** usable at 320px width through desktop; dropdowns must not be clipped, hidden behind overlays or require hover.
15. **Observability:** measure search success, zero-result rate, provider failures, latency and action completion without collecting unnecessary sensitive input.
16. **Verification:** unit, integration, accessibility, browser, responsive, localization, API-contract and regression tests before release.

## 3. Shared search interaction contract

All search components should converge on a shared contract (implementation may be adapted to the existing codebase):

- `idle`: no query or selection.
- `typing`: user is editing the query; previous dependent selections are invalidated.
- `loading`: request is in flight; stale requests are cancelled or ignored.
- `results`: results are grouped and labeled with enough context to disambiguate.
- `selected`: stable canonical ID is stored, not just the display label.
- `empty`: no exact match; offer safe alternatives without silently selecting one.
- `partial`: some sources responded while others did not; disclose partial coverage.
- `error`: retry path and fallback instructions.
- `unverified`: information exists but is not approved for a definitive/legal conclusion.

Each selected entity should carry a canonical ID/code, display name, parent ID, locale/aliases, source/provenance, and update metadata where available. Dependent fields must reset when their parent changes.

## 4. Platform-wide search inventory and domain requirements

| Platform area | Search experience | Required progressive fields / intelligence | Result and next action |
|---|---|---|---|
| Flights | Origin, destination, dates, passengers, cabin | Country → city → airport; IATA/ICAO; one-way/round-trip/multi-city; passenger age/type; date and route validation | Live provider search with tracked affiliate handoff; no invented fare or availability |
| Hotels / stays | Destination and accommodation | Country → city/area → property; dates, guests, rooms, property type, amenities, accessibility, cancellation, occupancy | Verified partner inventory, total-price context and provider booking link |
| Car rental | Pickup/drop-off | Country → city → airport/station; location type; dates/times; driver age; vehicle, transmission, fuel, insurance and cross-border constraints | Provider offers and exact pickup terms |
| Airport transfers | Pickup/drop-off | Airport/terminal, hotel/address/landmark, city, date/time, passengers, luggage, child seats, vehicle class | Available transfer provider, pickup instructions and tracked booking link |
| Visa & immigration | Eligibility, existing documents, application routes, official sources | Passport nationality/type, residence, destination, purpose, travel date/stay, third-country visas/residence permits, issue/expiry, entry count/use, transit legs | Evidence-backed decision, conditions, official application route, fees, forms, office and verified processing estimate |
| eSIM / connectivity | Country or itinerary | Country/region → coverage zones; dates, data, validity, device compatibility, hotspot and network | Verified plan/provider, coverage caveats and purchase link |
| Travel insurance | Coverage search | Destination(s), residence, trip dates, traveler ages, activities, medical/pre-existing needs only when necessary, coverage limits and exclusions | Policy comparison with insurer source, exclusions and quote/buy link |
| Tours / activities / tickets | Experience discovery | Country → city → attraction/area; date, time, participants/ages, language, accessibility, category and cancellation | Live availability where supplied, inclusions/exclusions and official/partner ticket action |
| Destination discovery / global search | Natural-language destination query | Country/city/region, aliases, interests, season, budget, accessibility, travel constraints | Relevant destination/service pages with sources and direct next actions |
| Travel guides / handbook | Knowledge search | Topic, country, traveler profile, date relevance, language and guide type | Searchable guide with official sources, last verified date and linked live tool |
| Emergency assistance / safety | Local help search | Current destination, city/area, service category, urgency and language; location only with user consent | Emergency numbers and official nearby services; clear emergency disclaimer |
| Currency / budget / wallet | Conversion and planning | Currency/country, amount, date, trip duration, expense categories and budget constraints | Timestamped rates/estimates and transparent calculations |
| My Trips / itinerary | Saved trip and itinerary search | Trip, traveler, dates, destination, bookings, preferences and status | Edit/save/share/export action with account authorization |
| Partner / affiliate center | Partner and offer discovery | Service category, country/market, approval status, program, tracking source and integration health | Verified partner status, terms, tracking test and reporting |
| Traveler support / FAQ | Help and issue search | Topic, module, booking/provider, country and language | Grounded help article, escalation path and no false promise of provider-side action |

The inventory is a coverage checklist, not a claim that every listed provider or live inventory feed is already connected.

## 5. Domain-specific correctness rules

### 5.1 Flights and airport selectors
- The origin/destination picker must support country → airport drill-down and global airport lookup.
- Search by airport name, city, country, IATA and ICAO; display city, airport name, country and code.
- Changing country clears an airport selection that does not belong to it.
- Do not substitute a default airport/country without explicit user action.
- Distinguish airports from cities and multi-airport metro areas.
- A successful location geocoding result is not an airport record; use a real airport dataset/API for airport choices.

### 5.2 Visa and immigration
- A rule result must match the complete relevant profile and travel date, including passport nationality/type, residence, purpose, stay, transit and third-country document conditions.
- Visa category, status, entry count, issue/expiry dates and prior use are separate facts; do not infer one from another.
- Distinguish visa-free, eTA, eVisa, visa on arrival, visa required, conditional and not verified.
- Legal claims require reviewed official evidence with jurisdiction, topic, effective dates, verification date and a valid official URL.
- Search-engine results and AI summaries are discovery leads, never legal evidence by themselves.
- Application route, fee, form, office, appointment, interview, biometrics and processing time must each have their own evidence/source and verification state.
- Never infer that an embassy accepts third-country residents unless the relevant consular jurisdiction and eligibility are verified.

### 5.3 Commercial/affiliate services
- Separate search result from provider inventory and from booking confirmation.
- Show partner name, currency, inclusions, exclusions, fees and freshness where supplied.
- Track outbound clicks using approved affiliate identifiers; never claim a completed booking or guaranteed commission without provider confirmation.
- If an integration is not approved or live, label it clearly as unavailable/in progress and do not fabricate prices or availability.

## 6. Data and integration architecture

Prefer reusable services and domain adapters rather than one monolithic search endpoint:

- **Canonical reference data:** countries, regions, cities, airports, currencies, languages, time zones and common aliases with stable identifiers.
- **Domain adapters:** flights, stays, cars, transfers, visa rules, official sources, insurance, eSIM, activities and destination content.
- **Search orchestration:** normalize queries, validate filters, call the relevant adapters, apply timeouts/cancellation, deduplicate and rank only on explainable signals.
- **Provenance envelope:** source ID/name, source type, official/partner status, source URL, retrieved time, last verified time, effective dates and review status.
- **Localization layer:** stable message keys and locale dictionaries; do not hard-code user-facing strings inside domain logic.
- **Cache policy:** cache reference data longer; cache dynamic availability/prices/legal decisions according to source terms and freshness requirements. Never present stale data as current.
- **Admin review:** source registry, coverage gaps, candidate review, verification history, expiry/recheck scheduling and audit trail.
- **Privacy boundary:** minimize data, redact sensitive inputs and keep personal document data out of logs and third-party search queries unless strictly necessary and consented.

## 7. Result quality and trust labels

Use consistent, explicit states:
- **LIVE / CURRENT:** source responded and freshness is within its documented policy.
- **VERIFIED:** reviewed against the appropriate official/authorized source and applicable scope.
- **PARTIAL:** only some relevant data sources responded.
- **STALE:** source exists but is beyond its freshness policy.
- **UNVERIFIED:** discovered but not reviewed.
- **NOT AVAILABLE:** source/integration does not provide the requested data.
- **NOT YET VERIFIED:** insufficient evidence for a safe conclusion.

Do not use a single generic green “success” badge for all of these states. Each state must explain what it means.

## 8. Release acceptance criteria

A search module is complete only when all applicable checks pass:

- [ ] User can reach a valid result through the complete intended flow, not just type into a field.
- [ ] Parent/child selections and reset behavior are correct.
- [ ] Canonical IDs and domain validation are correct.
- [ ] Global coverage boundaries are documented; no false claim of worldwide completeness.
- [ ] Live data is distinguished from cached, static, partial and unavailable data.
- [ ] Result source, freshness and action links are shown where applicable.
- [ ] No fabricated price, availability, legal rule, fee, office, processing time or booking state.
- [ ] Empty/error/offline/timeout/rate-limit states are tested.
- [ ] EN/ES/VI strings and content are checked.
- [ ] Keyboard and screen-reader flows are checked.
- [ ] Browser tests cover 320px, 360px, 390px, tablet, laptop and desktop.
- [ ] Regression tests cover existing working search and affiliate flows.
- [ ] Diff reviewed; security/privacy checks passed.
- [ ] Production deployment and production smoke test confirmed before calling it live.

A module may be marked **implemented** while its data coverage is still **partial**. Report code, tests, deployment, live integration and verified data coverage as separate statuses.

## 9. Implementation order

Work sequentially; do not start a new module merely because its UI is present.

1. **Search foundation audit:** inventory every search/input/filter in HTML/JS and map it to a domain adapter, data source, validation and test.
2. **Shared reference data and selectors:** countries, airports, cities, aliases, canonical IDs, accessible cascading selectors.
3. **Step 5.1 Visa & Immigration:** complete the profile workflow, verified rule coverage, official application routes, embassy/VAC directories and source monitoring. Keep Step 6 paused until acceptance criteria are met.
4. **Flights and destination search:** repair airport origin/destination drill-down and ensure Aviasales/other provider handoffs retain tracking.
5. **Hotels, car rental and transfers:** full location/date/guest/vehicle/pickup constraints and partner inventory.
6. **Connectivity, insurance, tours and tickets:** domain-specific eligibility and offer details.
7. **Global Search, handbook and destination discovery:** natural-language search across indexed platform content with grounded links.
8. **Tools, My Trips, support and partner search:** contextual finders, saved records and account-safe actions.
9. **Platform-wide regression:** cross-module, language, responsive, accessibility, performance, security and production checks.

## 10. Required progress reporting

For every module, report:
- What was inspected and which files/endpoints are involved.
- What was implemented (with PR/commit link).
- Which tests ran and exact pass/fail status.
- Whether it is deployed to production.
- Which real APIs/partners are live versus placeholders.
- What data is verified, partial, stale or missing.
- Remaining blockers and the next concrete task.

Do not say “complete”, “global coverage”, “live”, or “verified” unless the relevant acceptance evidence exists.
