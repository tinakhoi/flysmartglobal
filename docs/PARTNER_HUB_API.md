# FLYSMARTGLOBAL Partner Hub — API and Operations

Status: feature-branch backend foundation. Not production-enabled until migrations, secrets, UI, and acceptance tests are completed.

## Architecture
Cloudflare Pages Functions route /api/partners/* and /api/go/* to worker/src/partner-hub.js. Data is stored in the existing Cloudflare D1 database. Existing Aviasales and affiliate routes are not modified.

Traveler opens an approved listing -> GET /api/go/{listingId} persists a unique click ID and redirects -> partner reports a booking through a signed postback or Tier A/B report import -> conversion is matched to the original partner click -> pending commission is appended to the immutable ledger -> admin reviews disputes/reconciliation and records payment evidence.

## Partner tiers
- Tier A: approved API postback integration; signed events and transaction deduplication.
- Tier B: approved periodic report imports; rows without a matching click remain unverified.
- Tier C: redirect/click tracking only. No booking or commission claim is made.
- A postback is attributed only when partner, listing and click match. Clicks are never treated as bookings.

## Implemented API routes
Partner account: POST /api/partners/register; GET /api/partners/me; GET /api/partners/dashboard.
Listings/referrals: POST and GET /api/partners/listings; GET /api/go/{listingId}.
Conversions: POST /api/partners/postback; GET /api/partners/conversions; GET /api/partners/commissions; POST /api/partners/reports/import; POST /api/partners/disputes.
Admin: GET /api/admin/partners; POST /api/admin/partners/{id}/approve; POST /api/admin/partners/{id}/status; POST /api/admin/partners/{id}/tier; POST /api/admin/partners/{id}/commission; POST /api/admin/partners/credential/rotate; GET /api/admin/partners/listings; POST /api/admin/listings/{id}/status; GET /api/admin/partners/reconciliation; POST /api/admin/partners/commission-adjustment; POST /api/admin/partners/payment-record; POST /api/admin/partners/payments/{id}/confirm; GET /api/admin/partners/disputes; POST /api/admin/partners/disputes/{id}/resolve.

## Signed Tier A postback
After admin approves a partner and assigns Tier A, admin rotates its postback credential. The secret is displayed once; send it through a secure channel, never in a URL.

Headers: X-FSG-Partner, X-FSG-Timestamp, X-FSG-Nonce, X-FSG-Signature.
1. Raw body is the exact UTF-8 JSON bytes sent.
2. Timestamp is Unix seconds or milliseconds and must be within five minutes.
3. Nonce is a unique random string of at least 12 characters.
4. secretHash = base64url(SHA-256(UTF8(partnerSecret))).
5. derivedKey = base64url(HMAC-SHA256(UTF8(PARTNER_POSTBACK_ROOT), UTF8(secretHash))).
6. signature = base64url(HMAC-SHA256(UTF8(derivedKey), UTF8(timestamp + '.' + nonce + '.' + rawBody))).

Example JSON body:
    {
      "eventType": "booked",
      "transactionId": "partner-order-unique-id",
      "clickId": "click-id-returned-in-the-redirect-query",
      "orderValueMinor": 12500,
      "currency": "USD",
      "occurredAt": "2026-12-23T12:00:00Z"
    }

Redirect sends click_id in the query string. Partner must preserve and return it. Event types: booked, cancelled, refunded, disputed. Duplicate transaction IDs are idempotent; duplicate nonces are rejected.

Required Worker secret: PARTNER_POSTBACK_ROOT (strong random secret, set only in Cloudflare Worker secrets). Existing SESSION_SECRET remains required.

## Money, reserves and legal boundaries
All values are integer minor units plus ISO currency. Commission accrual is bookkeeping only. No partner funds are held, escrowed, seized, transferred or paid by this API. Payment becomes confirmed only after an administrator checks actual external payment evidence. Reserves/deposits require signed contract terms and legal review; no automatic reserve collection is implemented.

Partner agreements, tax documents, identity checks, privacy notices, and country-specific licensing require legal/compliance review before real merchant onboarding. This code is not legal advice.

## Current limitations / not yet complete
- This branch provides backend endpoints and schema foundations; polished Partner/Admin UI, full CSV/XLSX parser and exports, statement generation, scheduled monthly close, invoice generation, reserve/deposit lifecycle, automated fraud scoring, and end-to-end acceptance suite remain to be built. The UI is a foundation, not a completed merchant-ready console.
- Tier A credentials are provisioned by an administrator. Partner self-service credential management is not exposed.
- No automatic bank payout or custody.
- Affiliate network conversion reporting is possible only when the network exposes supported postbacks/reports and the account is approved.
- Existing FSG affiliate click events remain separate from direct partner conversions.
- Apply D1 migration 0010 only after review and backup. Do not deploy until Worker secret, Pages route behavior, migration, and end-to-end tests are verified.

## Database
Migration: worker/migrations/0010_partner_hub.sql.
Tables: partners, partner_members, partner_listings, partner_clicks, partner_conversions, partner_conversion_events, partner_commission_rules, partner_commission_ledger, partner_statements, partner_payments, partner_disputes, partner_api_nonces, partner_audit_logs.

## Referral destination and commission reversal safeguards
- Partner website and listing destinations must be HTTPS, must not contain embedded credentials, and reject localhost, local/internal hostnames and literal IP addresses before approval/redirect.
- Cancellation and refund events append no more than one reversal entry per conversion. A unique partial D1 index protects the append-only commission ledger against duplicate reversal events; a later refund after cancellation must not reverse the same accrual a second time.

- Public catalogue ordering first prefers exact and partial destination matches, then uses the sponsored flag as a labelled tie-breaker; commission rate never affects organic ranking.

## Partner onboarding controls (migration 0012)
- Partner registration explicitly accepts the current Partner Agreement and Partner Standards version; version and timestamp are persisted.
- Admin approval is blocked until partner contact email has a verified timestamp and agreement evidence is present.
- Registration receipt email uses Resend only when RESEND_API_KEY and FSG_PARTNER_FROM_EMAIL are configured. The UI reports whether the provider accepted the send request; this is not proof of inbox delivery.
- Email verification tokens, AI-assisted review and legal-entity/document verification remain separate capabilities and are not represented as active by this change.

- Partner email verification uses a cryptographically random, single-use token stored only as a SHA-256 digest, expiring after 24 hours. A successful verification records email_verified_at; approval remains a separate manual action.
- Registration sends a verification link and receipt through Resend when configured. Admin approval notification is also attempted after approval. Provider acceptance is not proof of delivery.
- Automated screening uses basic deterministic flags and, only when a Cloudflare Workers AI binding is present, an AI-assisted summary. It is advisory only; it cannot approve/reject a partner or certify legal identity. Missing AI binding or model errors are visibly treated as manual-review-required.
