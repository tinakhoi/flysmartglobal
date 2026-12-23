# Free API integrations — FLYSMARTGLOBAL

## Policy
- Prefer no-key services whose terms permit commercial use in FSG's affiliate platform.
- No paid subscriptions, credit card details or private API keys are needed for the implemented integration.
- Check commercial-use rights, attribution, limits, privacy, data freshness and reliability before every new integration.
- Never put private API keys in HTML or browser JavaScript.
- Show data source and observation date. If a service fails, show an unavailable state rather than inventing a value.

## Implemented: Frankfurter reference exchange rates
- Endpoint: `https://api.frankfurter.dev/v2/rate/{base}/{quote}`
- No API key; no monthly or daily quota published; requests are rate-limited against abuse.
- Its FAQ explicitly permits commercial use. Reference rates may be delayed, revised or unavailable; the public API has no SLA.
- The FSG destination currency widget uses language currency as the source: EN/USD, ES/MXN, VI/VND.
- When a traveler submits a destination, FSG maps recognized city/country aliases to a local currency (including VND). Unknown destinations leave the currency unselected so the traveler can choose manually.
- One-hour in-memory cache per pair; no visitor location, account or identity is sent to the API.
- Result includes the rate observation date and is labelled as a reference estimate, never a bank/card checkout, money-transfer or remittance quote.
- If a pair is unavailable, the UI reports that and does not use fabricated or stale values.
- Sources: https://frankfurter.dev/ ; https://frankfurter.dev/license/ ; https://frankfurter.dev/currencies/vnd/

## Skyscanner free widget vs affiliate tracking
- Skyscanner's official FAQ says widgets can be used without joining its affiliate programme, with no commission earned until the site becomes an approved partner.
- Its Travel Widgets terms say the service is provided free of charge and require a link to Skyscanner on pages where the service appears.
- To earn commission, an approved Impact partner must use the tracked widget code issued through Impact.
- FSG must use the documented widget builder/terms and must not invent widget tracking IDs. The existing Aviasales search remains intact until a separate Skyscanner widget has been implemented and tested.
- Sources: https://www.partners.skyscanner.net/product/affiliates ; https://www.partners.skyscanner.net/affiliates/travel-widgets ; https://www.partners.skyscanner.net/affiliates/travel-widgets-terms-and-conditions

## Not used on the free tier
- Open-Meteo's free/open-access tier is non-commercial only; do not use it for FSG's commercial platform without a commercial licence.
- The current REST Countries free plan is for prototyping/evaluation and non-commercial use; do not use it as FSG's production commercial country-data source.
- Do not fabricate weather, flight inventory, seat availability, hotel prices, transfer quotes, insurance prices or partner conversions.
- Use browser-native `Intl` for formatting and timezone display where it avoids unnecessary API calls.

## Future integrations requiring owner action or partner approval
- Skyscanner tracked widget: complete partner application and supply the issued widget code after approval. A non-tracked widget may be used only under its current free-widget terms.
- Wise and Xe: referral approval is separate from rates API licensing. No account, API credential or paid API plan is created by this work.
- Email, SMS, maps routing, live flight data, weather for commercial use and AI inference may require a human-owned account, verified domain, API key, usage quota or paid plan. Keep them disabled until a permitted free commercial tier is verified.

## Cost guardrail
- Do not upgrade Cloudflare or a third-party service automatically.
- Cloudflare documents 100,000 Workers Free requests/day; Pages Functions share the Workers Free request quota. Confirm the actual account plan and usage in the Cloudflare dashboard before release.
- If a quota is reached, degrade gracefully and never start a paid subscription automatically.
