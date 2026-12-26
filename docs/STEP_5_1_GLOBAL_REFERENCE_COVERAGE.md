# Step 5.1 global visa, airport and airline reference coverage

## Global visa and immigration reference catalogue

- The live Worker catalogue combines TravelRequirements.info destination and passport datasets and Passport Privilege eVisa/eTA portal candidates.
- The reference provider reports 199 destination countries, 199 passport nationalities, and 39,601 passport/destination matrix rows. These are external reference records, not 39,601 FLYSMARTGLOBAL-verified legal decisions.
- Each destination's primary source list is exposed separately with its provider's last-verification metadata and CC BY 4.0 attribution.
- worker/src/global-visa-catalogue.js incrementally registers only source entries typed by the upstream provider as government or intergovernmental sources. The Worker processes 30 destination records per hourly source-sync run; a full initial pass takes roughly 7 hours for 199 destinations. After a complete pass it pauses the hourly import for seven days, then performs a weekly refresh. The existing six-hour platform schedule continues to run legal monitoring, AI source discovery and other scheduled services separately.
- Imported source links remain needs_recheck under the legal-source schema. They are candidates for monitoring, not verified visa rules, application procedures, fees or consular jurisdiction. A human reviewer must inspect the source and record a review before any legal update or rule is published.
- The sync cursor is stored in visa_reference_sync_state and is safe to resume between scheduled runs.

## Visa / residence document selector

- data/visa-document-types-global.json supplies multilingual EN/ES/VI document labels, broad rule-recognition groups, document types and issuing-country scopes.
- The specific document selector is filtered by the selected issuing country and includes general global classes plus known country-specific examples.
- Permanent residence is represented as a distinct document type, including U.S. Green Card, Canada PR Card, UK ILR, EU long-term resident status, Australia PR, New Zealand resident status, Mexico permanent residence and other country equivalents.
- The broad category used by the rule engine is stored separately from the selected specific class. This prevents a label such as "U.S. Green Card" from breaking a broad immigration/permanent-residence rule match.
- Each document row has its own status, issuing country, issue/expiry dates, entry count, entries used and whether it has been used to enter the issuing country. Refused, suspended, revoked and lost/stolen states are not treated as valid.

## Airports and airlines

- Country pickers use the ISO country/territory list already bundled in visa-immigration.js. Airport lookups are country-first and paginated from FreeAirportDB / OurAirports (CC BY 4.0). Airport coverage and IATA/ICAO availability vary by country; this community dataset is not an official airport register.
- The airport and airline GET routes are public reference endpoints with per-IP rate limits; they do not require a traveler to create an account.
- The airline search uses the OpenFlights-derived dataset distributed by staticdata.dev under ODbL 1.0. The UI retains the separate 86-carrier CC0 local fallback. The ODbL-derived list is community-maintained, not an official daily IATA database; attribution and ODbL share-alike obligations must be respected for database adaptations.
- A carrier reference record does not establish that an airline currently operates a route. No future flight number or timetable is fabricated. Live schedules remain disabled until a source with clear commercial-use rights is connected.

## Required verification after deployment

1. Run the Worker migration for the global visa source sync cursor.
2. Confirm /api/visa/global-catalogue returns at least 120 destinations and 120 passport nationalities.
3. Confirm /api/aviation/airports?country=US is publicly accessible and returns a provider status.
4. Confirm /api/aviation/airlines?search=american is publicly accessible and returns IATA/ICAO-coded records or an explicit provider-unavailable fallback.
5. Confirm the scheduled sync advances its cursor and the number of source countries grows. Do not declare 120+ official sources monitored until the live /api/legal/coverage count proves it.
6. Keep all imported source links in needs_recheck until a human reviewer validates the agency, jurisdiction, current URL and relevant legal topic.
