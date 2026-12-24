# Account security email setup (staging first)

## Implemented
- New registrations create an inactive-for-login account until its email address is verified.
- Verification links are random 256-bit tokens; only SHA-256 token hashes are stored in D1.
- Verification tokens expire after 24 hours, are single-use, and older outstanding tokens are invalidated when a new one is issued.
- Password-reset requests return the same public response whether or not the email exists.
- Password-reset tokens expire after 30 minutes, are single-use, and are stored only as hashes.
- A successful password reset changes the password hash/salt and invalidates every existing session.
- Signed-in users can review active sessions, revoke one of their own sessions or sign out all sessions. Session queries and deletes are owner-scoped; the current session is identified and last-seen timestamps are refreshed at most once every five minutes.
- Registration, resend and password-reset endpoints have IP-scoped rate limits and share the fail-closed daily email quota.
- Existing accounts created before migration 0017 are marked verified by the migration to avoid locking out prior users.
- Account labels and recovery controls are available in EN/ES/VI.

## Required configuration
Configure in the staging Worker/Pages API environment:
- `RESEND_API_KEY` — secret API key.
- `FSG_AUTH_FROM_EMAIL` — sender address on a domain verified with Resend.
- `SITE_ORIGIN` — exact canonical staging origin, used to create verification and reset links.
- Existing `DB` binding and `SESSION_SECRET`.

Do not expose any of these secrets in client-side JavaScript or public HTML. Never paste API keys into GitHub source files or chat.

## Staging migration
Apply `0017_account_security_tokens.sql` after migrations `0001`–`0016` to a dedicated staging D1 database. Do not use the production database for acceptance tests.

## Acceptance checklist
1. Register a new email address; confirm no session is created and the UI asks the user to verify email.
2. Confirm the Resend dashboard accepts the verification message and the destination mailbox receives it.
3. Open the link; confirm the account becomes verified and the link cannot be reused.
4. Try to sign in before verification on a second fresh test account; confirm access is refused.
5. Request another verification email; confirm older outstanding links are invalidated.
6. Request password reset for both a real test address and a nonexistent address; public responses must be identical.
7. Open a valid reset link, set a new password, and confirm all previous sessions are invalidated.
8. Confirm expired and reused tokens are rejected.
9. Exercise rate limits and the shared email quota; confirm no quota bypass when the email configuration or quota table is missing.
10. Review the active session list, revoke a second session, attempt to revoke a session belonging to another account, and use revoke-all. Confirm the current session cookie is cleared when appropriate.\n11. Verify all UI labels and messages in English, Spanish and Vietnamese.

## Not yet implemented
- Multi-factor authentication (MFA/passkeys).
- Suspicious-login notifications and self-service session/device management.
- CAPTCHA or managed bot challenge; rate limits are not a complete bot defense.
- Production email delivery, because staging sender-domain verification and mailbox receipt must be completed by the account owner.

See [STAGING_RELEASE_RUNBOOK.md](STAGING_RELEASE_RUNBOOK.md) for environment separation, provisioning sequence, read-only API smoke checks and end-to-end release gates.\n\nA successful GitHub CI run validates code and schema only. It does not prove Resend configuration, D1 deployment, or actual email delivery.
