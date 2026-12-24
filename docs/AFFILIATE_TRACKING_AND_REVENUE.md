# Affiliate click attribution — current implementation

## Production baseline
The production click endpoint records only the outbound click ID, partner, service category, language, source page and timestamp. It does not prove that a booking occurred. The production schema at migration 0006 does not contain campaign or country fields.

## Commercial-core development branch
Migration `0010_affiliate_click_attribution.sql` adds:
- `country_code`: two-letter coarse country from Cloudflare `CF-IPCountry`; Raw IP addresses are not persisted. For abuse throttling, the Worker derives a secret-keyed HMAC from Cloudflare's connecting-IP header and temporarily stores that pseudonymous rate-limit token in `auth_attempts`; cleanup removes entries older than one day when these API routes receive traffic. Treat this as pseudonymous online-identifier processing, not as proof that no IP-derived data is processed.
- `campaign`, `utm_source`, `utm_medium`: sanitized, allowlisted-format campaign labels read from the current page URL.
- indexes for campaign and country reporting.

The browser tracker sends only the three UTM labels and click metadata. It does not send arbitrary query parameters, full referrers, email addresses, search terms, booking details, or payment data. The Worker sanitizes values again and discards unknown country codes.

## Important attribution boundary
The generated FSG click ID is an internal event ID. It is **not** a partner-approved SubID and is not automatically appended to Travelpayouts/partner URLs. Do not claim cross-network conversion attribution until each partner's exact SubID parameter and postback/report format have been confirmed and tested.

## Revenue state definitions
- Click: FSG recorded an outbound link click.
- Partner-reported conversion: a partner network reported a booking/action and its ID was validated.
- Approved commission: partner marked the commission approved/locked.
- Paid commission: payment was confirmed in the partner's settlement statement; it must never be set solely by an incoming postback.

Never infer a conversion or commission from a click. Partner-reported values remain pending until reconciled with the partner dashboard/export. The postback endpoint is disabled until a private ingestion secret and explicit approved-provider allowlist are configured. It accepts only normalized event fields and stores no arbitrary provider payload, and it rejects unapproved providers, invalid event identifiers, unsupported status values and malformed amount/currency pairs. The postback cannot set `paid`; that state requires a verified settlement record. Request JSON bodies are bounded to 64 KiB.

## Privacy and operational notes
Country is a coarse network-derived attribute and may be wrong when a visitor uses a VPN, proxy or mobile carrier gateway. The public privacy notice must disclose this processing and the retention period before production activation. Raw IP addresses are not persisted. For abuse throttling, the Worker derives a secret-keyed HMAC from Cloudflare's connecting-IP header and temporarily stores that pseudonymous rate-limit token in `auth_attempts`; cleanup removes entries older than one day when these API routes receive traffic. Treat this as pseudonymous online-identifier processing, not as proof that no IP-derived data is processed. Review retention and consent obligations with counsel for the markets served.

## Admin reporting
The commercial-core branch extends the admin overview with real click counts grouped by partner/service, coarse country code and sanitized campaign/source/medium labels. The UI escapes values before rendering. These are click metrics only; conversion and commission totals remain separate partner-reported event/settlement data.
