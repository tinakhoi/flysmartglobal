# FLYSMARTGLOBAL Travel Wallet, Rewards and Crypto Architecture

Status: architecture proposal only. No financial or crypto functionality is activated.
Date: 2026-12-22

## 1. Product objective

Build three clearly separated products:

1. **Travel Wallet** — trip budgets, expense records, bookings, partner-reported refunds/statuses, reference FX and travel documents. It is not a bank account or stored-value balance.
2. **FSG Rewards** — off-chain promotional benefits earned through eligible travel activity and referrals. Initial design: non-transferable, non-purchasable, non-cash-redeemable, and usable only for defined FSG/contracted-affiliate benefits where permitted.
3. **Crypto Wallet access** — optional connection to a third-party self-custody wallet or appropriately authorized provider. FSG never generates, stores, backs up, recovers, signs with or controls customer private keys or seed phrases.

Never merge reward points, fiat reference amounts and crypto into one interchangeable balance.

## 2. Product boundary and affiliate model

- FSG compares, explains and refers users to travel/payment/crypto providers.
- Providers contract directly with customers, perform required identity checks, quote fees/rates, accept payment, execute services and handle regulated customer support.
- FSG earns disclosed referral commission under approved affiliate agreements.
- FSG must not receive, pool, hold, route, exchange, transmit, custody, lend, stake or settle customer money or crypto.
- FSG must not match customers in a way that arranges or executes exchanges or transfers between them.
- Affiliate status is not a universal exemption from licensing, consumer, advertising, tax, privacy or AML requirements. Country and activity gates are mandatory.

## 3. FSG Rewards initial safe-mode specification

Initial version is an off-chain loyalty ledger, not a blockchain token:

- Promotional benefits only; not deposits, e-money, legal tender, investment, shares, debt or a claim on company revenue.
- No sale/top-ups, fixed cash value, cash or fiat redemption, peer-to-peer transfers, exchange listing, staking/yield, collateral or secondary market.
- Award only after a verified eligible event (e.g. partner confirms completed booking) using authenticated partner postbacks and idempotency keys.
- Reverse rewards when partner reports cancellation, refund or chargeback.
- Redemption is a discount/benefit against specifically eligible FSG or contractually affiliated offers, subject to country-specific review and partner approval.
- Do not assume every affiliate merchant qualifies as an affiliated company for a loyalty-program exclusion. Obtain local review before enabling redemption across third-party merchants.
- Terms must state eligibility, expiry, reversals, exclusions, support route and no cash value. Do not promise universal acceptance.
- Posted ledger entries are immutable; corrections use auditable reversal entries.

Mexico research note: Article 24(I) of the Fintech Law describes a limited exclusion for rights from loyalty/reward programmes offered by legal entities to clients, accepted only by the offering entity or affiliated companies for goods/services/benefits and not convertible into legal tender. The provision also contains a limitation involving affiliated establishments/merchants. This is a design clue, not a legal opinion or blanket exemption for a blockchain token. Article 30 defines virtual assets by function and electronic transferability. Recheck current law and obtain local counsel review before launch.

## 4. Crypto wallet boundary

If/when enabled, FSG should be a discovery/referral and wallet-connection interface only:

- Prefer a reputable wallet-connect standard/provider; user connects an existing self-custody wallet.
- Signing and key custody stay in the user's wallet/provider. Never ask for seed phrase or private key.
- FSG backend stores only minimal public connection metadata if necessary (public address, chain ID, consent and timestamp); treat public addresses as personal data where applicable.
- No hosted/omnibus wallet, FSG-controlled multisig, key recovery, transaction signing, bridging, swap, fiat on/off-ramp, send/receive relay or internal crypto transfer in the initial product.
- Buy/sell/swap/on-ramp/off-ramp/staking/transfer must be a direct handoff to an appropriately authorized provider in a supported country, with provider terms and KYC/AML handled by that provider.
- Wallet connection alone does not prove all surrounding FSG activities are outside regulation. Review the actual user journey and control model.

## 5. FSGT token: future decision gate, not launch requirement

Do not deploy or sell FSGT at initial launch. First prove product demand with off-chain rewards.

A future token proposal may proceed only after:
1. Written legal classification review in each intended launch jurisdiction (starting with Mexico, then each expansion market).
2. Written confirmation of issuer, offeror, distributor, wallet, exchange and service-provider responsibilities.
3. Clear non-investment purpose and no profit, appreciation, yield or buyback promises.
4. Contracted merchant acceptance and redemption mechanics that do not make FSG the payment intermediary.
5. Tax/accounting, consumer disclosures, sanctions/AML, privacy and complaints analysis.
6. Independent smart-contract audit, threat model, incident response, key governance and upgrade controls.
7. Formal go/no-go approval. If any authorization or partner approval is missing, token stays disabled.

A token described as utility/rewards can still be regulated according to actual rights, transferability, distribution and use. EU MiCA defines utility tokens by access to goods/services supplied by the issuer and separately establishes rules for public offers of crypto-assets. A Mexico-only analysis does not cover global users.

## 6. Wallet data and ledger model

Keep the existing immutable double-entry ledger foundation separate from any external crypto wallet:

- user_wallets: product containers/preferences, not proof that FSG holds funds.
- ledger_accounts, ledger_transactions, ledger_entries: internal accounting/audit records only. Never present an internal balance as cash unless a licensed provider reports and legally holds it.
- Fiat reference amounts are quote snapshots with source, timestamp, currency pair and disclaimer; never imply executable FX.
- Rewards ledger is a separate points type and cannot convert to fiat.
- External crypto connections are metadata references only; on-chain balances are queried from connected wallet/provider and labeled external, with chain and timestamp.
- Partner bookings and FSG commissions are separate from customer wallet balances.
- Partner events require signature verification, idempotency, replay protection and audit logging.

## 7. Security baseline

- Password hashing, rate limits, breached-password checks, email verification and secure reset flows.
- HttpOnly, Secure, SameSite sessions; rotation on authentication/privilege change; CSRF protection; short-lived admin sessions; revocation.
- Admin MFA/passkeys, least privilege, audit trail and dual approval for sensitive configuration.
- User passkeys/MFA, device/session list, login alerts and safe account recovery.
- CSP, HSTS, dependency/secret scanning, validation, output encoding, abuse controls and security headers.
- Crypto: never store keys/seed phrases; audited wallet connection libraries; chain allowlist; malicious address/contract warnings; no backend signing.
- Backups, restore tests, incident response, vulnerability disclosure and independent penetration test before public launch.

## 8. UI requirements (EN/ES/VI)

Travel Wallet: overview, budgets, expenses, booking references, provider status, refunds/reversals and notifications. Destination-dependent currency display. Distinguish reference FX from provider quote. Never show fabricated balances or transactions.

FSG Rewards: earned, pending, reversed and expired points; eligible offer catalogue; terms and activity history. Clearly label promotional points as non-cash-value and non-transferable in safe mode.

Crypto Wallet: “Connect external wallet” only after provider/library and legal/security gates pass. Show provider, chain/network, public address, asset, external balance source/time and transaction explorer link. No private-key or seed-phrase fields. If not connected, show an honest empty state, not fake balances.

## 9. Partner directory and affiliate operations

For each partner store legal entity, category, official programme URL, supported countries, approval status, tracking-link status, commission model, attribution window, disclosure requirements, API/SDK permissions, support owner and review date.

Statuses: prospect, applied, approved, tracking_link_active, paused, rejected.

Do not label an application URL as an affiliate tracking link. Never invent commission rates. Use only rates/terms in approved partner dashboard or contract. Enforce country eligibility and prohibited-market restrictions before showing partner CTA.

## 10. Delivery phases and launch gates

A. **Secure account:** finish registration/login/logout, email verification, password reset, session controls, MFA/passkeys and end-to-end testing.

B. **Travel Wallet:** connect UI to authenticated trip/expense/booking records; accurate empty states and partner-reported statuses. Actual money movement stays outside FSG.

C. **Rewards ledger:** separate off-chain points ledger, verified partner events, reversals, expiry and admin audit. Redemption remains disabled until jurisdiction and affiliate-contract review.

D. **Partner directory:** verified partner registry and approval workflow; acquire personal tracking links only after written approval.

E. **External crypto wallet:** assess providers and wallet-connect options, threat-model the journey, complete legal/security review, then add read-only connection first. No custody or transfers by FSG.

F. **Optional FSGT:** reconsider only after legal, commercial, security and partner gates pass. Launching without a token is preferable to launching an unsafe or unavailable token.

## 11. Definition of done

A feature is not complete merely because its UI exists. Require automated tests/security review, mobile+desktop end-to-end tests, EN/ES/VI, complete loading/error/empty states, verified partner terms/links, no fabricated balances/prices/commissions/history, country gates, production runtime verification, support owner and rollback plan.

## 12. Current implementation status

- PR #6 added an initial ledger schema foundation; it is not a live crypto wallet and does not authorize money movement.
- PR #7 proposes account/partner directory UI and is awaiting review; official programme application pages are not personal tracking links.
- This document does not activate token issuance, custody, deposits, withdrawals, transfers, exchange or payment processing.
