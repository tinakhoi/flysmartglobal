# FLYSMARTGLOBAL — Platform Policies & Compliance Baseline
Version 1.0 · 23 December 2026 · Internal implementation and counsel-review draft

> **Release gate:** This is a product/legal baseline, not a legal opinion. Do not treat it as final or claim regulatory clearance until the legal operator, registered address, privacy contact, actual data inventory, retention schedule, target jurisdictions and contracts have been completed and reviewed by qualified counsel. The public page intentionally identifies these missing items rather than inventing them.

## 1. Operating model and non-negotiable boundaries

FLYSMARTGLOBAL (FSG) is intended to operate as a technology, search, comparison and referral platform. A third-party provider remains the seller/service provider and contracts directly with the customer.

- Customer selects an offer on FSG, reviews the provider's terms, and is handed off to the provider's own HTTPS checkout or authorized PSP.
- Provider receives customer funds directly. FSG must not receive, pool, hold, escrow, custody, transfer or refund customer booking funds.
- FSG does not collect card PAN, CVV, bank credentials or payment passwords.
- Provider is responsible for booking acceptance, service fulfilment, ticket/voucher issuance, taxes/invoices where applicable, cancellation, refund, chargeback, customer support, safety and permits.
- FSG earns disclosed affiliate/referral commission where contractually agreed.
- Do not call FSG a travel agent, seller, merchant of record, insurer, carrier, payment intermediary or booking operator unless counsel has assessed and the business has deliberately obtained all required permissions.
- Disclaimers do not override actual conduct or mandatory consumer law.

## 2. Search, offer and AI controls

Every offer should carry, where available: provider identity, source type (direct/affiliate/network), currency, total price or clear exclusions, taxes/fees status, availability timestamp, terms URL, cancellation/refund summary, destination/jurisdiction, sponsored status and freshness status.

- Distinguish live quote, cached indicative price, partner-supplied data and unverified content.
- Never invent prices, inventory, ratings, booking confirmation or provider approval.
- Label sponsored placements and commercial relationships clearly. Commission rate alone must not determine organic relevance.
- AI may discover, compare, summarize, translate and prepare hand-off. It may not autonomously accept terms, submit orders, or authorize payment. Require a clear user confirmation before any binding hand-off action.
- AI output is informational, not legal, immigration, medical, insurance or financial advice. Link official sources for regulated/high-stakes topics and show last-checked/effective dates.
- Preserve all existing approved affiliate URLs and attribution IDs. Do not imply an affiliate program is approved when it is pending.

## 3. Conversion and commission integrity

A click, redirect, checkout open or user assertion is not a booking, paid transaction or earned commission.

Partner tiers:
- Tier A: authenticated server-to-server API/postback with HMAC, timestamp freshness, nonce/replay protection, idempotency, click/partner/listing/transaction matching and event lifecycle.
- Tier B: periodic partner/network reports. Unmatched or weakly evidenced rows remain unverified pending reconciliation.
- Tier C: click-only. FSG can report referrals/clicks, but must not claim booking conversions or guaranteed commission.

Commission states must be evidence-based: Tracked → Pending → On Hold / Approved → Payable → Paid, with Cancelled, Refunded and Disputed as appropriate. Reversals are immutable adjustment entries; do not overwrite historical ledger rows. Paid requires human-reviewed evidence of actual payment to FSG. Partner payouts and reserves require signed schedules, documented terms, tax/accounting review and appropriate payment arrangements. No custody or automated payout is enabled by this policy.

## 4. Partner onboarding gate

Before public listing:
1. Verify legal business name, registration evidence, beneficial/authorized representative as risk-based and lawful, business contact and country.
2. Verify ownership/authority for service, website and booking URL; require HTTPS and reject deceptive redirects.
3. Obtain category-specific licences/insurance/permits where required; exclude restricted or unlawful services.
4. Obtain signed Partner Agreement, commission schedule, attribution specification, cancellation/refund policy, customer support details, privacy/data terms and acceptable-use commitments.
5. Require accurate service description, price, currency, tax/fee treatment, availability, restrictions, location and last-updated timestamp.
6. Test checkout hand-off and postback/report import in sandbox; never represent Tier C as conversion tracking.
7. Assign partner tier and permitted categories; record reviewer, evidence, approval date and next review date.
8. Recheck periodically and upon complaints, incidents, stale data, ownership changes or regulatory changes.

Partner must keep all listing information accurate, fulfil its own service, collect payment itself, handle customer support/refunds and promptly report material incidents. FSG may suspend stale, unsafe, unlawful or misleading listings.

## 5. Privacy and security requirements

- Identify the actual data controller/operator, address, privacy contact and applicable jurisdictions.
- Maintain a data map covering account, session, search, click attribution, analytics, support, partner reports, safety/location features and legal-monitoring features.
- Apply purpose limitation, minimization, transparency, valid legal basis/consent, accuracy, retention limitation, access control and accountability.
- Do not collect sensitive data unless necessary, lawful and separately explained. Avoid passport, card/CVV and bank credentials for referral/search.
- Separate essential session cookies from analytics/advertising. Gate non-essential tracking behind consent where required; provide withdrawal controls.
- Execute processor agreements and data-sharing/controller arrangements as appropriate. Assess international transfers, subprocessors and cloud services.
- Define per-category retention periods and deletion/anonymization workflows. Avoid indefinite retention.
- Security baseline: TLS, secure HttpOnly/SameSite cookies, CSRF protection, rate limits, password hashing, least privilege, secret rotation, HMAC verification, audit logs, backup/restore tests and incident response.
- Document incident triage and notification deadlines under each applicable law. Notify authorities and affected people where legally required.
- Provide access/correction/deletion/objection/consent withdrawal request channels and response workflow.
- For Mexico, adapt the notice and processes to the Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP), applicable regulations and current official guidance, including ARCO rights, privacy notice, processor obligations, transfers, security and breach obligations.

## 6. Consumer transparency and complaints

Before hand-off, show provider identity, total price/currency and known exclusions, taxes/fees, key restrictions, cancellation/refund terms, availability freshness, and that checkout is on a third-party site. Make affiliate disclosure conspicuous. Provide a working FSG contact channel for platform issues and a direct provider support link for bookings. Do not promise that FSG can cancel or refund a provider transaction.

Maintain complaint categories, response ownership, escalation, safety incident process, provider suspension triggers and evidence retention. Mandatory consumer rights cannot be waived by policy.

## 7. Legal / launch gates

Do not launch partner onboarding or claim full compliance until all are complete:
- [ ] Legal operator name, legal form, registration/tax identity and registered address confirmed.
- [ ] Mexico counsel reviews corporate, consumer, tourism/intermediary, e-commerce, advertising and financial-regulatory characterization.
- [ ] Counsel checks the current consolidated laws and any newly enacted digital economy/payment legislation applicable on launch date; do not rely on an old summary.
- [ ] Target-country and category matrix completed (travel, lodging, tours, car rental, transfers, insurance, eSIM, immigration/legal information).
- [ ] Privacy notice populated with real data flows, legal bases, processors, transfer destinations, contact, retention and ARCO/other rights process.
- [ ] Cookie/consent inventory and controls tested.
- [ ] Partner agreement and per-partner commercial schedule signed.
- [ ] Processor/data-sharing agreements executed where required.
- [ ] Licences, insurance and provider identity checks completed.
- [ ] Customer support, complaints, refunds-routing and security incident playbooks tested.
- [ ] No customer money custody, wallet deposits, escrow, token redemption or automated payouts without separate legal/licensing review and approved providers.
- [ ] Production tests verify affiliate attribution, postback signatures, replay/idempotency, ledger reversals, tenant isolation, admin controls and data deletion.
- [ ] Public site footer links to the current Terms, Privacy and Affiliate disclosure and displays an effective date.

## 8. Suggested contract allocation (must be counsel-reviewed)

Partner is solely responsible for its service, price/inventory accuracy, legal permissions, checkout/payment processing, tax/invoice duties, customer contract, fulfilment, cancellation/refunds, customer support and claims arising from its service. Partner must indemnify FSG only to the extent agreed in a valid contract and permitted by law. FSG remains responsible for its own platform, security, privacy and legal duties. Do not use blanket clauses purporting to waive non-waivable consumer or statutory rights.

## 9. Public policy page

The customer-facing policy page is `/policies/`. It contains Terms of Use, Privacy Notice, Affiliate Disclosure and Partner Standards. English is the full legal text; the language selector currently translates the page introduction, while full Spanish and Vietnamese legal translations remain a publication task. Do not represent translations as legally reviewed until checked by qualified translators/counsel.

## 10. Required owner decisions before publication

Fill the placeholders in `/policies/index.html`:
- [LEGAL OPERATOR NAME, REGISTERED ADDRESS, PRIVACY CONTACT EMAIL]
- Support contact and complaint escalation route
- Actual retention schedule and analytics/cookie vendors
- Governing law / dispute forum after counsel review
- Data protection contact and ARCO request procedure
- Partner legal entity and contract signatory details

This file is an operational baseline; it does not itself make FSG compliant or eliminate legal risk.

## 11. Flight-planning functions and notification configuration

The Smart Trip Planner now has a structured multi-stop editor. Stops are kept in traveler order and passed into the existing AI itinerary request as a route string. This is itinerary assistance only; it does not create multi-city flight tickets or reserve multiple segments.

The flexible-date finder calls `GET /api/flights/price-calendar`, backed by the Travelpayouts Aviasales cached month-matrix endpoint. Results are sorted by the lowest returned cached fare. They are not live quotes, and the provider checkout remains authoritative. The endpoint returns a configuration error until `TRAVELPAYOUTS_API_TOKEN` is set as a Cloudflare Worker secret.

Price alerts:
- Migration: `worker/migrations/0011_flight_price_alerts.sql`.
- Authenticated endpoints: `GET/POST /api/flights/price-alerts` and `DELETE /api/flights/price-alerts/:id`.
- Alert records are private to the signed-in user; target prices are stored in integer minor units.
- The Worker scheduled handler checks eligible alerts every six hours using cached partner fare data.
- Email delivery uses Resend and requires Worker secrets/vars `RESEND_API_KEY` and `FSG_ALERT_FROM_EMAIL`.
- `TRAVELPAYOUTS_API_TOKEN`, `RESEND_API_KEY` and a verified sender address must be configured before monitoring and email notifications can operate. Until configured, the UI must explicitly say alerts are saved but automated monitoring or email is not active.
- Alert messages must say cached fares are indicative and not a live quote or booking confirmation.
- Alerts do not buy tickets, hold fares, or guarantee price availability.

Production remains unchanged while this branch is reviewed. Before enabling alerts in production, apply migration 0011 to the production D1 database and deploy the matching Worker code together; do not deploy only one side of the schema/API change. Configure secrets through Cloudflare dashboard/CLI without committing their values.


## 12. Travelpayouts Data API authentication and price-alert currency handling
- The month-matrix requests for both the public fare calendar and scheduled price alerts send the affiliate API token in the `x-access-token` request header, not in the URL query string. This avoids exposing credentials in URL logs and follows the current Travelpayouts API documentation.
- The month-matrix query includes only documented route, month, currency and affiliate-visibility parameters; the unsupported market parameter is not sent. Scheduled checks rotate by oldest/never-checked alert and process a bounded batch per cron run so newer accounts are not permanently starved. The API response is accepted from its documented `data` array (with a defensive `prices` fallback); provider-declared failures are treated as errors, not as a genuine no-fare result.
- Price-alert values remain stored as integer minor units. VND is zero-decimal and is not divided by 100; other supported currencies use two decimal places. Email amounts are formatted with `Intl.NumberFormat` and the selected ISO currency.
- Re-test with a real Travelpayouts token in Cloudflare before enabling user-facing fare data or scheduled notifications. Never place API tokens in source code or browser JavaScript.

- Price-alert creation is capped at 20 active alerts per account and a partial unique index prevents duplicate active alerts for the same account/route/month/currency. The UI explains the limit in EN/ES/VI.

## Contact & Customer Support Center
- Public page: /contact/ (Cloudflare Pages static route). Browser submits only to same-origin /api/support/tickets through the existing Pages Functions API bridge.
- Ticket records and conversation history are stored in D1 by migration 0013_support_center.sql. Ticket IDs use FSM-YYYY-000001 numbering. Attachments are limited to PDF/JPG/PNG/WEBP/TXT and 2 MB each, stored as private D1 blobs, and can only be downloaded by an authenticated administrator.
- Public submission includes server-side validation, privacy-consent enforcement, honeypot field, per-IP hourly rate limit using a hashed IP-derived key, and a warning/rejection for payment credentials. Do not ask customers for passwords, card numbers, CVV or banking credentials.
- Admin Support Dashboard: /admin-support/; requires an existing admin/super_admin session. Admins can filter tickets, inspect messages/attachments, set status/priority and email replies. Ticket endpoints are protected by the API's authenticated role check.
- Configure secrets/vars on the Cloudflare Pages project and the standalone API Worker as applicable: FSG_SUPPORT_ADMIN_EMAIL (private notification recipient), RESEND_API_KEY, and FSG_SUPPORT_FROM_EMAIL (verified Resend sender). Never put the recipient address or credentials in browser code or public vars. Use the private secret value supplied by the operator. Customer ticket creation remains available if email is not configured, but the dashboard records email delivery state and the UI must not claim email was delivered.
- Email provider status 'accepted' means Resend accepted the API request; it is not proof of final inbox delivery. Monitor provider delivery/bounce events separately.
- Migration 0013 must be applied to the same D1 database bound to Pages Functions and the API Worker before enabling the new API in production. Configure the same bindings/secrets in both runtimes if both serve /api.
- Retention, deletion and access procedures for support records and attachments must be confirmed against the final privacy notice and applicable law before production launch.

### Contact Center hardening and release checks
- Public Contact Us supports EN/ES/VI UI text and category-specific booking, complaint and partnership details. Verify the translated wording with native reviewers before publication; machine-assisted translations are not legal translations.
- The ticket endpoint allowlists detail fields, validates business website schemes and date formats, checks submitted attachment signatures against PDF/JPEG/PNG/WEBP/TXT types, enforces a 2 MB decoded file limit, and stores the ticket/message/attachment in a D1 batch.
- Customer confirmation and internal notification statuses are stored independently. The browser reports provider acceptance separately from internal notification failure; provider acceptance is not proof of inbox delivery.
- Rate limiting uses a one-way hash of the connecting IP in the existing auth_attempts table. The public API never returns the configured support-recipient address.
- Before release, test with a real but controlled customer mailbox and an internal test mailbox, verify Resend sender-domain authentication, inspect delivery/bounce events, test unauthorized dashboard access, test malformed/oversized/mime-mismatched attachments, and confirm the D1 migration on a staging database.
- Do not send real customer tickets during testing. Do not use real customer data in staging. Establish a retention/deletion schedule and access audit process before public launch.
