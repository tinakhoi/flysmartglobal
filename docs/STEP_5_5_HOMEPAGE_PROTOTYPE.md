# Step 5.5 — Unified Homepage Prototype

**Status:** Prototype only. No Production homepage, API, authentication, database, or routing code has been replaced.

## Design references reviewed

- `Airport Transfers and Ride Services Comparison.png`: use the two-card airport pickup / ride-services composition as a reference; do not reuse the flattened screenshot as a page asset.
- `FlySmartGlobal: Your World, Your Journey.png`: retain the travel-first hero, flight search prominence, navy/white/light-blue visual identity, and global travel positioning.
- User preference: premium, modern, professional travel super-app; mobile-first, clear and uncluttered; consistent icon language; avoid cartoon/children's illustration.

## Prototype

Preview file: `/step-5-5-prototype.html`

The prototype demonstrates:
- Mobile-first hero and flight search panel.
- Flights and accommodation as the primary entry points.
- A simple Explore service directory.
- Airport transfer and city ride cards with realistic car photography.
- Five-item mobile bottom navigation: Home, Explore, Flights, My Trip, Safety.
- Floating Travel AI entry point.
- Destination discovery cards, service-status labels, and responsive desktop layout.

The prototype deliberately does not submit flight searches, create bookings, or call APIs. It is isolated from the production homepage so existing Aviasales, affiliate attribution, authentication, and traveler data flows remain untouched.

## Photography

- Airport / transport visual: Ilona Celeste, Unsplash — https://unsplash.com/photos/black-sedan-parked-in-parking-lot-fzDBp05S9dk
- City / executive ride visual: Александр Бендус, Unsplash — https://unsplash.com/photos/luxury-black-mercedes-benz-sedan-parked-in-an-urban-setting-pgWzo-bNUeM

Both source pages identify the images as free to use under the Unsplash License. Recheck source license and image availability before a final Production asset copy. The imagery is photographic, not cartoon artwork. Do not use Uber's wordmark or app UI in a way that implies an official integration or endorsement. Uber availability and booking remain city/provider-dependent until a real approved integration exists.

## Architecture and integration rules

1. Keep one canonical Pages Functions router and one API bridge from the Steps 5.1–5.4 integration branch. Do not reintroduce a parallel `_worker.js` router.
2. Reuse existing routes, API contracts, auth/session handling, D1 schema, locale runtime, affiliate URLs, and provider handoffs. The prototype is not a replacement implementation.
3. Homepage content and service availability must be driven from verified module/partner status. Never label an unconnected provider as live.
4. Keep language selection and currency selection connected to the shared runtime; the prototype controls are visual placeholders until wired to the canonical runtime.
5. Keep AI assistant actions on the existing authenticated API path and preserve consent/privacy boundaries.
6. Do not deploy or merge to Production until the prototype is approved and all regression tests pass.

## Acceptance gates before implementation

- Owner approves the mobile and desktop prototype.
- Inventory and map every current homepage CTA/card to its existing route and API; identify dead, duplicate, or unconnected paths.
- Verify EN/ES/VI and all 15 locale routes against the canonical locale middleware; Arabic RTL must remain correct.
- Verify shared auth/session, API bridge, D1 read/write paths, provider tracking URLs, and service status data.
- Browser checks at 320px, 375px, 768px, 1024px, and desktop; keyboard, focus, screen-reader labels, reduced motion, image loading and contrast.
- Test Aviasales search, partner links and attribution, My Trips, Safety, AI entry point and admin-managed content without regression.
- Confirm no paid API/provider or subscription is added without explicit approval.
- Preview deployment and browser smoke pass before any production merge/deploy.

## Current blockers carried from the integration branch

- Steps 5.1–5.4 are not yet fully accepted: live source coverage, OAG account authentication, D1 migration/quota, 12 extended locale translation coverage, and real-device Android acceptance still require evidence.
- Cloudflare Workers Free Error 1027 is an infrastructure quota block; code changes cannot make the exhausted quota available.
- PR #207's old Preview alias check failed because it guessed a branch-derived hostname and got HTTP 404. PR #205's integration audit records the corrected exact-deployment URL resolution; verify that current integration CI remains green before relying on it.

## Release policy

This branch targets `feat/oag-flight-info-integration`, not `main`. It is a draft prototype contribution and does not trigger a Production release. Do not merge this PR into `main` until the integration branch has passed its own acceptance gates and the owner has approved Step 5.5.
