# Worker API route inventory (regenerated from current source)

Generated from `worker/src/index.js` plus the delegated `worker/src/merchant-registration.js` module on the Step 5.6 integration branch. Delegated module paths are listed separately because the top-level Worker dispatches them through one authenticated module handler. This is a source-derived inventory, not a security certification or live-provider verification.

- Top-level Worker literal exact, `startsWith` and regex route matchers: **91** (82 exact, 8 prefix, 1 regex). Delegated merchant registration module matchers: **7** (3 exact, 4 regex).
- Unmapped matcher owners: **0**.
- Methods are listed only when a method comparison appears on the same source line. A missing method here does not mean the endpoint is method-agnostic; inspect its surrounding handler.
- The broad `/api/` matcher is an authentication middleware guard, not a standalone endpoint.

| Route matcher | Match type | Same-line method condition | Source line(s) | Registry owner |
|---|---|---|---:|---|
| `/hooks/flights` | exact | Not explicit on matcher line | 202 | sharedApi |
| `/api/health` | exact | GET | 206 | sharedApi |
| `/api/emergency/geocode` | exact | POST | 220, 228 | safety-emergency |
| `/api/emergency/nearby` | exact | POST | 220 | safety-emergency |
| `/api/affiliate/click` | exact | POST | 326 | affiliate-partners |
| `/api/travel-safety/sources` | exact | GET | 344 | safety-emergency |
| `/api/legal/sources` | exact | GET | 352 | visa-immigration, global-content-search |
| `/api/legal/updates` | exact | GET | 377 | visa-immigration |
| `/api/legal/coverage` | exact | GET | 382 | visa-immigration |
| `/api/visa/global-catalogue` | exact | GET | 425 | visa-immigration |
| `/api/visa/crosscheck` | exact | GET | 487 | visa-immigration |
| `/api/visa/intelligence` | exact | GET | 510 | visa-immigration |
| `/api/visa/document-types` | exact | GET | 521 | visa-immigration |
| `/api/visa/official-portals` | exact | GET | 526 | visa-immigration |
| `/api/visa/reference-data` | exact | GET | 526, 532 | visa-immigration |
| `/api/admin/visa/application-offices` | prefix | Not explicit on matcher line | 565 | admin-operations |
| `/api/admin/visa/application-routes` | prefix | Not explicit on matcher line | 565 | admin-operations |
| `/api/visa/applications` | exact | GET | 567 | visa-immigration |
| `/api/visa/application-offices` | exact | GET | 581 | visa-immigration |
| `/api/admin/visa/application-offices` | exact | GET, POST | 589, 599 | admin-operations |
| `/api/admin/visa/application-routes` | exact | GET, POST | 594, 609 | admin-operations |
| `/api/admin/visa/application-routes/` | prefix | Not explicit on matcher line | 624 | admin-operations |
| `/api/admin/visa/application-offices/` | prefix | Not explicit on matcher line | 652 | admin-operations |
| `/api/aviation/airports` | exact | GET | 677 | flight-intelligence |
| `/api/aviation/flight-status` | exact | GET | 700 | flight-intelligence |
| `/api/aviation/airlines` | exact | GET | 731 | flight-intelligence |
| `/api/aviation/oag-flights` | exact | GET | 757 | flight-intelligence |
| `/api/aviation/providers` | exact | GET | 802 | flight-intelligence |
| `/api/aviation/schedule-provider-status` | exact | GET | 810 | flight-intelligence |
| `/api/aviation/airport-arrivals` | exact | GET | 818 | flight-intelligence |
| `/api/visa/coverage` | exact | GET | 911 | visa-immigration |
| `/api/visa/check` | exact | POST | 915 | visa-immigration |
| `/api/website-translation` | exact | GET | 925 | localization-translation |
| `/api/translate/languages` | exact | GET | 927 | localization-translation |
| `/api/vision/assistant` | exact | POST | 932 | ai-assistant-visual |
| `/api/translate` | exact | POST | 963 | localization-translation |
| `/api/global-news` | exact | GET | 1018 | global-content-search |
| `/api/global-search` | exact | POST | 1024 | global-content-search |
| `/api/chat` | exact | POST | 1079, 1083 | ai-assistant-visual |
| `/api/destination/intelligence` | exact | POST | 1079 | destination-intelligence |
| `/api/visa/assistant` | exact | POST | 1104 | visa-immigration |
| `/api/flights/price-calendar` | exact | GET | 1126 | flight-intelligence |
| `/api/auth/register` | exact | POST | 1144 | accounts-trips |
| `/api/auth/login` | exact | POST | 1155 | accounts-trips |
| `/api/auth/logout` | exact | POST | 1168 | accounts-trips |
| `/api/auth/me` | exact | GET | 1169 | accounts-trips, admin-operations |
| `/api/admin/bootstrap` | exact | POST | 1170 | admin-operations |
| `/api/partner/applications` | exact | POST | 1179, 1340 | affiliate-partners |
| `/api/visa/reports` | exact | GET, POST | 1218, 1223 | accounts-trips, visa-immigration |
| `/api/visa/alerts` | exact | GET | 1241 | accounts-trips, visa-immigration |
| `/api/admin/visa/rules` | exact | GET, POST | 1260, 1265 | admin-operations |
| `/api/wallet` | exact | GET, POST | 1307, 1315 | wallet-budget |
| `/api/partner/postback` | exact | POST | 1340, 1736 | affiliate-partners |
| `/api/flight-notifications` | exact | GET | 1343 | accounts-trips |
| `/api/flight-price-alerts` | exact | GET, POST | 1353, 1357 | flight-intelligence |
| `/api/safe-trip/contacts` | exact | GET | 1382 | safety-emergency |
| `/api/safe-trip/invite` | exact | POST | 1386 | safety-emergency |
| `/api/safe-trip/share/start` | exact | POST | 1410 | safety-emergency |
| `/api/safe-trip/share/location` | exact | POST | 1425 | safety-emergency |
| `/api/safe-trip/share/stop` | exact | POST | 1431 | safety-emergency |
| `/api/safe-trip/shares` | exact | GET | 1437 | safety-emergency |
| `/api/trips` | exact | GET, POST | 1443, 1446 | accounts-trips |
| `/api/traveler/profile` | exact | GET, PUT, DELETE | 1245, 1252, 1272 | accounts-trips |
| `/api/traveler/profile/ai-sharing` | exact | PATCH | 1262 | accounts-trips |
| `/api/admin/legal/sources` | exact | GET | 1480 | admin-operations |
| `/api/admin/legal/source-sync-failures` | exact | GET | 1484 | admin-operations |
| `/api/admin/legal/source-sync/run` | exact | POST | 1492 | admin-operations |
| `/api/admin/legal/source-candidates` | exact | GET | 1523 | admin-operations |
| `/api/admin/legal/source-candidates/review` | exact | POST | 1527 | admin-operations |
| `/api/admin/legal/discover` | exact | POST | 1534 | admin-operations |
| `/api/admin/legal/changes` | exact | GET | 1540 | admin-operations |
| `/api/admin/legal/changes/review` | exact | POST | 1544 | admin-operations |
| `/api/admin/legal/check` | exact | POST | 1551 | admin-operations |
| `/api/admin/partner-applications` | exact | GET | 1559 | admin-operations |
| `/api/admin/affiliate/sync` | exact | POST | 1585 | affiliate-partners, admin-operations |
| `/api/admin/audit-logs` | exact | GET | 1590 | admin-operations |
| `/api/admin/notifications` | exact | GET | 1605 | admin-operations |
| `/api/admin/notifications/` | prefix | Not explicit on matcher line | 1610 | admin-operations |
| `/api/admin/settings` | exact | GET, PUT | 1616, 1623 | admin-operations |
| `/api/admin/users/status` | exact | POST | 1631 | admin-operations |
| `/api/admin/metric-details` | exact | GET | 1643 | admin-operations |
| `/api/admin/reports` | exact | GET | 1669 | admin-operations |
| `/api/admin/overview` | exact | GET | 1697 | admin-operations |
| `/api/admin/users` | exact | GET | 1715 | admin-operations |
| `/api/admin/users/role` | exact | POST | 1727 | admin-operations |
| `/api/admin/travel-safe/registry` | exact | GET | 1785 | travel-safe-registry |
| `/api/admin/travel-safe/registry/review` | exact | POST | 1791 | travel-safe-registry |
| `/api/merchant/` | prefix | Non-GET writes receive per-user atomic rate limit before module dispatch | 1521 | merchant-registration |

| `/api/safe-trip/` | prefix | Authentication required before Safe Trip handlers | 1529 | safety-emergency |
| `/api/trips/{id}` | regex | PUT/DELETE on authenticated owner trip | 1601 | accounts-trips |
| `/api/admin/merchant-applications` | prefix | Admin/Super Admin gate and atomic read/review rate limit before module dispatch | 1525 | merchant-registration |

## Delegated merchant registration module routes

These route matchers are defined in `worker/src/merchant-registration.js` and dispatched only after the shared Worker authentication gate. Business records and branches are owner-scoped through active `business_members` membership; application review is Admin/Super Admin-only, with explicit human review events.

| Route matcher | Match type | Method | Source line(s) | Registry owner |
|---|---|---|---:|---|
| `/api/merchant/categories` | exact | GET | 34 | merchant-registration |
| `/api/merchant/businesses` | exact | GET, POST | 43, 51 | merchant-registration |
| `/api/merchant/businesses/{businessId}` | regex | GET | 108 | merchant-registration |
| `/api/merchant/businesses/{businessId}/branches` | regex | GET, POST | 124 | merchant-registration |
| `/api/merchant/businesses/{businessId}/submit` | regex | POST | 158 | merchant-registration |
| `/api/admin/merchant-applications` | exact | GET | 190 | merchant-registration |
| `/api/admin/merchant-applications/{applicationId}/review` | regex | POST | 206 | merchant-registration |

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
