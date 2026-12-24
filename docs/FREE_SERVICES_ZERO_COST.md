# FLYSMARTGLOBAL — Zero-cost service policy

Last reviewed: 2026-12-24

## Hard cost guardrail

- Do not activate, upgrade, trial, or subscribe to a paid plan or paid add-on.
- Do not add a card, prepaid credit, or paid API key to enable a feature.
- Do not configure automatic overages or usage-based billing.
- Prefer open data, browser-native capabilities, static datasets, and services whose terms explicitly permit commercial use at no charge.
- A free quota is not an unlimited service. Every integration must have caching, rate limits, a graceful unavailable state, and clear attribution.
- Never claim that a provider is free for commercial use unless its current terms explicitly say so.

## Integrated free services

| Capability | Service | Cost / access | Limits and safeguards |
|---|---|---|---|
| Global weather forecast | MET Norway Locationforecast 2.0 | Free, including commercial use; CC BY 4.0 data | Identify the application and provide contact information; respect fair-use limits; no SLA. |
| City geocoding | Photon public demo | Open-source geocoder; occasional user-initiated searches are permitted | No availability guarantee; no autocomplete/polling; client throttles requests and caches results. Self-hosting would require infrastructure and is not included. |
| Reference currency conversion | Frankfurter API v2 | Free, no API key, no quotas stated by provider | Indicative central-bank reference rates only; no bank/cash/card quote, no guarantee; cache responses and show rate date. |
| Destination local time | Browser Intl APIs | No external API or account | Depends on a valid IANA time-zone identifier; no user location is sent to a time service. |
| Maps rendering library | Leaflet | BSD-2-Clause open-source library; commercial use allowed | Leaflet itself does not supply map tiles. Tile provider terms and attribution must be checked separately. |
| Base hosting/API/database | Existing Cloudflare Free plan, if account remains on Free | $0 included quotas | Workers Free: 100,000 requests/day; D1 Free: 5 million rows read/day, 100,000 rows written/day, 500 MB/database. Requests stop/fail at limits; never upgrade automatically. |
| Bot protection | Cloudflare Turnstile Free | Free plan | Up to 20 widgets; unlimited challenges; still requires site/secret configuration. |
| Affiliate flight data | Travelpayouts / Aviasales Data API | Available after Travelpayouts signup and Aviasales program connection | Cached historical/search-derived prices, not live quotes. Real-time Flights Search API requires 50,000 verified MAU; do not build around it before eligibility. |

## Commercial-use exclusions

- Open-Meteo's free/open-access API is limited to non-commercial use. FLYSMARTGLOBAL is an affiliate/commercial project, so this integration must not use the Open-Meteo free endpoint.
- Standard OpenStreetMap tile servers are donation-funded, best-effort and have strict usage policies. Free map data does not mean unlimited free tile hosting. Do not bulk-download, prefetch or promise map uptime.
- Cloudflare Email Sending on Workers Free can send only to verified destinations in the account. Do not promise arbitrary customer email delivery on that free plan.
- Workers AI includes a 10,000-Neuron daily free allocation, but usage beyond it on Workers Paid is billable. Do not enable a paid plan or allow billable overages; keep AI optional and stop at the free quota.
- Any service that requires a credit card, paid verification, paid add-on, or paid traffic threshold is not considered zero-cost for this project.

## Current code changes in this branch

- Destination Dashboard weather now uses MET Norway's global Locationforecast API instead of Open-Meteo.
- City search now uses Photon only after a user submits a search (not autocomplete); results are cached in memory and requests are spaced by at least 1.1 seconds.
- Added a Frankfurter reference-rate converter to the Destination Dashboard, available on demand with EN/ES/VI labels and no API key.
- Local display formatting uses browser Intl APIs; no separate time service is called.
- These changes are on the development branch only. They are not live until the pull request is reviewed, merged and deployed with separate approval.

## Attribution

- Weather: “Data from MET Norway” with a link to MET Norway and CC BY 4.0.
- Geocoding: Photon / OpenStreetMap attribution requirements must be shown where geocoding-derived map/place results are presented.
- Currency: identify Frankfurter as the reference-rate source and show the provider's rate date.
- Maps: show visible “© OpenStreetMap contributors” attribution when OSM tiles are used.

## Official references

- MET Norway API FAQ: https://api.met.no/doc/FAQ
- MET Norway API terms: https://api.met.no/doc/TermsOfService
- MET Norway data licence: https://docs.api.met.no/doc/License.html
- Photon project and demo-server terms: https://github.com/komoot/photon
- Frankfurter API: https://frankfurter.dev/
- Frankfurter licence and disclaimer: https://frankfurter.dev/license/
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare Turnstile plans: https://developers.cloudflare.com/turnstile/plans/
- Travelpayouts Data API access: https://support.travelpayouts.com/hc/en-us/articles/203956083-Requirements-for-Aviasales-data-API-access
- Travelpayouts Search API eligibility: https://support.travelpayouts.com/hc/en-us/articles/210995808-How-to-get-access-to-the-Aviasales-Search-API
- OpenStreetMap tile policy: https://operations.osmfoundation.org/policies/tiles/
- Open-Meteo commercial-use terms: https://open-meteo.com/en/terms
