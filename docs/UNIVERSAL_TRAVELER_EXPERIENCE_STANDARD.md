# FLYSMARTGLOBAL — Universal Traveler Experience Standard

Updated: 2026-12-24  
Applies to: public website, mobile web, future native applications, destination pages, partner-facing journeys and support flows.

## Product promise
A first-time visitor should understand what FLYSMARTGLOBAL does, find a relevant travel task quickly, understand whether a service is actually available, and know what happens next. The experience must be useful without requiring the visitor to understand the platform's internal modules.

## Universal usability principles
1. **Guest-first discovery:** browsing destinations, reading guides, viewing safety information and comparing public services must not require an account. Request sign-in only when a feature genuinely needs an identified user (for example, synchronizing private trips across devices).
2. **One obvious next step:** each screen has a clear primary action. Avoid multiple competing primary CTAs, unexplained acronyms and technical language.
3. **Search before catalog overload:** make global search discoverable; group secondary functions by traveler intent instead of exposing every module on the home screen.
4. **Plain-language service states:** distinguish Available, Partner Integration in Progress, Coming Soon, and temporarily unavailable. Explain what a traveler can do now and who provides the actual service.
5. **No false certainty:** never imply live flight data, rescue dispatch, verified business status, provider inventory, price, booking, payment, visa outcome or commission unless evidence supports that exact claim.
6. **International by design:** EN/ES/VI labels and messages remain consistent; locale changes do not break navigation or reset a visitor's task. Use local date/time/currency only when country/locale is known; explain assumptions.
7. **Accessible interaction:** target WCAG 2.2 AA for contrast, semantic structure, keyboard operation, visible focus, screen-reader names, text zoom/reflow, reduced motion, error identification and form labels. Do not use color alone to convey state.
8. **Touch-friendly mobile:** use comfortable hit areas, stable bottom navigation, safe-area spacing, readable typography and overlays that can always be dismissed. Avoid hover-only functionality.
9. **Low-bandwidth resilience:** essential text and navigation remain usable if third-party widgets, maps, images or scripts are slow, blocked or unavailable. Show useful fallback/error states rather than blank space.
10. **Privacy and user control:** no unsolicited GPS, no unnecessary account wall, no sensitive travel document collection in general forms, clear consent and simple ways to correct or remove user-submitted data.
11. **Trust at the decision point:** show affiliate/referral disclosures near outbound actions; explain that travel providers handle their own bookings, payment, changes and refunds.
12. **Consistent recovery:** every form, search and workflow has loading, success, empty, validation, error and retry states where applicable; never erase user input after a recoverable failure.

## Core traveler journeys to accept
- Find a flight or destination from the home page and understand the provider hand-off.
- Discover accommodation, ground transport, airport transfer, tours, insurance, eSIM and local services by destination.
- Create and revisit a trip without accidentally exposing private trip data.
- Find official safety and emergency resources for the selected destination, with source and last-checked date.
- Find visa/immigration/driving information with jurisdiction, official source, date checked and clear non-legal-advice boundary.
- Contact support, receive a ticket reference, and see truthful email-delivery status.
- Understand crypto/money information as informational/referral only; no FSG custody, exchange or payment execution.

## Definition of done for every traveler-facing feature
- Clear user problem and audience; no duplicate entry point without a reason.
- Mobile-first design and desktop regression.
- EN/ES/VI coverage for user-facing labels, errors and empty states.
- Accessible semantic controls, keyboard path, focus handling and readable contrast.
- Loading/empty/error/retry/success states and safe behavior when third-party integrations fail.
- Accurate service state, source/freshness information and commercial disclosure.
- Privacy review and authorization checks for user-owned or admin data.
- Automated tests plus browser/device evidence; explicitly mark unavailable tests Not Tested.

## Release guardrails
This standard does not authorize production deployment, external spending, provider activation, data import or database migration. Those remain separately approval-gated. No feature is considered complete from screenshots or visual appearance alone; its primary user journey must work and be tested.
