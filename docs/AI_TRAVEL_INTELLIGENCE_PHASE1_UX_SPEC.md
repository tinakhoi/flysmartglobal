# FlySmartGlobal AI Travel Intelligence — Phase 1 UI/UX reconstruction

Status: prototype and form audit only. This is not a live visa decision service and does not replace the current Pre-Booking Check until owner approval.

## Product flow
Enter travel information once → SEARCH → structured travel-assessment report → contextual AI assistant. One canonical journey object is the source for the report and subsequent chat. No duplicate re-entry between sections.

## Current Pre-Booking Check audit

Source inspected: `pre-booking-visa-check.js` on `build/global-integrated-platform`.

### Keep, but reorganize
- Passport nationality and passport type: required.
- Passport expiry: optional, shown in Passport section.
- Legal residence and additional nationality: optional.
- Final destination, departure date and length of stay: required.
- Destination airport: optional.
- Existing visa / residence documents: optional, repeatable and explicitly customer-reported.
- Transit airports: repeatable, each stop assessed independently.
- Ticket / baggage / transfer conditions: retained but moved into each transit stop, because different stops can have different conditions.
- SEARCH: one primary action after the trip details.

### Remove from the primary intake or defer to advanced details
- Free-text transit itinerary plus a second structured airport picker: duplicates transit capture and creates inconsistent routeLegs. Replace with one structured multi-stop editor. Import/paste itinerary can be a later convenience, not a second data source.
- Global airline directory search, separate verify-flight action and scheduled-flight dropdown: not required to determine the initial visa/transit route in all cases. Move flight number and airline into optional “Flight details (if known)” advanced disclosure. Never make a guessed or community airline reference look verified.
- Default transit mode applied to every stop: remove. Ask airside/immigration status independently for each stop.
- One global set of route flags applied to every transit leg: remove. Ticket split, self-transfer, baggage re-check, terminal/airport change and overnight are per-stop attributes.
- Generic “document type” plus specific category selector plus free-text category: consolidate into document kind (Visa / Residence permit / Permanent residence / Other) and one optional exact category/name field.
- Issue date, entry count, entries used and “used to enter issuing country” are not first-stage required fields. Move to optional advanced details because only ask when a rule or a specific follow-up requires it.
- “Add up to 10 documents” should be a practical repeatable list with clear document type and expiry; no document numbers or uploads.
- Separate additional-nationality result panel is retained only when a second nationality was supplied; it must be clearly a separate passport assessment, not merged with the selected passport result.
- Current AI question asks only a general official-source question and sends nationality + destination without the submitted journey. This is not contextual trip chat. Replace later with session/report-bound chat; Phase 1 only defines its placement and context contract.

### Missing fields to add
- Stay duration unit and purpose: required stay length (days) and purpose (Tourism, Business, Family/Friends, Transit, Other).
- Existing visa question: Yes / No / Not sure, with conditional visa fields.
- Residence card question: Yes / No / Not sure, with conditional permit fields.
- Transit stop fields: country, airport, date if known, airside / immigration / not sure, baggage re-check, airport or terminal change, one booking / separate tickets, overnight / not sure.
- Passport category should match requested Ordinary / Diplomatic / Official-Service / Other; refugee or travel-document types can be under Other/advanced and must not be silently treated as ordinary.
- Customer-reported vs verified labels in the report.

## Proposed screen inventory
1. Travel details — passport, residence, destination, dates and purpose.
2. Documents — existing visa and residence permit, each conditional and repeatable.
3. Transit route — repeatable stop cards with independent transfer conditions.
4. Review & SEARCH — concise summary, privacy note, one primary action.
5. Assessment report — overall status plus destination, documents, residence, each transit stop, documents checklist and official evidence.
6. Ask AI — chat attached to the exact assessment session; context updates only when a new SEARCH is submitted.

## Responsive behavior
- Desktop: two-column form (main fields + compact trip summary); transit cards full width.
- Tablet: two columns where labels and controls remain readable; one column for complex document cards.
- Mobile: single column, large touch targets, sticky bottom SEARCH action, expandable optional/advanced groups, no horizontal scrolling.
- Keyboard and screen-reader support: explicit labels, fieldset/legend, focus management, live validation, error summary, visible focus, accessible disclosure controls.

## Data and trust contract
- Never request passport number, visa number, residence-card number or routine document uploads.
- Customer-entered documents are labelled Customer-reported / not independently verified.
- Verified rule evidence must carry source name, exact URL, relevant excerpt, last checked timestamp, status and approval provenance.
- Missing, stale, conflicting or unverified evidence maps to Further verification required; never infer visa-free.
- “Eligible” is a bounded indication based on the verified checks only, not a guarantee of airline boarding or border admission.
- Search must submit one normalized journey payload; the later report and chat must reuse the same assessment/session ID and context.
- No persistence or cross-module sharing without explicit opt-in. A future account profile needs owner-scoped access, view/edit/export/delete and retention/revocation controls.

## Phase 1 acceptance checklist
- [ ] All mandatory fields validate; optional fields remain optional.
- [ ] Visa and residence conditional fields show/hide correctly.
- [ ] Multiple transit stops can be added, edited and removed independently.
- [ ] Per-stop ticket, baggage, airport/terminal and overnight conditions do not leak to other stops.
- [ ] No duplicate free-text and structured transit inputs.
- [ ] No document identifiers or upload requirement.
- [ ] Desktop, tablet and 320px mobile layout verified in browser.
- [ ] Prototype clearly distinguishes design preview from live API results.
- [ ] Owner reviews and approves UI/UX before replacing the current intake or starting the new backend implementation.

## Phase boundaries
Phase 1 delivers prototype, field contract, screen flow and frontend acceptance. It does not claim live rule coverage, provider licensing, visa decisions, persistent traveler profile, AI session storage or production readiness. Phase 2+ starts only after Phase 1 approval.
