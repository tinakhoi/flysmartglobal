# FLYSMARTGLOBAL Partner Portal

## Route and languages

- Portal: `/partner/` (private workflow; `noindex,nofollow`).
- Languages: English, Spanish and Vietnamese.
- Homepage Partner Hub remains the public application entry point and links applicants to the portal when an account is required.

## Partner journey

1. Create an account or sign in at `/partner/`.
2. Submit a business application with country, city, address, category and an authorized contact.
3. The Worker associates the application with the authenticated user ID. Anonymous applications are rejected.
4. An administrator reviews the application and records approval, rejection or an in-review state.
5. Only after approval can the account create a business profile.
6. Partner edits to a profile or new service submissions return the business to pending review.
7. An administrator independently checks source evidence, verification state, business identity and location before publication.
8. Only approved services on a published, source-verified business can appear in public Marketplace discovery.

## Ownership and moderation controls

- Dashboard application queries are scoped by `applicant_user_id`.
- Business profile reads and writes are scoped by `created_by_user_id`.
- Cookie-authenticated `POST`, `PUT`, `PATCH` and `DELETE` requests require an allowed `Origin`; requests with a session cookie but no `Origin` are rejected.
- Shared JSON request parsing rejects payloads larger than 1 MiB. Support Center attachment requests use their own stricter route-specific limits.
- A unique database index prevents more than one business profile from being linked to the same partner application.
- A partner cannot set `verification_status`, `listing_status`, or administrator approval fields.
- Partner profile edits set the business back to `listing_status='pending'` and `verification_status='pending_review'`.
- Partner-created services begin in `pending`; a published service cannot be deleted by the partner.
- Public Marketplace search continues to require `listing_status='published'` and `verification_status IN ('verified','data_provider_listed')`.
- Partner-provided email addresses are not made public by default. Phone and website contact entries are public in the initial profile flow; the partner should only submit details they are authorized to publish.

## Staging database

Migration `0016_partner_dashboard.sql` adds `businesses.partner_application_id`, a unique partial index for application-to-business linkage, and an owner lookup index.

Apply migrations `0001`–`0017` to a dedicated staging D1 database in numeric order. Do not apply to production during development. Validate account registration, owner isolation (including attempts to read or edit another partner's records), application approval, profile creation, profile resubmission, service submission and public listing moderation in staging. Also verify that an authenticated mutation without an `Origin` header is rejected, a disallowed `Origin` is rejected, an allowed same-origin mutation succeeds, and JSON payloads above 1 MiB are rejected.

## Current account-security limitations

Registration and sign-in use PBKDF2 password hashing, secure session cookies, IP-scoped rate limits, email verification and password reset. MFA/passkeys, partner organization invitations, role-based multi-user partner teams, and secure license/document uploads are not implemented. Migration `0017_account_security_tokens.sql` adds hashed, single-use, expiring verification/reset tokens; existing pre-migration accounts remain verified. Configure `FSG_AUTH_FROM_EMAIL` and complete the staging email acceptance tests in [ACCOUNT_SECURITY_SETUP.md](ACCOUNT_SECURITY_SETUP.md) before opening public onboarding. Do not collect identity documents, bank details, payment credentials or passports in free-text fields. These limitations must be addressed before broad public onboarding.

## No fabricated listings or revenue

Partner applications and profiles are not proof that a business is licensed, verified, a contracted affiliate partner, or commercially active. Do not display partner revenue, bookings, commissions, ratings, prices or availability unless they come from verified provider data or recorded approved affiliate events.
