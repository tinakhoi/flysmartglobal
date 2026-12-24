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


## Implemented: free global weather and occasional city search
- Weather: MET Norway Locationforecast 2.0 covers locations worldwide and permits commercial use under CC BY 4.0. The dashboard displays source attribution and does not store shared coordinates.
- MET Norway requires an identifiable application/contact in request identification where possible, sensible request intervals and fair use. Browser requests send the site's Origin/Referer; no fabricated user-agent is set. The public API has no SLA.
- City geocoding: Photon public demo is used only after a user submits a city search, not for autocomplete or background polling. Results are cached in memory and requests are spaced by at least 1.1 seconds. Photon warns that the demo has no availability guarantee and is intended for occasional use.
- FSG falls back to a clear unavailable message if a provider fails; the interface does not invent forecast data.
- Sources: https://api.met.no/doc/FAQ ; https://api.met.no/doc/TermsOfService ; https://docs.api.met.no/doc/License.html ; https://github.com/komoot/photon

## Zero-cost operating choices
- Use browser-native Intl APIs for local formatting/timezone conversion; do not add a paid timezone API.
- Leaflet is free open-source software, but map tiles are a separate service. Standard OSM tiles are best-effort, donation-funded and governed by a strict usage policy; never bulk download or promise SLA. Source: https://operations.osmfoundation.org/policies/tiles/
- Cloudflare Workers Free includes 100,000 requests/day; D1 Free includes 5 million rows read/day, 100,000 rows written/day and 500 MB per database. At quota, requests can fail; never auto-upgrade. Sources: https://developers.cloudflare.com/workers/platform/pricing/ ; https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare Turnstile has a Free plan for most production applications, with up to 20 widgets and unlimited challenges. Source: https://developers.cloudflare.com/turnstile/plans/
- Workers AI free allocation is 10,000 Neurons/day; usage beyond this on Workers Paid is billable. Do not enable paid billing or overages. Source: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Cloudflare Email Sending on Workers Free is restricted to verified destination addresses. Do not promise arbitrary customer email delivery on that free plan. Source: https://developers.cloudflare.com/email-service/
- Travelpayouts Aviasales Data API is available after signup and joining the Aviasales program, but it provides cached data. The live Search API requires 50,000 verified MAU. Sources: https://support.travelpayouts.com/hc/en-us/articles/203956083-Requirements-for-Aviasales-data-API-access ; https://support.travelpayouts.com/hc/en-us/articles/210995808-How-to-get-access-to-the-Aviasales-Search-API
