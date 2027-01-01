# FLYSMART CONNECT — Phase 1 API contract

Status: implementation in progress; the endpoints below are present in the Step 5.0.2 branch and are not yet deployed to production.

## Free-first email delivery setup

The initial registration channel uses the existing Resend integration and does not add a new paid provider. Resend free-tier eligibility and quotas are controlled by Resend and can change; monitor the account quota and do not assume unlimited delivery.

Configure these as Cloudflare Worker secrets/variables for the API Worker environment used by the Pages Preview and later Production deployment:
- `RESEND_API_KEY`: Resend API key (secret).
- `RESEND_FROM`: a sender address on the verified sending domain, for example `FLYSMART CONNECT <alerts@flysmartglobalworld.com>`, only if that sender is enabled in Resend.

Never put the API key in Git, frontend JavaScript, HTML, or a chat message. Preview and Production environments must be configured separately. If either value is missing, the endpoint fails closed with HTTP 503; if Resend rejects delivery, the pending challenge and draft are removed and the API returns HTTP 502. A successful mocked test is not proof of real inbox delivery.

## Registration

### POST /api/connect/registration/start

Starts an email-verified registration.

Request:
    {
      "email": "traveler@example.com",
      "username": "traveler_01",
      "displayName": "Traveler",
      "password": "a-unique-password-at-least-12-chars"
    }

Success: HTTP 202
    {
      "ok": true,
      "challengeId": "uuid",
      "expiresInSeconds": 600,
      "message": "A verification code has been sent to your email."
    }

Controls:
- Email verification code expires after 10 minutes.
- At most 5 verification attempts per challenge.
- Registration requests are rate-limited by a hash of the source IP and destination email.
- OTP is stored only as an HMAC-SHA256 verifier keyed with SESSION_SECRET, reducing offline guessing after a database-only disclosure; plaintext OTP is sent through Resend and never returned by the API.
- Registration draft stores only a password hash, random salt, and work-factor metadata.
- The API requires RESEND_API_KEY and RESEND_FROM; it fails closed if either is missing.

### POST /api/connect/registration/verify

Request:
    {
      "challengeId": "uuid-from-start",
      "code": "123456"
    }

Success: HTTP 201, sets the existing __Host-fsg_session HttpOnly/Secure/SameSite=Lax cookie.

Response:
    {
      "ok": true,
      "user": {
        "id": "internal-user-id",
        "email": "traveler@example.com",
        "username": "traveler_01",
        "displayName": "Traveler",
        "publicConnectId": "FC-...",
        "chatId": "CH-..."
      }
    }

The IDs are distinct random identifiers and are not credentials. The verification challenge UUID is internal and one-time; it is not an authentication credential.

## Existing session endpoints

- POST /api/auth/login — legacy email/password login remains available for existing accounts.
- POST /api/auth/logout — revokes the current legacy session.
- GET /api/auth/me — returns the current authenticated user.
- POST /api/auth/register — returns HTTP 410; unverified legacy registration is disabled. New accounts must use the two-step Connect registration flow.

## Current limitations / production gates

1. Phone OTP is not enabled. No SMS vendor is selected or paid for; enable only after provider/country pricing, limits and explicit owner approval.
2. Google and Apple OAuth are not enabled. Provider client IDs, secrets, redirect URIs, nonce/state validation and production callback tests are still required.
3. The current Worker-compatible password hash remains PBKDF2-HMAC-SHA256 at 100,000 iterations to remain compatible with the existing WebCrypto implementation and migration 0011. This is not being represented as Argon2id. A reviewed Argon2id implementation or documented stronger equivalent is a production security gate before launch.
4. Existing login sessions still use the legacy sessions table. Device-bound refresh-token rotation, session inventory and per-device revocation belong to Phase 2.
5. The current page provides email registration only. Phone, social sign-in, passkeys, MFA and biometric unlock are not advertised as working features.

## Security notes

- Never log OTPs, passwords, session cookies, access/refresh tokens, or email bodies.
- The Pages same-origin /api/* bridge routes requests to the correct API Worker environment.
- Registration drafts expire after 10 minutes and are removed when a challenge is consumed, expires or delivery fails.
- Account creation writes user, profile, authentication methods, public identifiers, challenge consumption and initial session in a single D1 batch.
- Private E2EE keys are not part of this registration API and must remain on user devices in later phases.