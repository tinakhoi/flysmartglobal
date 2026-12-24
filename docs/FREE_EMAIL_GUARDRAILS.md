# Zero-cost transactional email guardrails

FLYSMARTGLOBAL uses the Resend REST API only when the operator has independently created a free account, verified a sending domain and configured the private API key. No account, billing profile, paid subscription, add-on or payment method is created by this repository.

- Resend's published Free plan is $0, with 3,000 transactional emails per month and a 100-email daily limit: https://resend.com/pricing
- FLYSMARTGLOBAL enforces a stricter shared application cap of **70 send attempts per UTC day** across partner onboarding, support and flight-price alerts. This keeps the app below the provider's published daily limit and leaves headroom for other usage on the same Resend account.
- The cap is stored atomically in D1 by migration `0014_email_send_quota.sql`. The sender fails closed if the quota table is missing or the daily cap is reached; it does not bypass the guard.
- The application counts attempts, including provider failures, so retries cannot consume unlimited sends.
- Provider acceptance is not proof of inbox delivery. Delivery, bounce and suppression events still need monitoring.
- Keep the Resend account on the Free plan. Do not enter a payment method, enable pay-as-you-go/transactional overages, upgrade, or add paid services without explicit owner approval.
- The cap controls FLYSMARTGLOBAL sends only. Other applications using the same Resend account share the provider's quota and must be included in the owner's usage review.

Required private settings when the owner is ready: `RESEND_API_KEY`, `FSG_PARTNER_FROM_EMAIL`, `FSG_SUPPORT_FROM_EMAIL`, and `FSG_ALERT_FROM_EMAIL`. Never commit these values or paste them into public code/issues.
