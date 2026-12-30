# Step 5.5 — Homepage redesign prototype

## Scope in this prototype
- Mobile-first homepage layout with a fixed five-item bottom navigation: Explore, Flights, My Trip, Safety, Account.
- Desktop navigation and responsive content hierarchy.
- Explore directory for the platform's main services.
- Prominent floating AI Travel Assistant entry point with accessible open/close behavior.
- A dedicated airport and Uber ride section.
- Service availability labels to distinguish live modules, partner links, and work in progress.
- Content areas are structured so that a later implementation can be driven by Admin-configurable homepage content.

## Visual direction
Premium editorial travel product: restrained typography, deep teal/navy, soft neutral backgrounds, spacious cards, and real-world travel photography. No cartoon, toy-like, children's illustration, generic clip-art, or glossy 3D character art.

## Uber ride section
The prototype links directly to Uber's official Mexico Uber Black page and Mexico City private-car page. It does not claim to book rides, show live prices, guarantee a particular vehicle, or verify availability. Those details remain on Uber's own service.

The two car photographs in this prototype are temporary visual references loaded from Uber's official public Uber Black page/CDN. They are not approved FLYSMARTGLOBAL brand assets. Before Production, replace them with:
1. User-provided images after the user uploads and confirms them; or
2. Assets whose commercial-use and partner-brand rights are confirmed.

Official product reference: https://www.uber.com/mx/en/ride/uberblack/

## Important boundary
This is a standalone visual prototype at `/step55-prototype/`. It does not replace or modify the live homepage `/`, does not alter existing production routes, and does not change any API, account, affiliate, or booking behavior. Full Step 5.5 implementation should follow visual approval and a separate acceptance pass.

## Browser acceptance
`tests/step-5-5-prototype-smoke.mjs` checks 320px, 390px, 768px and desktop viewports, horizontal overflow, the exact five-item mobile navigation, Uber official links, image alt text, and AI assistant open/close behavior.
