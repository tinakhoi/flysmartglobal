# FLYSMARTGLOBAL Contact Center — deployment and email setup

## Implemented in the development branch

- Public contact form at /contact/ in English, Spanish and Vietnamese.
- Ticket creation, unique ticket references, optional validated attachments, and D1 persistence.
- Admin-only inbox at /admin-support/ with ticket status/priority management and email replies.
- Worker email delivery through Resend with a fail-closed daily application quota.
- Customer confirmation and internal support notification status are returned separately; the form never claims email was sent unless Resend accepted it.

## Required Cloudflare Worker configuration

Set these as Worker secrets/variables in the intended **staging** environment first:

- `RESEND_API_KEY` — Resend API key stored as a secret.
- `FSG_SUPPORT_ADMIN_EMAIL` — private destination address for internal ticket notifications; never put this in frontend code.
- `FSG_SUPPORT_FROM_EMAIL` — sender address on a domain verified with Resend.
- `FSG_AUTH_FROM_EMAIL` — sender address for account verification and password-reset email, on a domain verified with Resend.

The sender domain must be verified with the email provider before delivery can work. Do not expose the API key or private admin address in Pages variables that are readable by client-side code.

## D1 setup

The development branch adds:

- `0014_support_center.sql`
- `0015_email_send_quota.sql`
- `0017_account_security_tokens.sql`

Apply migrations `0014`–`0017` to a dedicated staging D1 database in numeric order, including the account-security token migration. Use a separate staging database; never apply these migrations to production during development. Do not apply them to production until the complete staging test passes and a separate production migration approval is given.

## End-to-end acceptance test

1. Submit a general inquiry and a partnership inquiry from /contact/ in EN, ES and VI.
2. Confirm each request creates one ticket and a stable ticket number in D1.
3. Confirm customer email and admin notification each report `accepted` only when the provider accepts the send request.
4. Sign in as an admin and verify /admin-support/ lists the ticket; a normal account must receive 403.
5. Change status/priority, send a reply, and confirm the reply appears in the conversation and provider accepts the email.
6. Test attachment size/type checks, consent, honeypot, rate limit and email quota limit.
7. Confirm no secrets or internal email address appear in HTML, JavaScript, public API responses or logs.

A provider response of `accepted` means accepted for delivery, not proof that the recipient's inbox received it. Verify actual receipt in the destination mailbox during staging.

Account verification and password-reset messages use the separate `FSG_AUTH_FROM_EMAIL` sender setting. See [ACCOUNT_SECURITY_SETUP.md](ACCOUNT_SECURITY_SETUP.md) for the account security staging tests.\n\n## Important limitation

Code and CI validation do not prove that Cloudflare secrets, Resend domain verification, D1 migrations, or mailbox delivery are configured. Those require access to the target Cloudflare and Resend accounts and must be tested in staging.
