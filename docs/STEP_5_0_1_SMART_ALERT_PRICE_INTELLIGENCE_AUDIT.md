# Step 5.0.1 — Smart Alert & AI Price Intelligence Architecture Audit

**Audit date:** 2027-01-01  
**Audited revision:** `docs/step-5-0-travel-safe-architecture-audit` at `69c288761b42f41cc4b69292ab067ffdbee48d10`  
**Integration branch:** `feat/step-5-0-1-smart-alert-price-intelligence-audit`  
**Status:** Architecture audit completed; feature implementation is intentionally gated until the audit boundary and real-data prerequisites are satisfied.

## 1. Executive decision

Extend the existing FLYSMARTGLOBAL Cloudflare Worker + D1 + account/session architecture. Do not create another user system, a second backend, or two independent AI products.

Target one shared **FLYSMART AI Price Intelligence Engine** with two domain-specific analyzers:

- **Flight Pricing Model** — flight-specific feature extraction, comparable-fare grouping, price-quality checks and evaluation.
- **Hotel Pricing Model** — hotel/room-specific feature extraction, total-stay price normalization, availability/policy checks and evaluation.

The shared engine owns common observation contracts, provenance, data-quality gates, model registry, evaluation, confidence calibration, deal-score policy, decision audit trail and alert event interface. Domain analyzers must not mix incomparable flight and hotel records.

**No predictive AI, predictive Deal Score, or “best time to book” claim is approved for implementation until real, legally usable provider observations and sufficient historical coverage exist.** Until then, implement only deterministic data capture, alert lifecycle and transparent rule-based matching against verified current provider results. A deterministic match is not an AI prediction.

## 2. Existing architecture inventory

### 2.1 Identity, API and persistence — reuse

- Existing identity is in the D1 `users` and `sessions` tables; API requests use the existing signed session cookie and authenticated user object.
- The Worker entry point is `worker/src/index.js`; the D1 binding is `DB` in `worker/wrangler.toml`.
- Existing migration sequence currently reaches `0041_travel_safe_source_license_registry.sql` on the audited branch.
- Existing ownership pattern uses `user_id` foreign keys and account-scoped queries. New alert records must follow this exact boundary.
- Existing `audit_logs` can record security-sensitive lifecycle changes. Reuse it rather than introducing a separate account audit store.

### 2.2 Existing flight pricing and alert capabilities

- Browser module: `flight-price-alerts.js`.
- Worker domain module: `worker/src/price-alerts.js`.
- API routes in `worker/src/index.js`: `GET/POST /api/flight-price-alerts` and `DELETE /api/flight-price-alerts/:id`.
- D1 schema: `worker/migrations/0012_flight_price_alerts.sql`.
- Current alert fields are limited to origin/destination IATA, travel month, currency, market and target price.
- Creation requires explicit email consent, caps active alerts at 10 per user and new alerts at 20 per day, and expires alerts after 30 days.
- The scheduled worker polls Travelpayouts/Aviasales month-matrix data in batches (up to 20 due alerts per run), with a five-hour per-alert polling interval. It accepts only records marked `show_to_affiliates=true` and `actual=true`, stores the last observed fare/date, and sends one email when a fare meets the target.
- The current UI supports create/list/cancel and EN/ES/VI copy. It does not support full trip criteria, pause/resume, edit, price history, deal history, push/in-app/email preference management, last-minute inventory verification or return dates/passengers/cabin/stop constraints.
- The existing price source is cached partner fare data, not guaranteed live inventory or a final bookable quote. This limitation is already disclosed in the UI and email.

### 2.3 Existing flight status notifications — do not duplicate

- `worker/src/flightbyte-trip-watches.js` and related webhook modules manage FlightByte flight-status subscriptions, event retries and in-app notifications.
- D1 migration `0034_flightbyte_trip_watches.sql` creates `flightbyte_trip_watches` and `flightbyte_notifications`.
- API routes include `GET /api/flight-notifications`, read-state updates, and trip-scoped flight-watch create/list/cancel routes.
- This is a **flight operations/status event** stream, not a fare/price-alert engine. Preserve it and integrate its notification presentation later through a shared notification abstraction; do not repurpose its tables for hotel or price history.

### 2.4 Scheduling and delivery

- Cloudflare Worker has existing cron triggers: `*/5 * * * *`, `*/15 * * * *`, and `7,22,37,52 * * * *`.
- Existing scheduled handler runs `runFlightPriceAlerts` in the fallback/default invocation alongside other scheduled tasks. The five-minute and fifteen-minute branches return early and do not execute that fallback bundle.
- Email is currently sent through Resend when `RESEND_API_KEY` and `RESEND_FROM` exist.
- No shared end-user notification-preferences or generic notification-delivery ledger was identified in the audited paths. FlightByte in-app notifications are specific to FlightByte events.
- No Web Push subscription lifecycle, APNs/FCM delivery service, or SMS/WhatsApp provider integration was identified. SMS/WhatsApp remain future provider adapters, not current capabilities.

### 2.5 Hotel and accommodation data

- `docs/AFFILIATE_GROWTH_AND_PRICE_DATA.md` records Agoda, Booking.com, Hotels.com and Trip.com as partner-integration/application opportunities; it explicitly says no FSG-specific tracked hotel URL is active yet.
- No hotel price search adapter, verified room-availability API, hotel price history table, hotel alert endpoint, or hotel price provider credentials were identified in the audited repository paths.
- Therefore current architecture cannot verify a hotel room's live availability, final total including taxes/fees, cancellation policy or bookability. No Hotel Smart Alert should be represented as active until a provider integration supplies these facts.

### 2.6 AI infrastructure — not a price model

- The Worker has a Cloudflare Workers AI binding used by travel intelligence, translation and visual assistance.
- These capabilities do not constitute a trained or evaluated flight/hotel pricing model.
- No verified price-observation dataset, feature pipeline, model registry, forecast backtest, forecast-error report, confidence calibration or prediction release gate was identified.
- Reusing the existing AI binding is not permission to generate price forecasts from sparse/cached fare data.

## 3. Duplication and architecture risks to avoid

1. Creating a second user/account/authentication service.
2. Creating separate alert schedulers and notification centers for flights and hotels.
3. Creating two standalone AI engines with duplicate history, evaluation and confidence code.
4. Treating FlightByte trip-status subscriptions as price alerts.
5. Treating affiliate click/search data, cached month-matrix estimates, or partner referral links as confirmed live inventory.
6. Generating synthetic prices or simulated bookings to populate historical price data.
7. Running per-alert provider polling without provider quotas, deduplication, batching, freshness and cost controls.
8. Publishing “Excellent Deal” or 0–100 scores without comparable observations and a documented scoring policy.
9. Claiming last-minute availability based on schedules or cached fare records. A schedule is not seat inventory; a cached price is not a guaranteed bookable quote.
10. Adding a paid hotel/flight data provider without first presenting exact provider, commercial-use rights, costs, quotas, coverage and reason for explicit owner approval.

## 4. Target integrated architecture

```
Existing FSG Account / Session / Consent
                 |
        Smart Alert API
                 |
     Shared Alert Lifecycle Service
      /                         \
Flight Alert Rules          Hotel Alert Rules
      |                         |
Flight Data Adapter         Hotel Data Adapter
      \                         /
       Verified Price Observation Store
                    |
       Shared Price Intelligence Engine
          /                         \
 Flight Pricing Model         Hotel Pricing Model
          \                         /
    Evaluation + Calibration + Release Gate
                    |
       Verified Match / Qualified Forecast
                    |
           Shared Notification Engine
          /             |              \
      In-App           Email       Web Push adapter
                                  (APNs/FCM as needed)
                    |
          Shared Smart Alert Center
```

### Responsibilities

- **Provider adapters:** fetch and normalize only provider-returned data; retain provider, product/API method, currency, query parameters, observation time, provider timestamp, freshness, terms/rights metadata and raw-response hash. Store raw payloads only where provider terms permit.
- **Price observation store:** append-only observations with source and query provenance; distinguish search estimate, cached quote, live revalidated quote, and confirmed bookable result.
- **Shared alert lifecycle:** create, list, get, edit, pause, resume, cancel/delete, expiry, per-user limits, consent and idempotency.
- **Domain alert rules:** evaluate flight-specific and hotel-specific constraints without conflating schemas.
- **Shared notification engine:** durable outbox, channel preferences, retry policy, provider idempotency, dedupe key, delivery status and audit trail.
- **Shared intelligence engine:** common evaluation framework, with separate flight and hotel feature pipelines and model artifacts.
- **Smart Alert Center:** one account-owned UI/API view across alert types, notification history, price observations and delivered deals.

## 5. Proposed data boundaries (not yet migrations)

Use the existing D1 database and user identity. Proposed tables are conceptual pending a schema review:

- `smart_alerts`: common identity, owner, domain, status, consent, expiry and lifecycle timestamps.
- `flight_alert_criteria`: route, domestic/international classification, departure/return dates, passengers, cabin, max total budget, stops, price-drop and last-minute windows.
- `hotel_alert_criteria`: destination, stay dates, guests, rooms, budget basis, category, amenities, refundability and last-minute windows.
- `price_observations`: domain, provider, product/itinerary/room identifiers, query fingerprint, quoted total, currency, taxes/fees breakdown, availability status, cancellation conditions, observed/fetched timestamps, freshness and provenance.
- `price_observation_history`: append-only history or partitioned equivalent if justified by volume and retention policy.
- `alert_matches`: exact observation and criteria version that triggered a match; final revalidation state; no invented deal records.
- `notification_preferences`: per-account channel opt-ins and verified destination state.
- `notification_outbox`: durable channel delivery attempts, deduplication key, retries and final status.
- `price_model_registry`, `price_model_evaluations`, `price_forecasts`: only introduced when real-data volume and model evaluation design justify them.

Avoid premature table proliferation: first confirm data-provider contracts, retention rights, expected query volume, and D1 query/write budgets. Use normalized UTC timestamps and provider-native currency amounts with explicit currency codes. Keep sensitive traveler search criteria account-scoped and never expose another user's alert or history.

## 6. Product rules and alert semantics

### Flight Smart Alert

The future criteria model must support origin/destination airport or city, domestic/international, departure/optional return date, passengers, cabin, maximum total budget, direct/connecting preference, price-drop threshold and last-minute windows (30–14d, 14–7d, 7–3d, 72–24h, 24–3h).

Last-minute alerts must be suppressed unless a provider confirms a currently bookable offer and the remaining time is sufficient for purchase and required check-in procedures. Flight schedule/status data alone cannot establish seat inventory or ticket availability.

### Hotel Smart Alert

The future criteria model must support destination, check-in/out, guests, rooms, budget, category, amenities, refundable/non-refundable and watch windows (7d, 3d, 24h, 12h, 6h, 3h).

A hotel match must be based on a provider's currently available room/offer and display the **total stay price**, taxes/mandatory fees, currency, occupancy, room type, cancellation/refund conditions and quote expiry. If the provider cannot return one of these material fields, the alert must disclose the limitation or suppress the match; do not claim final price/availability.

### Shared Smart Alert Center

One account-scoped center should provide list/create/edit/pause/resume/delete, price history, received deals, notification preferences and delivery status. Existing FlightByte operational notifications can be surfaced in the same center through a separate event category without changing their source-of-truth tables.

## 7. AI release gates — mandatory

### Phase 0: source/data readiness (before model development)

For each provider, document commercial-use permission, permitted storage/history, redistribution limits, API method, geographic coverage, quota/rate limits, freshness semantics, availability semantics, price/tax/fee semantics and exact cost. Owner approval is required for any paid provider.

Capture real provider observations with stable query fingerprints and provenance. Do not manufacture or backfill historical prices. Record gaps and provider outages.

### Phase 1: deterministic matching (before predictive AI)

Implement exact criteria matching, price-drop detection against actual stored observations, deduplication and explicit provider revalidation. Keep predictions and Deal Score disabled. A current verified match can trigger an alert without an AI forecast.

### Phase 2: offline model evaluation

Only after sufficient real observations exist, evaluate simple baselines first, then candidate models. Use time-ordered train/validation/test splits and prevent leakage across repeated observations of the same query/itinerary/stay. Report sample count, geography/market coverage, forecast horizon, baseline, MAE, WAPE or sMAPE as appropriate, calibration error, prediction interval coverage and segment-level performance. Flight and hotel metrics must be reported separately.

Define acceptance thresholds before model selection. Suggested governance defaults (to be confirmed using dataset characteristics, not assumed to be passed): compare against a seasonal/last-observed baseline; require at least 10% relative error improvement on a held-out temporal test set; require stable performance across major markets and forecast horizons; publish calibrated uncertainty intervals; automatically disable forecasts when freshness, coverage or error thresholds fail. Do not use a single universal threshold across flight and hotel prices.

### Phase 3: guarded release

Only show forecasts for supported segments where the latest rolling evaluation passes. Every forecast must show generated time, source observation window, provider coverage, forecast horizon, confidence/uncertainty and an explicit “estimate, not guarantee” notice. If data is sparse, stale, out-of-distribution or model quality fails, return `insufficient_data` / `model_quality_gate_failed` and do not display a prediction.

Deal Score bands requested by the owner may be retained as product labels, but score generation remains disabled until an auditable, domain-specific scoring policy has sufficient comparable data. A score must include its reference cohort and observation window. Do not equate a forecast confidence percentage with probability of price decrease unless calibrated against observed outcomes.

## 8. Recommended implementation sequence

1. Complete and review this architecture audit; resolve provider rights, data contracts and shared notification boundaries.
2. Add provider-readiness inventory and health reporting. Hotel provider must remain `not_configured` until approved credentials/contracts and a real test quote are verified.
3. Design the unified alert contract and D1 migration using existing `users`, `sessions`, `audit_logs` and Worker auth.
4. Refactor the current flight alert path behind a compatibility adapter; preserve existing API/UI behavior until migration is verified.
5. Add shared lifecycle and notification outbox; integrate existing FlightByte notifications as a separate event source.
6. Add flight criteria and deterministic price-drop / last-minute rules only to the extent supported by actual provider fields and quotas.
7. Add hotel provider adapter only after commercial rights and live availability/total-price fields are confirmed.
8. Add Smart Alert Center and account notification preferences. Web Push requires explicit permission/subscription lifecycle and platform tests; email reuses configured Resend. SMS/WhatsApp remain out of scope until provider/cost approval.
9. Accumulate real observations and measure coverage/freshness.
10. Develop/evaluate the shared intelligence engine only after the data gate passes; use two specialized model pipelines.
11. Release prediction and Deal Score behind quality gates; otherwise leave them disabled with a clear reason.

## 9. Acceptance checklist for Step 5.0.1

- [x] Audit current account/auth, Worker/D1, flight alert, FlightByte notifications, provider and scheduler architecture.
- [x] Identify duplicate systems to preserve or avoid.
- [x] Define one shared price-intelligence engine with two domain analyzers.
- [x] Define no-AI-before-real-data and measured-error release gates.
- [x] Identify current provider-data limitations and missing hotel capabilities.
- [ ] Owner reviews and accepts the architecture boundary.
- [ ] Provider legal/commercial rights and exact costs/quotas verified.
- [ ] Real hotel availability + total price provider verified.
- [ ] Unified schema/API contract reviewed before migrations.
- [ ] Implementation, migration, regression tests, scheduled-job tests and notification end-to-end tests pass.
- [ ] Forecast evaluation thresholds pass on a held-out real dataset before enabling predictions.

## 10. Explicit current status

**Step 5.0.1 is NOT implemented or production-ready.** This branch contains the architecture audit only. No hotel alerts, unified notification center, price-history ingestion, predictive model, Deal Score, push delivery or new paid provider has been enabled. The existing flight price alert remains limited to its documented cached-fare behavior.

The branch is based on the current Step 5.0 PR head so the new work is integrated with the ongoing project change set. Do not merge or deploy either branch without the owner's explicit approval.
