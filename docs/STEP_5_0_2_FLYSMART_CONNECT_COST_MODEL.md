# Step 5.0.2 — FLYSMART CONNECT preliminary cost model

Status: planning estimate only; no paid provider is selected, enabled, or approved by this document. Prices checked 2027-01-01 and must be revalidated before procurement.

## Known or published platform costs

| Component | Published cost / allowance | How FLYSMART uses it |
|---|---:|---|
| Cloudflare Workers + D1 | Existing project bindings; plan and request/compute allowances depend on current Cloudflare account | API, auth, access-control metadata, chat ciphertext metadata, location permissions |
| Cloudflare R2 Standard | 10 GB-month free; then $0.0185/GB-month. Class A: $4.50/million; Class B: $0.36/million. No egress bandwidth charge | Encrypted media objects, encrypted avatars/attachments; request charges still apply |
| Resend Free | 3,000 emails/month, capped at 100/day | Email verification and security notices if current account quota permits |
| Resend Pro | $20/month for 50,000 emails/month; extra $0.90/1,000 | Upgrade only if actual verification/security email volume exceeds free allowance |
| Twilio Verify | $0.05 per successful verification plus channel-specific delivery fees | Optional phone OTP only after explicit cost approval |
| Twilio Mexico SMS | Published outbound SMS list price MXN 3.8401 per SMS segment on the Mexico pricing page; destination/operator surcharges and message segmentation may change the total | Illustrative only; do not enable without a fresh quote and spending limits |
| Google / Apple OAuth | No per-authentication transaction fee expected | Federated login; developer-account and platform-policy costs are separate |
| FCM / APNs | Push delivery itself is not expected to have a per-notification provider fee | Generic notifications only; no private message or location payload |

### Example variable costs
- 1,000 successful phone verifications through Twilio Verify have a published base fee of $50 USD, before country-specific SMS delivery fees.
- At the published Mexico outbound rate, one SMS segment for each of 1,000 sends would add approximately MXN 3,840.10 before taxes, surcharges, retries, and multi-segment messages. This is not a quote or approval.
- R2 storage example: 100 GB-month total means 90 GB above the 10 GB free storage allowance, or about $1.67/month at the published Standard storage rate, before request charges. 1 TB total means about $18.32/month above the free allowance, before request charges.
- Email example: up to 3,000 transactional emails/month may fit Resend Free subject to the 100/day cap; the published Pro plan is $20/month for 50,000/month.

## Calling infrastructure

Preferred technical candidate for a controlled pilot: self-host LiveKit Server (Apache 2.0) with its integrated TURN capability, or a separately operated coturn service if required. The LiveKit SFU forwards encoded tracks; it does not need to decrypt application E2EE payloads. Client-side frame encryption must be enabled and independently verified.

LiveKit documentation says production capacity is bounded by CPU and bandwidth, recommends compute-optimized hosts and 10 Gbps networking for production deployments, and uses Redis for distributed multi-node deployments. A room is hosted on a single node in self-hosted mode. Therefore no honest monthly calling price can be fixed until the following are measured: peak concurrent 1:1 calls, group size, call-hours/month, audio/video bitrates, TURN relay percentage, target regions, and egress billing.

Budget gates:
- Development/test: local LiveKit and test devices; no production media bill.
- Closed pilot: one production SFU/TURN node plus monitoring, backups, firewalling and alerting; price from the selected host quote, not assumed here.
- Regional scale: multiple SFU nodes and Redis coordination; add capacity based on measured CPU, packet loss, egress, and concurrent participants.
- Managed LiveKit Cloud remains an alternative only after a per-minute/data-transfer estimate is compared and the owner approves the vendor spend.

## Per-phase spend classification

| Phase | Main cost drivers | Initial spend posture |
|---|---|---|
| 0 Architecture | Engineering and security design | Existing repo/tooling; no new vendor subscription |
| 1 Registration | Email volume; optional phone OTP; OAuth integration | Use existing Resend allowance; phone OTP disabled pending approval |
| 2 Sessions/MFA/passkeys | Engineering, risk monitoring, push | No paid identity SaaS selected |
| 3 Social/QR/Family | D1 reads/writes, email/push notifications | Existing Cloudflare footprint; monitor abuse-driven request volume |
| 4 E2EE chat | Client cryptography integration, D1 metadata, R2 encrypted media | Protocol/library licensing and independent review must be checked; storage/request usage variable |
| 5 Message lifecycle | Event metadata, retention cleanup, media deletion jobs | Cloudflare usage; no message-content analytics |
| 6 Calls | SFU compute, TURN relay bandwidth, regional egress, monitoring | Largest uncertain recurring cost; require load model before provider approval |
| 7 Location | D1 session/access logs, notification volume, location update frequency | Keep update intervals conservative and enforce expiry/retention |
| 8 Travel Safety/SOS | Notifications, location updates, support operations | Emergency dispatch excluded unless contracted separately |
| 9 Trust ID | Private document storage, human review operations, fraud casework | Staffing and retention/compliance costs; no automatic paid verification vendor selected |
| 10 QA/security audit | Independent penetration test, crypto review, mobile device lab, signing/release operations | External audit and Apple/Google distribution costs require separate quotes |

## Procurement controls
- No SMS, voice/video SaaS, identity SaaS, paid E2EE SDK, commercial data provider, or managed media vendor is activated by this PR.
- Before any paid selection, present exact provider, service, per-unit cost, country/region limits, expected monthly volume, overage rules, privacy terms, retention, and alternatives for explicit owner approval.
- Add per-feature budgets, hard usage caps where supported, anomaly alerts, and monthly cost reporting before enabling paid traffic.

## Sources (official vendor documentation)
- Cloudflare Workers and R2 pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Resend pricing: https://resend.com/pricing
- Twilio Verify pricing: https://www.twilio.com/es-mx/verify/pricing
- Twilio Mexico SMS pricing: https://www.twilio.com/es-mx/sms/pricing/mx
- LiveKit self-hosting overview: https://docs.livekit.io/transport/self-hosting/
- LiveKit deployment and TURN configuration: https://docs.livekit.io/transport/self-hosting/deployment/
- LiveKit SFU architecture: https://docs.livekit.io/reference/internals/livekit-sfu/
- coturn open-source TURN server: https://github.com/coturn/coturn