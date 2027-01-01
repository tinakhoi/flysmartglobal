# Step 5.0.2 — FLYSMART CONNECT Architecture & Delivery Plan

Status: architecture baseline plus Phase 1 email-registration implementation in progress; not production accepted.
Base: Step 5.0 Travel Safe architecture branch. Production unchanged.

## Product invariants
- Private by default; consent is explicit, purpose-scoped, revocable, and time-bounded.
- A QR scan, Connect ID, Chat ID, Business ID, or share URL is never an authentication credential.
- Passport or government ID is not required for ordinary personal chat accounts.
- Separate opaque identifiers: internal User ID, Public Connect ID, Chat ID, Device ID, Verification ID, Business ID, Employee ID, and Booking ID.
- The server stores only ciphertext for E2EE message bodies and encrypted attachment objects. No plaintext message body, attachment key, or private identity key in logs, analytics, support tools, or admin dashboards.
- No custom cryptographic protocol. Use a maintained, independently reviewed Signal Protocol implementation (or equivalent audited standard) on clients; server stores public prekey material and opaque ciphertext envelopes only.
- Every protected API performs server-side authorization. UI visibility is not authorization.
- Revocation must take effect server-side and invalidate active access paths, sessions, invitations, share links, device credentials, and permissions as applicable.
- No production completion claim without automated tests, Android/iOS device acceptance, independent security review, and production smoke evidence.

## Repository audit (2027-01-01)
- Existing backend: Cloudflare Worker + D1 in worker/src/index.js and worker/migrations.
- Existing auth baseline: email + password registration/login, 14-day __Host-fsg_session cookie, HMAC-signed session identifier, SHA-256 token hash in sessions, origin allowlist, and auth_attempts rate-limit data.
- Existing password derivation is PBKDF2-HMAC-SHA256 at 100,000 iterations (migration 0011). It is not Argon2id and must be upgraded or replaced after a Cloudflare Worker CPU/memory benchmark and security review.
- Existing auth baseline used direct email/password registration. Step 5.0.2 now disables that unverified route and adds email OTP registration, profile creation, separate public identifiers, and regression tests. OAuth, MFA, passkeys, refresh rotation, per-device session management, and account recovery remain unimplemented.
- Main currently has D1 migrations through 0040. Step 5.0 PR #250 contains migration 0041; this branch is based on that Step 5.0 branch and reserves 0042 for Connect foundation.
- Existing travel-safety, safe-trip.js, emergency-help.js, emergency-resources.js, and my-trips.js are reuse candidates, not evidence that Connect requirements are complete.
- Android project currently documents an AI Translator scope. There is no native iOS project. Android/iOS Connect implementation and real-device acceptance are new work.
- No complete private chat, E2EE, QR invitation, friend/family graph, call stack, consent-based live-location sharing, or Trust ID business verification network was found in the main repository tree audit.

## Target architecture
### Runtime and trust boundaries
1. Cloudflare Pages: responsive web/PWA experience and authenticated Connect screens.
2. Cloudflare Worker: authentication, authorization, invitation, connection, chat metadata, ciphertext relay, session control, location consent, Travel Circle, Trust ID, rate limits, and audit metadata.
3. Cloudflare D1: relational metadata and access-control state. No plaintext E2EE content.
4. Cloudflare R2: encrypted media blobs only; short-lived authorized upload/download; random object keys.
5. Android (Kotlin) and iOS (Swift): native key custody, biometric unlock, passkeys, push handling, camera/microphone/location permissions, and E2EE protocol implementation.
6. Realtime: authenticated WebSocket signaling and message events. Events contain ciphertext and opaque identifiers only.
7. Calls: WebRTC with DTLS-SRTP; group calls require an SFU with frame-level E2EE (SFrame or equivalent). TURN is required for restrictive NAT/mobile networks. Transport encryption alone is not proof of call E2EE.
8. Notifications: FCM and APNs carry generic notifications only; never message plaintext, coordinates, attachment names, or sensitive trip details.
9. Email/SMS: existing Resend account is the preferred email candidate; phone OTP uses a provider adapter. Twilio Verify is a candidate only; no paid provider is enabled without explicit approval.

### Identity and authentication
- users.id remains internal User ID and is never public. Public Connect ID and Chat ID are separately generated random identifiers with lookup controls.
- Device ID is an opaque record identifier, not a secret. Verification ID identifies a one-time challenge, not a bearer credential.
- Email and phone are verified authentication methods, not public identifiers.
- Google and Apple identities are linked by verified provider subject, with nonce/state validation and safe account-linking.
- Passwordless email/phone OTP and password login coexist. Password storage target is Argon2id or a security-reviewed equivalent; current PBKDF2 100k is not accepted as the final design.
- MFA: TOTP and recovery codes first; passkeys/WebAuthn as preferred phishing-resistant factor. Biometric is a local device-unlock gate, not a server-side biometric database.
- Access tokens are short-lived; refresh tokens rotate per device and token family. Reuse detection revokes the family. Server stores only token hashes.
- Account recovery uses risk-based proof and notifications; support staff cannot bypass recovery or obtain private keys.

### E2EE and message lifecycle
- One-to-one and group sessions use a maintained Signal Protocol implementation with client-side identity keys, signed prekeys, one-time prekeys, ratchets, and verified device linking.
- Private keys stay in Android Keystore / iOS Keychain and Secure Enclave where available. Server stores public key bundles and ciphertext only.
- New device linking requires a trusted device or high-assurance recovery; key changes trigger a safety-number/QR verification warning.
- Attachments are encrypted on sender device with a fresh content key; encrypted blob goes to R2 and the content key exists only inside the E2EE message envelope.
- Edits are new encrypted revisions. Delete for Me is a per-user tombstone. Delete for Everyone/Unsend is a signed protocol event; it cannot erase screenshots, exports, or copies already made outside the app.
- Expiry is enforced by clients and server metadata cleanup, including queued/offline delivery. Timer semantics, offline recipients, clock skew, and retention limits must be specified before implementation.
- Server-side message search cannot inspect plaintext. Search is client-side over locally decrypted content unless a privacy-preserving design is independently reviewed.
- Read receipts, online status, typing, and delivery status are privacy-controlled metadata.

### Social, family and invitations
- QR and invitation URLs carry only high-entropy, expiring, revocable invitation tokens. Store token hashes, not raw tokens.
- Invitation acceptance requires an authenticated account and explicit confirmation. Scanning alone grants no location, booking, chat, or family privileges.
- Friend requests are bilateral and rate-limited. Block checks apply to requests, message sends, calls, discovery, and protected reads.
- Family roles are owner/admin/member/guest with least privilege. Owner has no implicit location access.
- Contact discovery is opt-in and purpose-limited; never upload address books by default.

### Location and Travel Safety
- Location sessions are explicit, purpose-bound, recipient-scoped, and expire automatically. Stop Sharing revokes immediately.
- Location reads check session state and current recipient permission every time; Chat ID, invitation acceptance, business relationship, or booking grants no location access.
- Share links disclose no coordinates in URL, preview, analytics, or logs; use random tokens, expiry, revocation, optional PIN/recipient verification, noindex, and access limits.
- Background location is collected only during an active user-started share and after OS permission and clear explanation.
- SOS is an alert/workflow, not a rescue dispatch service unless contracted emergency-response operations exist.

### Trust ID / Business network
- Business verification is separate from personal account verification. Legal evidence is private, encrypted at rest, access logged, and retained under a documented policy.
- Verified badge is server-issued only after human review and re-verification rules.
- Employee accounts are individual; roles are scoped to a business and revocable immediately.
- Business messages require verified identity, active employee permission, valid relationship/booking or user consent, and anti-spam policy.
- Admin tooling exposes security metadata and case workflow, not private chat plaintext. E2EE makes routine server-side inspection impossible by design.

## Delivery phases and acceptance gates
| Phase | Scope | Gate |
|---|---|---|
| 0 | Architecture, threat model, schema, provider cost model | Architecture review; no UI-only work |
| 1 | Email registration OTP, profile, identifiers; then phone OTP and Google/Apple adapters | OTP replay/expiry, abuse, username collision, account-linking and verification tests |
| 2 | Devices, short-lived access, refresh rotation, revoke sessions, MFA, passkeys, recovery | Token replay, stolen refresh, device revoke, recovery abuse tests |
| 3 | E2EE protocol integration, device key custody, QR safety verification, multi-device key lifecycle | Server ciphertext-only proof, key custody, key-change warning, unauthorized reads, independent protocol review |
| 4 | Private 1:1/group chat, encrypted media, delivery, reactions, read receipts, message search on-device | Server cannot read content; file authorization and offline/reconnect tests |
| 5 | Edit, delete, unsend, disappearing messages, offline sync | Cross-device Android/iOS lifecycle, cache and expiry tests |
| 6 | QR invitations, friend requests, block/report, Family Circle, roles | Expiry/revoke/usage cap, blocked-user and authorization matrix |
| 7 | WebRTC voice/video, push wake-up, TURN, SFU if group calls | Network handoff, NAT, background incoming calls, permission and call-auth tests |
| 8 | Live location and secure share links | Consent, expiry, revoke, recipient scope, background and no-coordinate-leak tests |
| 9 | Travel Circle, journey sharing, check-ins, emergency contacts, SOS | Consent/role tests, offline behavior, no false rescue claims |
| 10 | Trust ID, business onboarding, employee RBAC, anti-impersonation, admin casework | Fake badge, revoked employee, business spoofing, booking/permission bypass tests |
| 11 | Android/iOS integration, accessibility, load, penetration test, independent audit | Signed builds, physical-device matrix, audit findings closed, production smoke and rollback plan |

## API contract baseline
Authentication: POST /api/connect/registration/start, /api/connect/registration/verify, /api/auth/login, /api/auth/logout, /api/auth/refresh, /api/auth/mfa/*, /api/auth/passkeys/*, /api/auth/recovery/*; GET /api/auth/me; GET /users/me; GET /users/me/devices; DELETE /users/me/devices/{id}; POST /auth/revoke-session and /auth/revoke-all.
Social: POST /connect/invitations; GET /connect/invitations/{token}; POST /connect/invitations/{token}/accept and /revoke; POST /connect/requests; POST /connect/requests/{id}/accept and /decline; POST /connect/blocks; DELETE /connect/blocks/{id}; POST /connect/reports; family creation, invitations, and member removal endpoints.
Chat: POST /chat/conversations; GET /chat/conversations; POST /chat/messages; POST /chat/messages/{id}/edit; POST /chat/messages/{id}/delete-for-everyone; POST /chat/messages/{id}/delete-for-me; POST /chat/messages/{id}/reactions; device-link and public-key/prekey endpoints. Bodies and attachment keys are ciphertext envelopes.
Calls: POST /calls; POST /calls/{id}/answer, /decline, /end; authenticated signaling WebSocket.
Location/safety: POST /location/sessions; POST /location/sessions/{id}/stop; GET /location/sessions; POST /location/share-links; GET /s/{token}; POST /location/share-links/{id}/revoke; Travel Circle, journey, check-in, and SOS endpoints.
Trust ID: business application, document submission, admin review/suspend, and employee revoke endpoints.
All endpoints require schema validation, explicit authorization, rate limits, idempotency for mutations, audit metadata, and safe errors. Proposed routes must be reconciled with existing routes before implementation.

## Provider and cost policy (initial, non-binding)
- Keep Cloudflare Workers + D1; R2 is the preferred encrypted media store. Published R2 standard storage is $0.0185/GB-month from 2027-01-01, with 10 GB-month free and request allowances; actual billing depends on operations and account plan.
- Existing Resend account is the email candidate. Published free tier: 3,000 emails/month (100/day); Pro: $20/month for 50,000 emails/month. Confirm actual account quota before launch.
- Google/Apple OAuth have no per-login vendor charge expected; developer accounts, compliance and platform terms still apply.
- APNs and FCM push delivery are not expected to add per-notification provider fees; implementation and operations still cost money.
- Phone OTP is variable. Twilio Verify publishes $0.05 per successful verification plus destination-specific channel fees. Mexico SMS rates vary by destination/carrier/segment; obtain a current quote before enabling. No paid SMS provider is selected or activated.
- WebRTC can be self-hosted with maintained open-source SFU/TURN components, avoiding per-minute vendor fees but requiring compute, bandwidth, IPs, monitoring and 24/7 operations. Managed provider costs must be modelled against concurrent participants and egress before approval.
- Independent penetration testing and cryptographic protocol audit require external quotes; excluded from cloud estimates.

## Planning estimate (engineering, not a delivery promise)
- Architecture and security design: 1–2 engineer-weeks.
- Phases 1–3 identity/social: 4–7 engineer-weeks.
- Phases 4–5 E2EE and message lifecycle: 6–10 engineer-weeks including clients.
- Phase 6 calls: 3–6 engineer-weeks.
- Phases 7–9 location, safety, Trust ID: 5–8 engineer-weeks.
- Phase 10 native integration, test hardening, independent audit remediation: 4–8 engineer-weeks.
- Indicative total: 23–41 engineer-weeks. Parallel specialists may reduce calendar time; real-device testing and external audit scheduling may extend it. Revise after Phase 0 spike.

## Definition of done
A phase is complete only when production code, D1 migration, API documentation, negative authorization tests, abuse/security tests, client integration, CI evidence, and deployment/rollback evidence exist. E2EE, calling, location sharing, and business verification require threat-model review. UI screenshots or mocked APIs are not completion evidence.

## Implementation progress (2027-01-01)
- PR #254 is a draft on the Step 5.0 Travel Safe architecture branch; no production merge or deployment.
- Phase 1 code now includes migration 0043, email OTP start/verify endpoints, a responsive registration page, API contract documentation, and tests for OTP expiry/attempts and account creation.
- Existing direct /api/auth/register returns HTTP 410 so it cannot bypass email verification. Existing login/logout sessions remain legacy until Phase 2.
- CI: Worker regression suite and D1 migration smoke passed on the current implementation commit; full Pages/browser validation is still running.
- Explicit blocker: current password hashing remains PBKDF2-HMAC-SHA256/100,000 iterations for compatibility with existing Worker WebCrypto. It is not represented as Argon2id and must be upgraded or independently accepted as an equivalent before production.
- Phone OTP and Google/Apple OAuth are not enabled; provider configuration and approval are pending.