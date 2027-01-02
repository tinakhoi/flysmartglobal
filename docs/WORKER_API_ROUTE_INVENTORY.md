# Worker API route inventory (regenerated from current source)

Generated from `worker/src/index.js` at integration branch `build/global-integrated-platform`. This is a source-derived matcher inventory, not a security certification or live-provider verification.

- Literal exact, `startsWith` and regex route matchers: **89** (82 exact, 6 prefix, 1 regex).
- Unmapped matcher owners: **0**.
- Methods are listed only when a method comparison appears on the same source line. A missing method here does not mean the endpoint is method-agnostic; inspect its surrounding handler.
- The broad `/api/` matcher is an authentication middleware guard, not a standalone endpoint.

| Route matcher | Match type | Same-line method condition | Source line(s) | Registry owner |
|---|---|---|---:|---|
| `/hooks/flights` | exact | Not explicit on matcher line | 284 | sharedApi |
| `/api/health` | exact | GET | 288 | sharedApi |
| `/api/emergency/geocode` | exact | POST | 302, 309 | safety-emergency |
| `/api/emergency/nearby` | exact | POST | 302 | safety-emergency |
| `/api/affiliate/click` | exact | POST | 407 | affiliate-partners |
| `/api/travel-safety/sources` | exact | GET | 424 | safety-emergency |
| `/api/legal/sources` | exact | GET | 432 | visa-immigration, global-content-search |
| `/api/legal/updates` | exact | GET | 457 | visa-immigration |
| `/api/legal/coverage` | exact | GET | 462 | visa-immigration |
| `/api/visa/global-catalogue` | exact | GET | 505 | visa-immigration |
| `/api/visa/crosscheck` | exact | GET | 567 | visa-immigration |
| `/api/visa/intelligence` | exact | GET | 592 | visa-immigration |
| `/api/visa/document-types` | exact | GET | 603 | visa-immigration |
| `/api/visa/official-portals` | exact | GET | 608 | visa-immigration |
| `/api/visa/reference-data` | exact | GET | 608, 614 | visa-immigration |
| `/api/admin/visa/application-offices` | prefix | Not explicit on matcher line | 647 | admin-operations |
| `/api/admin/visa/application-routes` | prefix | Not explicit on matcher line | 647 | admin-operations |
| `/api/visa/applications` | exact | GET | 649 | visa-immigration |
| `/api/visa/application-offices` | exact | GET | 663 | visa-immigration |
| `/api/admin/visa/application-offices` | exact | GET, POST | 671, 685 | admin-operations |
| `/api/admin/visa/application-routes` | exact | GET, POST | 678, 697 | admin-operations |
| `/api/admin/visa/application-routes/` | prefix | Not explicit on matcher line | 714 | admin-operations |
| `/api/admin/visa/application-offices/` | prefix | Not explicit on matcher line | 744 | admin-operations |
| `/api/aviation/airports` | exact | GET | 771 | flight-intelligence |
| `/api/aviation/flight-status` | exact | GET | 800 | flight-intelligence |
| `/api/aviation/airlines` | exact | GET | 839 | flight-intelligence |
| `/api/aviation/oag-flights` | exact | GET | 865 | flight-intelligence |
| `/api/aviation/providers` | exact | GET | 923 | flight-intelligence |
| `/api/aviation/schedule-provider-status` | exact | GET | 931 | flight-intelligence |
| `/api/aviation/airport-arrivals` | exact | GET | 941 | flight-intelligence |
| `/api/visa/coverage` | exact | GET | 1029 | visa-immigration |
| `/api/visa/check` | exact | POST | 1033 | visa-immigration |
| `/api/website-translation` | exact | GET | 1042 | localization-translation |
| `/api/translate/languages` | exact | GET | 1044 | localization-translation |
| `/api/vision/assistant` | exact | POST | 1049 | ai-assistant-visual |
| `/api/translate` | exact | POST | 1079 | localization-translation |
| `/api/global-news` | exact | GET | 1133 | global-content-search |
| `/api/global-search` | exact | POST | 1139 | global-content-search |
| `/api/chat` | exact | POST | 1193, 1197, 1211 | ai-assistant-visual |
| `/api/destination/intelligence` | exact | POST | 1193 | destination-intelligence |
| `/api/visa/assistant` | exact | POST | 1227 | visa-immigration |
| `/api/flights/price-calendar` | exact | GET | 1248 | flight-intelligence |
| `/api/auth/register` | exact | POST | 1284 | accounts-trips |
| `/api/auth/login` | exact | POST | 1294 | accounts-trips |
| `/api/auth/logout` | exact | POST | 1304 | accounts-trips |
| `/api/auth/me` | exact | GET | 1305 | accounts-trips, admin-operations |
| `/api/admin/bootstrap` | exact | POST | 1306 | admin-operations |
| `/api/partner/applications` | exact | POST | 1319, 1516 | affiliate-partners |
| `/api/visa/reports` | exact | GET, POST | 1394, 1399 | accounts-trips, visa-immigration |
| `/api/visa/alerts` | exact | GET | 1417 | accounts-trips, visa-immigration |
| `/api/admin/visa/rules` | exact | GET, POST | 1436, 1441 | admin-operations |
| `/api/wallet` | exact | GET, POST | 1483, 1491 | wallet-budget |
| `/api/partner/postback` | exact | POST | 1516, 2042 | affiliate-partners |
| `/api/flight-notifications` | exact | GET | 1519 | accounts-trips |
| `/api/flight-price-alerts` | exact | GET, POST | 1529, 1533 | flight-intelligence |
| `/api/safe-trip/contacts` | exact | GET | 1574 | safety-emergency |
| `/api/safe-trip/invite` | exact | POST | 1578 | safety-emergency |
| `/api/safe-trip/share/start` | exact | POST | 1608 | safety-emergency |
| `/api/safe-trip/share/location` | exact | POST | 1623 | safety-emergency |
| `/api/safe-trip/share/stop` | exact | POST | 1633 | safety-emergency |
| `/api/safe-trip/shares` | exact | GET | 1639 | safety-emergency |
| `/api/trips` | exact | GET, POST | 1646, 1659, 1662 | accounts-trips |
| `/api/traveler/profile` | exact | GET, PUT, DELETE | 1357, 1365, 1386 | accounts-trips |
| `/api/traveler/profile/ai-sharing` | exact | PATCH | 1376 | accounts-trips |
| `/api/admin/legal/sources` | exact | GET | 1696 | admin-operations |
| `/api/admin/legal/source-sync-failures` | exact | GET | 1702 | admin-operations |
| `/api/admin/legal/source-sync/run` | exact | POST | 1712 | admin-operations |
| `/api/admin/legal/source-candidates` | exact | GET | 1784 | admin-operations |
| `/api/admin/legal/source-candidates/review` | exact | POST | 1790 | admin-operations |
| `/api/admin/legal/discover` | exact | POST | 1799 | admin-operations |
| `/api/admin/legal/changes` | exact | GET | 1817 | admin-operations |
| `/api/admin/legal/changes/review` | exact | POST | 1823 | admin-operations |
| `/api/admin/legal/check` | exact | POST | 1832 | admin-operations |
| `/api/admin/partner-applications` | exact | GET | 1852 | admin-operations |
| `/api/admin/affiliate/sync` | exact | POST | 1878 | affiliate-partners, admin-operations |
| `/api/admin/audit-logs` | exact | GET | 1886 | admin-operations |
| `/api/admin/notifications` | exact | GET | 1902 | admin-operations |
| `/api/admin/notifications/` | prefix | Not explicit on matcher line | 1908 | admin-operations |
| `/api/admin/settings` | exact | GET, PUT | 1915, 1923 | admin-operations |
| `/api/admin/users/status` | exact | POST | 1931 | admin-operations |
| `/api/admin/metric-details` | exact | GET | 1944 | admin-operations |
| `/api/admin/reports` | exact | GET | 1971 | admin-operations |
| `/api/admin/overview` | exact | GET | 2000 | admin-operations |
| `/api/admin/users` | exact | GET | 2019 | admin-operations |
| `/api/admin/users/role` | exact | POST | 2032 | admin-operations |
| `/api/admin/travel-safe/registry` | exact | GET | 1769 | travel-safe-governance |
| `/api/admin/travel-safe/registry/review` | exact | POST | 1775 | travel-safe-governance |

| `/api/safe-trip/` | prefix | Authentication required before Safe Trip handlers | 1573 | safety-emergency |
| `/api/trips/{id}` | regex | PUT/DELETE on authenticated owner trip | 1645 | accounts-trips |
## Remaining per-route audit gates

- Confirm allowed methods and explicit 405 behavior for unsupported methods.
- Confirm public, authenticated-user, admin, super-admin and webhook-secret requirements.
- Confirm Origin/CSRF/CORS behavior and rate limits.
- Confirm request validation, response schema and stable error codes.
- Confirm D1 reads/writes are scoped to the authenticated owner and required migrations are applied in staging.
- Confirm provider calls, timeouts, quota handling, retries and evidence provenance.
- Add positive and negative integration tests for every security-sensitive route.

## Limitations

This inventory parses literal `path ===`, `path ==` and `path.startsWith()` expressions. It does not perform full AST/data-flow analysis and may not capture dynamically assembled paths or indirect dispatch. Method conditions are same-line hints only. Registry ownership establishes documentation consistency, not authorization correctness.
