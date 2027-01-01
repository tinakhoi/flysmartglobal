# Step 5.5 — Mobile-First Homepage, Global Search & Navigation

Status: **PARTIAL / NOT ACCEPTED — 5.5.1 audit, 5.5.2 prototype and first 5.5.3 integration slice validated on Preview; 5.5.4 hardening is being extended; visual owner review and complete 15-locale acceptance remain open.**

## Owner-approved experience

The homepage must feel clean, modern, professional and intuitive on a phone. It must not look like a desktop page compressed to a narrow viewport. The primary global search must be immediately visible without hunting through long sections or opening a floating overlay first.

Approved hero copy:
- Heading: **Where Do You Want to Go?**
- Supporting line: **Everything You Need for Your Next Journey.**

## Target mobile information architecture

1. Compact header: brand, language/currency controls and account access without crowding.
2. Hero + prominent global search: one clear starting point for flights, hotels, destinations and travel services.
3. Quick Booking: Flights and Hotels as the first high-priority actions.
4. Explore Services / View All: grouped, scannable service categories; use a two-column card grid only where labels remain readable.
5. AI Travel Assistant and My Trip: clear, separate actions with no overlap with search controls.
6. More Travel Services: secondary services grouped rather than presented as a long unstructured list.
7. Destination Discovery: curated destination content after the primary search and booking actions.
8. Grow with FLYSMARTGLOBAL / Business Partners: lower-page secondary content.
9. Persistent bottom navigation: **HOME / EXPLORE / MY TRIP / SAFETY / ACCOUNT**.

Desktop and tablet may expand the same hierarchy into wider layouts; they must not become a separate, inconsistent product.

## Search interaction requirements

- The global search is prominent on initial load and is not hidden behind a floating button.
- Search entry supports the platform's intended categories: flights, hotels, destination discovery and travel services. It routes to existing working modules; it must not fabricate search results or imply inactive providers are live.
- Flight-specific detailed inputs remain in the flight-search module; avoid duplicating the same fields in multiple search bars.
- Search windows/popups must open and close predictably, have a visible close action, support Escape and backdrop dismissal where appropriate, keep focus accessible, and never cover essential navigation or trap the user.
- On small screens, controls use large touch targets, readable labels, safe-area-aware spacing and no horizontal overflow.
- Avoid stacked duplicate search bars, competing floating buttons, overlapping AI launchers or modals that obscure content.
- Preserve locale, currency, affiliate attribution, existing flight-search integration and all existing working routes.

## Required screen-flow prototype

Review this journey before changing the live homepage:
**Home → Global Search → Search Category → Existing Service / Search Results → Service Detail**.

Also prototype the home quick actions and the five-item bottom navigation. Prototype must use the real current route inventory and clearly label unavailable/inactive services.

## Delivery substeps

- **5.5.1 — Audit and information architecture:** inventory current homepage sections, duplicate search entry points, floating controls, routes, mobile nav and active/inactive services. Map each element to keep, move, consolidate or remove.
- **5.5.2 — Mobile-first prototype:** create the Home → Explore → Service Category → Service Detail prototype at 320px, 360px, 390px and tablet/desktop breakpoints. Review visual hierarchy and interactions before implementation.
- **5.5.3 — Homepage and global-search redesign:** implement the approved hierarchy, hero copy, global search, quick booking, service discovery and bottom navigation while preserving existing integrations.
- **5.5.4 — Search/popover and navigation hardening:** verify open/close, Escape/backdrop, focus, scrolling, safe areas, sticky elements, no overlap, no duplicate triggers and no horizontal overflow.
- **5.5.5 — Acceptance and rollout gate:** run browser tests on small Android-sized viewports and desktop, test all existing search routes and EN/ES/VI plus all 15 locale routing, compare screenshots, review accessibility and regression results. Keep the change in Preview until owner acceptance; do not replace Production homepage without explicit approval.

## Acceptance criteria

- At 320px width, the hero and global search are visible near the top without horizontal scrolling.
- The global search is the obvious primary entry point; users can discover Flights, Hotels and other services without guessing.
- The hierarchy follows the approved order above; no long ungrouped service dump.
- Bottom navigation has exactly the five approved destinations and does not obscure content.
- Search dialogs/popups can be opened and dismissed reliably by touch and keyboard; no clipping, overlap, focus loss or inaccessible controls.
- Every action maps to a real route/integration or is clearly marked inactive; no mock result is represented as live data.
- Existing flight search, destination discovery, locale/currency behavior, affiliate tracking and AI launcher remain functional.
- Browser smoke passes at 320px, 360px, 390px, tablet and desktop; screenshots are reviewed before acceptance.
- Preview is reviewed and accepted before any Production change.

## Execution evidence — 2027-01-01

- **5.5.1 audit:** reviewed the current `index.html`, hero/flight/destination sections, duplicate floating global-search entry, existing modal behavior, dynamic traveler navigation and actual module routes.
- **5.5.2 prototype:** `prototypes/mobile-first-home/index.html` and `tests/step-5-5-mobile-first-home-smoke.mjs` cover 320/360/390/tablet/desktop, search route mapping and inactive hotel disclosure. The prototype smoke passed in the preceding Site Validation workflow.
- **5.5.3 first integration slice:** added `homepage-mobile-first.css` and `homepage-mobile-first.js`; wired a prominent home search to the existing global search modal (no new search backend), added Quick Booking links to existing Flights, Hotels, Destination Discovery and Travel Safety routes, and translated the new entry layer and approved hero copy in EN/ES/VI. Hotels remain explicitly IN PROGRESS. Added `tests/step-5-5-homepage-smoke.mjs`; its first CI run is pending.
- This is an incremental integrated entry layer, not completion of the full homepage hierarchy or the required five-item HOME / EXPLORE / MY TRIP / SAFETY / ACCOUNT dock. The current navigation dock still needs redesign and the service-discovery hierarchy still needs review.

## Current baseline observations (integration branch)

The current `index.html` contains a hero, a dedicated flight-search panel, a separate destination-discovery search and a floating global-search overlay/button. This is an inventory of existing elements, **not** completion of the approved redesign. The current frontend frame contract verifies that the homepage exists, but does not yet enforce the target information architecture or mobile search behavior.
