# FLYSMARTGLOBAL — Implementation Roadmap
Updated: 2026-12-22

## Product boundary
FLYSMARTGLOBAL is a travel discovery, comparison, trip-organization and affiliate-referral platform. Providers remain the contracting party for bookings, payments, changes, cancellations, refunds, identity checks and regulated services. FSG must not receive, pool, hold, route, exchange, transmit, custody, lend, stake or settle customer funds or crypto.

## Delivery sequence and gates

### Phase 1 — Trust, Safety & Privacy Center
- Publish EN/ES/VI draft pages.
- Add homepage/footer links and verify language navigation.
- Complete legal-entity details, contact channel, effective date, cookie notice, privacy rights, retention schedule and controller/processor disclosures with qualified counsel.
- Add a real abuse/security reporting channel before claiming reports are monitored.

### Phase 2 — Social sharing
- Keep sharing user-initiated only.
- Allow public destination URL/title/text only; never include PNR, booking references, passport/ID, payment details, live GPS or private contacts.
- No social passwords, scraping, auto-posting or access to contact lists.
- Explain that third-party platforms have independent privacy policies and FSG cannot control their processing.
- Test share URLs on mobile and desktop; use noopener/noreferrer and minimize referrer leakage.

### Phase 3 — Destination Discovery
- Keep manual destination entry unless a provider-supported API makes flight destination data available.
- Use approved tracking URLs only; distinguish category links from destination deep links.
- Do not fabricate prices, rankings, availability, ratings or Airbnb commissions.
- Integrate provider feeds/APIs only after written approval, data rights and attribution terms.

### Phase 4 — Accounts and roles
- Implement registration/login with a trusted identity provider or securely maintained auth service.
- Enforce server-side authorization for user/admin roles; never trust client-side role flags.
- Add email verification, recovery, rate limits, session expiry, MFA where available, audit events and account deletion/export workflow.
- Admin access must be least-privilege and separately protected.

### Phase 5 — My Trips and Travel Organizer
- Persist itinerary metadata and provider booking references only when necessary and with access controls.
- Encrypt sensitive fields, restrict access, define retention and support deletion.
- Budgets/expenses are user-entered organizer records, not stored value or a payment account.
- Provider owns booking/payment/refund truth; show timestamps and source.

### Phase 6 — Partner and affiliate operations
- Store provider legal entity, approved countries/products, approval status, official tracking URL, attribution terms, commission contract, reporting method, last verification date and owner.
- No fabricated commission rates or earnings.
- Import reports/postbacks only after provider authorization and secret configuration.
- Admin dashboard must show real records and clear empty states.

### Phase 7 — Database, admin and observability
- Review D1 schema and migrations before applying.
- Back up production data, apply migrations in order, verify rollback/recovery.
- Server-side validation, prepared queries, least-privilege bindings, secrets in Cloudflare/GitHub settings only.
- Audit logs, error monitoring, abuse controls and privacy-aware retention.

### Phase 8 — Rewards and crypto decision gate
- Keep any rewards feature as a non-transferable, non-purchasable promotional benefit with no cash redemption or external exchange, subject to counsel.
- No token issuance, custody, exchange, transfer, staking, yield or customer funds.
- Any external self-custody wallet connection must be read-only initially; never request/store seed phrases or private keys.
- Require written jurisdiction-specific legal analysis, licensed partner review where relevant, independent security audit and executive go/no-go approval before enabling anything.

### Phase 9 — Quality assurance and release
- Test EN/ES/VI, responsive layouts, keyboard access, screen readers, external links, affiliate attribution and all forms.
- Regression-test Aviasales widget and existing affiliate URLs.
- Run static checks, dependency/security scans, API authorization tests and privacy review.
- Deploy to preview first; obtain owner approval before production merge/deploy.
- Verify Cloudflare Pages deployment and live behavior after release.

## Current status at roadmap creation
- PR #7: affiliate hub / travel tools / English SEO pages; open and unmerged.
- PR #9: destination discovery / ES+VI SEO pages / social sharing; open and unmerged, based on PR #7 feature branch.
- PR #8: wallet/rewards/crypto architecture documentation; open and unmerged.
- PR #4: nearby GPS map search; open and unmerged.
- This PR adds the initial Trust, Safety & Privacy Center pages and roadmap. It does not merge or deploy anything.
- The Trust Center text is a draft, not a final legal policy. Contact/reporting channel, real privacy implementation, account controls and operational procedures must be completed before production claims.
