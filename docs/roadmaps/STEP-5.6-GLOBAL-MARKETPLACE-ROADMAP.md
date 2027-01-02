# Step 5.6 — Global Marketplace & Merchant Financial Infrastructure

**Status:** Roadmap / architecture proposal only  
**Target repository:** `tinakhoi/flysmartglobal`  
**Branch:** `docs/step-5-6-marketplace-roadmap`  
**Release rule:** This document does not authorize production deployment, production migrations, paid services, live payment processing, or movement/holding of customer or merchant funds.

## 1. Objective and sequencing

Step 5.6 adds a unified, country-configurable marketplace and merchant-finance capability to FLYSMARTGLOBAL. It must reuse the platform's existing identity, authorization, API gateway, database conventions, localization, audit, notification, and deployment foundations. It must not become a parallel application or duplicate shared services.

The current owner-approved program sequence is:

1. **5.0 — FLYSMART TRAVEL SAFE:** offline travel packs, map/search/routing foundations and approved open-data distribution.
2. **5.7A — Shared Platform Architecture Audit:** verify the common API, identity, data, localization, observability and migration contracts.
3. **5.3 — Admin Security & RBAC:** finish privileged-role boundaries, MFA/step-up controls, tenant isolation and audit evidence.
4. **5.1 — Global Visa & Immigration Intelligence:** complete official-source capture, provenance, human verification, visa rules/routes and OAG entitlement checks.
5. **5.4 — Universal 15-Language System:** preserve EN/ES/VI and complete real translated content, routing, RTL and locale-aware formatting. Free providers first; no paid translation provider without explicit approval.
6. **5.2 — AI Translator & Visual Travel Assistant:** complete text, voice, offline, camera/visual and real-device acceptance.
7. **5.5 — Unified Homepage & User Experience:** complete the mobile-first homepage, navigation, Explore directory and AI assistant.
8. **5.6 — Global Marketplace & Merchant Financial Infrastructure:** implement the modules in this document.
9. **5.7B — Final Platform Integration & Acceptance:** perform the final cross-module, security, migration, backup/restore and production-readiness checks.

The sequence is a priority order, not permission to mark earlier steps complete. Each step requires its own reviewed diff, green CI, relevant staging/browser/API evidence, and explicit release approval.

The sequence is a priority order, not permission to mark earlier steps complete. Each step requires its own reviewed diff, green CI, relevant staging/browser/API evidence, and explicit release approval.

## 1A. Current feature-branch implementation status (2027-01-02)

This is a branch-level implementation record, not a release acceptance declaration.

- **5.6.1 registration/review foundation:** merchant business, membership, application, branch, document-metadata and store-profile schema; tenant-scoped registration/list/detail/branch APIs; application submit/review state machine; Super Admin final decisions; compare-and-set protection against concurrent submission/review. Automated Worker tests cover server-side authorization and transition behavior.
- **5.6.1 private document upload remains blocked:** the current Worker configuration has no approved private R2 bucket binding and no malware-scanning/quarantine service is provisioned. The API does not accept document bytes or mark metadata as `clean`. Do not bypass this gate by inserting document metadata manually or treating an uploaded filename as evidence. Approval remains fail-closed until private storage, scanning/quarantine, access logging and retention/deletion controls are provisioned and tested.
- **5.6.2 AI/OCR and official registry verification remains blocked:** no approved document-byte pipeline or verified country registry adapter is available. Keep the decision human-reviewed; AI must never approve a merchant or driver automatically.
- **5.6.3 catalog/store foundation:** candidate migration `0046_merchant_catalog_inventory.sql` adds products, variants, branch inventory, store hours and service areas with tenant-boundary constraints. Worker APIs cover draft product/variant management, inventory, store profile, weekly hours and service-area declarations. Public discovery is read-only and requires approved business/store/branch/product states plus authorized publication.
- **5.6.4 cart/order foundation:** candidate migration `0047_marketplace_orders.sql` adds customer carts, single-merchant pickup orders, item snapshots, idempotency keys and append-only order events. Merchant fulfillment transitions are server-enforced. The initial flow explicitly does not collect, hold, split, convert or transfer customer funds; customers pay merchants directly under the approved merchant arrangement.
- **5.6.5 driver/delivery remains unimplemented:** no driver can be activated or assigned until driver identity/document verification, delivery order states, customer/driver location consent and short-lived tracking controls are implemented and tested. Do not invent delivery ETAs or use continuous background tracking.
- **5.6.6 commission foundation implemented:** migration `0048_merchant_commission_finance.sql` adds direct merchant payment confirmation, effective-dated commission agreements, immutable calculations/events and adjustment records. Worker routes enforce finance-member access and Super Admin agreement activation. Calculations support percentage, fixed and combined models, integer minor-unit rounding, min/max bounds and a manual-review state when a fee exceeds the eligible order base. There is no default commission rate, and FLYSMARTGLOBAL does not process customer funds.
- **Current automated evidence:** latest recorded feature-branch CI passed Worker regression tests (232/232), the full 44-migration SQLite/D1 smoke, site validation, responsive browser smoke, exact Cloudflare Pages Preview, Pages Advanced Mode, AI Chat/API bridge and 15-locale Preview routing. A2 Preview authentication was skipped by its branch-specific condition, not failed. This does not prove secure document upload, real payment processing, live merchant operations or Production readiness.
- **Still open:** public store media upload, driver/delivery tracking, merchant statements/invoices, double-entry ledger and reconciliation, sandbox/live payment adapters, reviews/complaints, central marketplace reporting and final merchant end-to-end acceptance. Tax treatment is not calculated; no tax invoice may be issued until jurisdiction-specific tax configuration is reviewed.
- **Integration note (migration collision identified 2027-01-02):** this feature branch currently carries five merchant migrations: `0045_marketplace_business_foundation.sql`, `0046_merchant_catalog_inventory.sql`, `0047_marketplace_orders.sql`, `0048_merchant_commission_finance.sql`, and `0049_merchant_statements_invoices.sql`. The integrated platform branch already assigns `0041`–`0046` to legal-source indexes and encrypted Traveler Profile/AI-sharing consent, including `0045_traveler_profiles_encrypted.sql` and `0046_traveler_profile_ai_sharing_consent.sql`. Do not combine these files under their current names. On the unified integration branch, preserve the existing `0041`–`0046` sequence and renumber the five merchant migrations, in dependency order, to `0047`–`0051`; update every migration reference and rerun the complete ordered D1/SQLite migration smoke before any remote apply. This renumbering must happen once on the integrated branch, not by overwriting another module's migration.
- **Release state:** this remains a draft feature branch. No production migration, paid provider, live payment, R2 upload acceptance, tax invoice issuance or Production deployment is authorized by this status record.

## 2. Core business decisions and non-negotiable boundaries

### Initial commercial flow

- Customers pay merchants directly using the merchant's own approved payment arrangements.
- FLYSMARTGLOBAL calculates commission only on eligible completed order value under the merchant's effective agreement.
- FLYSMARTGLOBAL issues merchant commission statements and invoices separately.
- Initial invoice settlement supports bank transfer and authorized manual payment recording.
- Online invoice-payment links may be added in provider sandbox first.
- Payment integrations remain **Sandbox/Test Mode** until the legal entity, corporate bank account, provider underwriting and production permissions are confirmed.
- No customer checkout funds are routed through, held by, converted by, or split by FLYSMARTGLOBAL in the initial release.
- Connected accounts, split settlement, commission deduction at checkout and seller payouts are future capabilities, feature-flagged off until legal, contractual and provider approval.

### Trust and approval boundaries

- AI may OCR, compare, score anomalies and recommend next actions; it must never set a business, owner, license, driver or review to verified by itself.
- Official registry checks require an authorized API or documented official source. No API or legal access means manual review, not an inferred pass.
- Human approval is mandatory for business activation and material verification decisions.
- Sponsored placement, registration, payment of fees or advertising never means verified.
- Public store pages show only approved public fields and approved media.
- Review moderation must preserve legitimate negative feedback and separate reviews from complaints/refunds.
- Financial records are append-only/reversal-based; historical ledger entries cannot be silently overwritten.

## 3. Unified architecture

### Reuse existing platform services

- Existing account/session identity and account recovery.
- One API gateway and shared authorization middleware.
- Existing D1 database/migration discipline and Cloudflare R2 private object storage where provisioned.
- Shared locale middleware and translation catalog.
- Existing audit/event and notification infrastructure where suitable.
- Existing deployment pipeline, environment separation and observability.

### Proposed bounded domains

1. **Merchant Identity & Organization** — legal entity, owners, representatives, merchant accounts and staff membership.
2. **Business Verification** — application workflow, private documents, OCR results, official-source evidence, risk flags and human decisions.
3. **Store & Branch Catalog** — public profile, categories, hours, locations, services and branch-level state.
4. **Catalog & Inventory** — products, variants, prices, stock, availability and branch-specific catalog.
5. **Orders** — cart/checkout intent, order state machine, merchant fulfillment and delivery handoff.
6. **Driver & Delivery** — store-owned driver membership, qualification checks, availability, assignment, consent-based tracking and ETA.
7. **Reviews & Complaints** — verified-purchase eligibility, review/photo, merchant response, moderation, complaint and dispute case.
8. **Commission & Billing** — effective-dated agreements, eligible base calculation, statements, invoices, credit notes and reminders.
9. **Financial Ledger & Reconciliation** — immutable journal entries, payment receipts, allocations, balances and reconciliation exceptions.
10. **Payment Adapter Layer** — provider-neutral interface, sandbox sessions, webhook verification and future live adapters.
11. **Central Administration** — owner controls, queues, reporting, country configuration, RBAC and audit.

Use modular monolith boundaries initially unless measured scale justifies independent services. Avoid premature microservices and duplicated databases. Domain modules communicate through explicit service interfaces and durable domain events/outbox records.

### Provider-neutral payment interface

Define an adapter contract for capabilities such as payment intent/session creation, invoice payment links, status lookup, refunds (sandbox initially), webhook verification, supported countries/currencies/methods and reconciliation. Each provider declares capabilities; the platform must not display unsupported payment methods or assume marketplace/split support. Keep provider credentials server-side in environment secrets. Never store raw card data.

## 4. Work packages and roadmap

### 5.6.1 — Merchant registration, organization and branches

- Registration account and draft/submission workflow.
- Legal name, display name, registration number, country, entity type, contacts, address, category, operating hours, website/social links and branch count.
- Private business-document upload with file type/size limits, malware scanning, checksums, access logs, retention and deletion.
- Multi-branch records with independent address/GPS, hours, service area and verification/operating status.
- Statuses: Draft, Submitted, Documents Required, Under Review, Additional Information Required, Approved, Rejected, Suspended, Expired.
- Public profiles only from approved/published data.

**Gate:** owner isolation, branch isolation, secure upload scan, required-field validation and admin queue tests pass.

### 5.6.2 — AI-assisted business verification and human approval

- OCR and structured extraction for business certificates, tax records, operating permits and authorized representative documents.
- Store extracted fields, confidence, source file hash, page/region evidence and model/provider version.
- Detect expiry, duplicates, mismatches, suspicious edits/QR codes and inconsistent issuing authorities as review flags.
- Query official registries only where authorized API/access exists; otherwise set Manual Review Required.
- AI outcomes: Recommend Approval, More Documents Required, Potential Fraud, Recommend Rejection, Unable to Verify, Manual Review Required.
- Mandatory human queue and decision controls: Approve, Reject, Request More Information, Escalate to Manager.
- Owner/Super Admin retains final authority; staff permissions are narrowly scoped.
- Append-only decision audit with reviewer, reason, timestamp, evidence and previous/new status.

**Gate:** demonstrate an authentic-looking but mismatched document, expired document, unavailable registry, manual review, owner approval/rejection, and staff permission denial. AI cannot set Verified.

### 5.6.3 — Store profile, catalog and branch operations

- Public store page: approved name/logo/cover, description, location/map, contact, hours, products/services, delivery and payment options, approved photos, ratings and verification labels.
- Store dashboard: profile, staff, branches, products, variants, options, prices, inventory, availability, promotions and reports.
- Category taxonomy editable by authorized admins.
- Branch-level product availability, hours, delivery areas, staff access and reporting.

**Gate:** unpublished/unverified records never appear publicly; merchant A cannot read or edit merchant B's records.

### 5.6.4 — Customer discovery, cart, orders and fulfillment

- Search by text, category, city/address and opt-in GPS; distance filters only when coordinates and consent are available.
- Cart and checkout intent; clearly disclose that initial customer payment is directly to merchant.
- Order lifecycle with server-enforced transitions and timestamped history.
- Merchant accept/reject, preparation, ready-for-pickup and cancellation policy.
- Customer, merchant and admin notifications; idempotent order creation and duplicate protection.

**Gate:** end-to-end test order, duplicate submit, unauthorized transition, cancellation and notification delivery in staging.

### 5.6.5 — Store-owned drivers and delivery

- Store invites/adds drivers; driver profile and relationship to store.
- Country-configured identity/license/vehicle/insurance/permit requirements; sensitive identity data minimized and retained only as required.
- Verification is human/official-source gated where necessary.
- Availability states, manual assignment, suggested eligible drivers, reassignment and assignment history.
- Consent-based location tracking only during active delivery; minimize precision, access and retention.
- Delivery fee rules by country/region/vehicle; route/ETA provider adapter; stale ETA must be marked and recalculated when new data is available.
- Incident reporting and admin suspension.

**Gate:** unqualified driver cannot accept assignment; consent denial stops tracking; ETA updates and audit trail verified.

### 5.6.6 — Merchant commission engine

- Effective-dated rules by country, category, merchant, product/service category and individual contract.
- Percentage and fixed-fee models, minimum/maximum and eligible line-item rules.
- Separate merchandise/service subtotal, discounts, delivery, service fee, tips, taxes, refunds and provider fees.
- Exclude cancelled orders; calculate only when order meets configured completion and eligibility conditions.
- Partial/full refund produces adjustment/reversal, never silent mutation or duplicate commission.
- Versioned calculation snapshots preserve the rule and inputs used at calculation time.
- Owner-authorized changes and audit.

**Gate:** reproducible test vectors for two merchants with different rates, discounts, cancelled order, partial refund and idempotent reprocessing.

### 5.6.7 — Merchant statements, invoice and billing

- Monthly/periodic commission statements and draft invoices with unique references and order-level breakdown.
- Invoice issuer/legal entity fields configurable; do not hardcode Mexico or Vietnam as incorporation jurisdiction.
- Distinguish commercial statements/draft invoices from legally issued tax invoices.
- Statuses: Draft, Issued, Sent, Unpaid, Partially Paid, Paid, Overdue, Disputed, Cancelled, Credited.
- Merchant-only billing portal; bank-transfer instructions/reference, authorized manual receipt entry, partial payment allocation and reminders.
- Credit notes and invoice corrections for refunds/commission adjustments.
- Tax invoice behavior enabled only after jurisdiction-specific legal review and entity configuration.

**Gate:** draft generation, merchant isolation, partial payment, overdue reminder, credit note and duplicate-billing prevention.

### 5.6.8 — Financial ledger and reconciliation

- Append-only double-entry journal design with balanced postings per currency; corrections through reversal/adjustment entries.
- Unique journal and external reference IDs; link order, commission calculation, statement, invoice, receipt, refund and reconciliation.
- Track receivable, collected, outstanding, disputed and credited amounts separately.
- Do not label GMV or gross order value as platform revenue.
- Reconcile internal invoices/receipts with provider sandbox events or authorized bank-payment records; exceptions go to a review queue.
- Exportable daily/monthly/quarterly/annual reports with immutable audit trail.

**Gate:** MXN 500 example reconciles with separately stated commission base, merchant amount and excluded fees; partial refund and partial invoice payment leave correct outstanding balance; duplicate webhook/receipt cannot double-post.

### 5.6.9 — Sandbox payment integration

- Provider research matrix for Stripe, PayPal, Mercado Pago and other jurisdiction-appropriate providers.
- Evaluate legal-entity eligibility, supported merchant/seller countries, currencies, methods, invoice links, refunds, webhook and marketplace capability from official provider documentation.
- Build provider adapters and sandbox only; no live account required for initial development.
- Verify webhook signatures server-side; idempotency, retries, event replay protection, status synchronization and reconciliation.
- Live activation is a separate gated project after incorporation, bank account, underwriting, legal review and owner approval.

**Gate:** sandbox success/failure, webhook signature rejection, duplicate event, refund simulation, invoice status sync and credential secrecy.

### 5.6.10 — Ratings, reviews, complaints and moderation

- One eligible official store review per completed qualifying order under configurable policy.
- Verified Purchase label requires matching customer/order/store, valid payment or service confirmation and completed status.
- Category-specific rating dimensions; original-language review preserved; machine translation clearly labeled.
- Photo upload via private scanning pipeline then approved publication.
- Store response with history.
- AI flags spam, duplication, suspicious patterns, abusive content, personal data and unrelated reviews; human moderator decides.
- Negative legitimate reviews are not automatically removed.
- Complaints/refunds/disputes are separate case records linked by order ID; no review deletion prerequisite for refund.

**Gate:** cancelled order cannot review, duplicate review rejected, 1-star valid review remains, suspicious review enters moderation, complaint resolves independently.

### 5.6.11 — Central Owner Admin, country configuration and reporting

- Role model: Owner/Super Admin, Verification Manager, Store Management, Finance Admin, Support, Review Moderator.
- Fine-grained permissions, MFA for privileged roles, step-up checks for financial/verification actions.
- Queues for applications, documents, stores, drivers, orders, payments, invoices, reviews, complaints and reconciliation.
- Country configuration for categories, verification rules, currencies, tax, commission, payment availability, driver/legal rules, refunds, privacy and review policy.
- Owner reporting: GMV, commission earned, invoices issued, cash collected, receivables, refunds, disputes, merchant/store/category/country breakdowns.
- Audit every sensitive action with actor, reason, timestamp, entity, old/new state and correlation ID.

**Gate:** role matrix, denied-access tests, audit completeness, export authorization and country configuration tests.

### 5.6.12 — QA, release and handover

- Automated unit, integration, migration, authorization, webhook, idempotency and browser tests.
- Staging end-to-end acceptance with seeded sandbox data; never use real funds.
- Responsive/mobile, accessibility, performance, backup/restore, security and retention tests.
- Runbook, architecture diagrams, schema/API documentation, provider matrix, environment variable names (no secret values), incident and recovery instructions.
- Source repository and account ownership/access handover as contracted.
- Production launch only after explicit acceptance, legal/provider approvals and separate release authorization.

## 5. Proposed database domains (logical schema)

Use UUID/ULID primary keys, UTC timestamps, ISO country/currency codes, foreign keys, unique constraints, tenant-scoped authorization and migration-managed schema. Store money as integer minor units or fixed-precision decimal with explicit currency; never use floating-point arithmetic for financial amounts.

| Domain | Core tables (indicative) |
|---|---|
| Identity & tenancy | `businesses`, `business_members`, `business_roles`, `business_representatives` |
| Registration & verification | `business_applications`, `business_documents`, `document_extractions`, `verification_checks`, `verification_evidence`, `verification_decisions` |
| Branch & catalog | `store_branches`, `business_categories`, `store_profiles`, `store_hours`, `products`, `product_variants`, `branch_inventory`, `service_areas` |
| Orders & delivery | `carts`, `orders`, `order_items`, `order_events`, `drivers`, `driver_documents`, `driver_assignments`, `delivery_events`, `location_consents` |
| Commission & billing | `commission_agreements`, `commission_rules`, `commission_calculations`, `commission_adjustments`, `merchant_statements`, `merchant_invoices`, `invoice_lines`, `credit_notes`, `invoice_payments` |
| Ledger & payment | `ledger_accounts`, `ledger_journals`, `ledger_entries`, `payment_provider_configs`, `payment_sessions`, `payment_events`, `refund_records`, `reconciliation_runs`, `reconciliation_items` |
| Trust & support | `reviews`, `review_photos`, `review_responses`, `moderation_cases`, `complaints`, `disputes`, `support_events` |
| Platform controls | `country_configs`, `notification_outbox`, `audit_events`, `retention_policies`, `feature_flags` |

This is a logical proposal, not an instruction to create every table in one migration. Before implementation, inspect existing migrations and reuse or extend existing entities. Use additive, reversible migrations and test the full migration chain in isolated SQLite before staging.

## 6. Security, privacy and compliance plan

- Private object storage; short-lived signed downloads; strict owner/admin authorization; malware scanning before acceptance; content-type and size validation; file hashes; access logs.
- Encrypt data in transit and at rest using platform-managed controls; secrets only in server-side secret storage.
- MFA/step-up authentication for Owner/Super Admin and privileged finance/verification operations.
- Least-privilege RBAC, tenant isolation, CSRF/origin protection, rate limiting, audit trails and secure session revocation.
- Data minimization for owner/driver identity documents, GPS and emergency contacts; jurisdiction-specific retention, deletion and legal holds.
- GPS opt-in and active-delivery-only use; no continuous background tracking by default.
- Payment card data handled by provider-hosted/tokenized flows; never store PAN/CVV.
- Country-by-country legal review for marketplace role, agency/merchant-of-record model, consumer refunds, tax invoices, privacy, employment/contractor and delivery rules.
- No representation that a KYB check, AI score or provider onboarding guarantees legal compliance.

## 7. Delivery timeline (planning estimate)

Assuming one experienced full-stack team, existing platform foundations remain usable, provider sandbox accounts are available where needed, and work is delivered in gated increments:

| Workstream | Indicative duration |
|---|---:|
| Architecture audit, schema mapping, threat model | 1–2 weeks |
| Merchant registration, branches, secure documents | 3–5 weeks |
| AI-assisted verification and human queue | 3–5 weeks |
| Store profile, catalog and dashboard | 4–6 weeks |
| Customer order and merchant fulfillment | 4–6 weeks |
| Driver and delivery workflows | 3–5 weeks |
| Commission, invoice, ledger and reconciliation | 5–7 weeks |
| Sandbox payment adapters | 2–4 weeks |
| Reviews, complaints and moderation | 3–4 weeks |
| Central admin, country config, reporting | 3–5 weeks |
| Integrated QA, security, staging and handover | 3–5 weeks |

Workstreams can overlap after shared foundations, but the integrated program should be planned as approximately **5–8 months** rather than adding every row sequentially. This is an estimate, not a supplier quote or guaranteed deadline. A fixed price requires a code audit, existing feature reuse assessment, provider/country scope and signed acceptance criteria.

## 8. Quotation structure (quote required from developer)

Separate one-time build fees from recurring operating costs. Obtain written quotes for:

1. Merchant registration and branch management.
2. AI OCR/document analysis.
3. Official registry and KYB integrations (per country/provider).
4. Human verification queue and admin controls.
5. Store profile, catalog and merchant dashboard.
6. Orders, fulfillment and customer discovery.
7. Driver registration, verification, assignment, GPS and ETA.
8. Commission engine.
9. Merchant statements, invoice and credit-note system.
10. Ledger, financial reports and reconciliation.
11. Sandbox payment adapter(s), separately per provider.
12. Reviews, moderation, complaints and disputes.
13. Central admin, RBAC, country configuration and audit.
14. Security/privacy engineering and penetration testing.
15. QA, deployment, documentation, training and handover.

Recurring cost schedule must list, per provider: pricing basis, included quota, overage, country availability, contract minimum, tax, cancellation terms and whether a paid plan is required. Explicitly separate:
- Cloudflare Pages/Workers/D1/R2 usage and backups.
- OCR/AI usage.
- KYB/registry checks per case.
- Email/SMS/push.
- Maps/geocoding/routing.
- Payment processing and invoice-payment fees.
- Monitoring, security scanning and support/maintenance.

No paid provider, subscription, plan upgrade or usage commitment may be activated without owner approval naming provider, cost, limits and reason.

## 9. Acceptance evidence standard

Every test case must include: Test Case ID, environment/build SHA, preconditions, scenario, expected result, actual result, PASS/FAIL/BLOCKED, evidence link/screenshot/log/correlation ID, tester and notes.

Minimum end-to-end scenario:
1. Merchant creates account, submits application and private documents.
2. OCR extracts data; mismatch/expiry is flagged; unavailable registry routes to manual review.
3. Authorized Owner reviews original evidence and approves; staff without permission is denied.
4. Approved store creates branch, products and hours; unapproved store remains hidden.
5. Customer creates order; merchant accepts and completes it.
6. Eligible commission is calculated from the effective agreement and written once to the ledger.
7. Draft statement/invoice is generated; merchant sees only its own billing data.
8. Bank transfer is recorded by authorized finance staff; partial payment updates outstanding balance.
9. Sandbox payment event is signature-verified and duplicate delivery is idempotent.
10. Driver assignment and delivery events update order history and ETA.
11. Completed eligible order enables one verified-purchase review; store responds.
12. Complaint/refund is processed independently; commission adjustment/credit note and ledger reversal reconcile.
13. Owner dashboard totals distinguish GMV, commission generated, invoiced, collected and outstanding.
14. All privileged changes are audited; backup/restore and retention/deletion tests pass.

A UI-only result is never a PASS for a backend, database, payment, webhook, security or authorization requirement.

## 10. Release gates and current project sequencing

- Keep Step 5.6 on its own feature/documentation branch until its design is reviewed.
- Do not mix its schema or UI changes into the Steps 5.1–5.5 consolidation candidate.
- Return to Step 5.1 and resolve the existing candidate's stated blockers before accepting the 5.1–5.5 sequence.
- No production migration, production deployment, paid AI/KYB service, live payment, or provider secret mutation without separate explicit approval.
- Merge only after required CI is green, diff and migration review pass, staging evidence is attached, and the owner approves.
- A successful Pages preview is not proof that Worker APIs, D1, R2, provider webhooks or real devices work.

## 11. Open decisions before implementation

- Initial launch countries and first business categories.
- Legal entity jurisdiction and invoice issuer details (remain configurable until decided).
- Whether stores will collect customer payments directly through their own provider accounts or use another legally approved flow.
- First sandbox provider based on target-country and entity eligibility.
- OCR/KYB provider and permitted data retention.
- Document scanner and private R2 provisioning.
- Delivery map/routing provider and location-retention policy.
- Tax/accounting treatment for commission statements and invoices.
- Review eligibility window and refund/chargeback treatment.
- Operational SLA, support hours and maintenance period.

**Owner control:** FLYSMARTGLOBAL Owner/Super Admin retains final approval for business verification, financial adjustments, provider activation, country policy changes and production release.
