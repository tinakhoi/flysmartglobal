# Worker API route inventory (source-derived)

Generated from `worker/src/index.js` at branch `build/global-integrated-platform`.
This inventory records route matchers and explicit method checks found in source. API and webhook route ownership is contract-tested against `config/platform-module-registry.json`, including shared infrastructure routes. It does **not** infer authentication correctness, payload schemas, D1 ownership isolation, provider success or business acceptance.

| Route matcher | Match | Method check on same source line | Source line | Owning module(s) |
|---|---|---|---:|---|
| `/hooks/flights` | exact | Not explicit on same line | 202 | Shared infrastructure (`sharedApi`) |
| `/api/health` | exact | GET | 206 | Shared infrastructure (`sharedApi`) |
| `/api/emergency/geocode` | exact | Not explicit on same line | 228 | safety-emergency |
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
| `/api/visa/reference-data` | exact | Not explicit on same line | 532 | visa-immigration |
| `/api/visa/official-portals` | exact | GET | 526 | visa-immigration |
| `/api/admin/visa/application-offices` | prefix | Not explicit on same line | 565 | admin-operations |
| `/api/admin/visa/application-routes` | prefix | Not explicit on same line | 565 | admin-operations |
| `/api/visa/applications` | exact | GET | 567 | visa-immigration |
| `/api/visa/application-offices` | exact | GET | 581 | visa-immigration |
| `/api/admin/visa/application-offices` | exact | POST | 599 | admin-operations |
| `/api/admin/visa/application-routes` | exact | POST | 609 | admin-operations |
| `/api/admin/visa/application-routes/` | prefix | Not explicit on same line | 624 | admin-operations |
| `/api/admin/visa/application-offices/` | prefix | Not explicit on same line | 652 | admin-operations |
| `/api/aviation/airports` | exact | GET | 677 | flight-intelligence |
| `/api/aviation/flight-status` | exact | GET | 700 | flight-intelligence |
| `/api/aviation/airlines` | exact | GET | 731 | flight-intelligence |
| `/api/aviation/oag-flights` | exact | GET | 757 | Unmapped / shared |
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
| `/api/chat` | exact | Not explicit on same line | 1083 | ai-assistant-visual |
| `/api/destination/intelligence` | exact | POST | 1079 | destination-intelligence |
| `/api/visa/assistant` | exact | POST | 1104 | visa-immigration |
| `/api/flights/price-calendar` | exact | GET | 1126 | flight-intelligence |
| `/api/auth/register` | exact | POST | 1144 | accounts-trips |
| `/api/auth/login` | exact | POST | 1155 | accounts-trips |
| `/api/auth/logout` | exact | POST | 1168 | accounts-trips |
| `/api/auth/me` | exact | GET | 1169 | accounts-trips, admin-operations |
| `/api/admin/bootstrap` | exact | POST | 1170 | Unmapped / shared |
| `/api/partner/applications` | exact | POST | 1340 | affiliate-partners |
| `/api/visa/reports` | exact | POST | 1223 | accounts-trips, visa-immigration |
| `/api/visa/alerts` | exact | GET | 1241 | accounts-trips, visa-immigration |
| `/api/admin/visa/rules` | exact | POST | 1265 | admin-operations |
| `/api/wallet` | exact | POST | 1315 | wallet-budget |
| `/api/partner/postback` | exact | POST | 1736 | affiliate-partners |
| `/api/` | prefix | POST | 1340 | flight-intelligence, destination-intelligence, accounts-trips, safety-emergency, visa-immigration, affiliate-partners, localization-translation, ai-assistant-visual, admin-operations, wallet-budget, global-content-search |
| `/api/flight-notifications` | exact | GET | 1343 | accounts-trips |
| `/api/flight-price-alerts` | exact | POST | 1357 | flight-intelligence |
| `/api/safe-trip/contacts` | exact | GET | 1382 | safety-emergency |
| `/api/safe-trip/invite` | exact | POST | 1386 | safety-emergency |
| `/api/safe-trip/share/start` | exact | POST | 1410 | safety-emergency |
| `/api/safe-trip/share/location` | exact | POST | 1425 | safety-emergency |
| `/api/safe-trip/share/stop` | exact | POST | 1431 | safety-emergency |
| `/api/safe-trip/shares` | exact | GET | 1437 | safety-emergency |
| `/api/trips` | exact | POST | 1446 | accounts-trips |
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
| `/api/admin/notifications/` | prefix | Not explicit on same line | 1610 | admin-operations |
| `/api/admin/settings` | exact | PUT | 1623 | admin-operations |
| `/api/admin/users/status` | exact | POST | 1631 | admin-operations |
| `/api/admin/metric-details` | exact | GET | 1643 | admin-operations |
| `/api/admin/reports` | exact | GET | 1669 | admin-operations |
| `/api/admin/overview` | exact | GET | 1697 | admin-operations |
| `/api/admin/users` | exact | GET | 1715 | admin-operations |
| `/api/admin/users/role` | exact | POST | 1727 | admin-operations |

## Audit rules still required per route

- Confirm accepted HTTP methods, including explicit 405 behavior for unsupported methods.
- Confirm anonymous/public, authenticated-user, admin, super-admin and webhook-secret requirements.
- Confirm Origin/CSRF/CORS behavior and rate limits.
- Confirm request validation, response schema and stable error codes.
- Confirm D1 reads/writes are scoped to the authenticated owner and migrations exist in staging.
- Confirm provider calls, timeouts, quota handling, retries and provenance.
- Add positive and negative integration tests for every security-sensitive route.

## Known limitation

The route list is source-derived and some handlers use dynamic prefixes or combined conditions. The same-line method column is a hint, not a complete AST interpretation. It must be reconciled against runtime tests and handler logic before release.
