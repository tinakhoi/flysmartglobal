# Step 5.1 — Visa rule engine and AI assistant

## Current implementation in this release
- D1 migration `0015_visa_rule_engine.sql` adds versioned visa, third-country document recognition, transit, airline-boarding and border-entry rule records.
- No sample or invented visa rules are seeded. The registry starts empty until an authorized reviewer checks a real official source and approves a rule.
- `GET /api/visa/coverage` reports the count and types of currently effective, human-verified rules. It does not imply country-wide or global coverage.
- `POST /api/visa/check` validates passport nationality/type, residence, destination, purpose, departure date, declared third-country visa/residence-permit metadata, airline code and transit-leg conditions. It processes inputs transiently and does not store the traveler profile.
- The check evaluates only rules whose status is `verified` and whose effective dates include the departure date. It returns separate visa, transit, airline and border results.
- A matching record is labelled `VERIFIED_RULE_REFERENCE_FOUND` with `REVIEW_REQUIRED`; it is not an approval, boarding authorization or admission guarantee. No match returns `NOT_YET_VERIFIED`.
- `POST /api/visa/assistant` is grounded only in human-reviewed published updates and human-verified rules. It refuses to invent answers when there is no reviewed evidence. It is rate-limited and does not save the question.
- Admin endpoints create draft rules and require explicit manual-source-review confirmation before a rule can enter the public checker. Every review creates a version snapshot and audit event.

## Rule-authoring controls
- Use ISO 3166-1 alpha-2 country codes; use `*` only for an intentionally broad rule dimension.
- Add the official government or authorized-carrier source URL, exact effective date, rule summary, and any third-country-document or route conditions.
- Draft, future-effective, conflicting, withdrawn, expired and unverified records never affect the live traveler check.
- A rule may be marked verified only after an authorized administrator has checked the source text, its audience, legal scope and effective dates. A source URL alone is not evidence of a rule.
- Keep separate records for entry visa, third-country recognition, transit, airline document checks and border-entry requirements. Do not infer one from another.

## Important remaining data dependencies
- This release supplies the versioned rules infrastructure and fail-closed evaluator, not a populated worldwide visa database.
- There are currently no verified rules seeded by this migration. Until official rules are independently collected, reviewed and entered, the correct traveler result is `NOT_YET_VERIFIED`.
- Global embassy/VAC office-level coverage, structured fees and processing-time datasets, saved-trip change alerts and full guide content require their own verified datasets and acceptance tests. Do not display invented addresses, fees, processing times or provider authorization.
- IATA Timatic, Sherpa or another licensed rules provider must be assessed for contractual access, coverage, update cadence, redistribution rights and cost before treating a global rules database as complete.

## API contracts
- `GET /api/visa/coverage`
- `POST /api/visa/check`
- `POST /api/visa/assistant`
- `GET /api/admin/visa/rules` (admin only)
- `POST /api/admin/visa/rules` (admin only; creates draft)
- `POST /api/admin/visa/rules/:id/review` (admin only; explicit source review required for verification)

No passport number, document scan, payment information or full identity document is requested or stored by these APIs.
