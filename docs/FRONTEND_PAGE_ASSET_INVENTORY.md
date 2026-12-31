# Frontend page and asset inventory

Source-derived from `build/global-integrated-platform`. Lists the primary root/English pages and literal references found in HTML. Dynamic JavaScript requests are not fully represented and this is not runtime proof.

| Page | Script entry points | Stylesheets | Literal API paths |
|---|---|---|---|
| `index.html` | `/destination-discovery.js?v=20261223-mobile-copy-fix`<br>`/destination-currency.js?v=20261223-source-currency`<br>`/destination-local-time.js?v=20261223-city-only`<br>`/destination-dashboard.js?v=a5-weather-v3`<br>`/destination-picker.js?v=a4-2`<br>`https://tpemb.com/content?currency=usd&trs=620597&shmarker=825546&locale=en&powered_by=true&limit=4&primary_color=00AE98&results_background_color=FFFFFF&form_background_color=FFFFFF&campaign_id=111&promo_id=3411`<br>`https://tpemb.com/content?currency=usd&trs=620597&shmarker=825546&powered_by=true&search_host=www.aviasales.com%2Fsearch&locale=en&value_min=0&value_max=1000000&round_trip=true&only_direct=false&radius=1&draggable=true&disable_zoom=false&show_logo=true&scrollwheel=true&primary=%233FABDB&secondary=%233FABDB&light=%23ffffff&width=1500&height=500&zoom=2&promo_id=4054&campaign_id=100`<br>`/trip-planning.js?v=20261226-global-intelligence-v1`<br>`/flight-price-alerts.js?v=20261225-a7-mobile-input-fix`<br>`/safe-trip.js?v=20261223-6`<br>`/emergency-help.js?v=20261223-nearby-emergency-heading-v2`<br>`/safety-guidance.js?v=20261223-dedicated-page`<br>`/platform-features.js?v=20261223-my-trips-owner-fix-2`<br>`/account-wallet.js`<br>`/wallet-budget.js?v=1`<br>`/affiliate-center.js`<br>`/affiliate-journey.js?v=20261223`<br>`/affiliate-click-tracking.js?v=20261223-privacy-minimal-3`<br>`/site-icon-system.js?v=20261223-1`<br>`/fsg-i18n.js?v=1`<br>`/fsg-text-translation.js?v=20261226-1`<br>`/universal-website-language-bridge.js?v=1.0.0`<br>`/fsg-language-switcher.js?v=1.0.0`<br>`/traveler-navigation.js?v=20261224-grouped-service-nav`<br>`/travel-readiness.js?v=1`<br>`/pwa-register.js?v=1`<br>`/immigration-dmv-center.js?v=20261224-source-audit-v2`<br>`/global-country-law-search.js?v=20261223-law-topic-coverage`<br>`/legal-monitor-ui.js?v=20261223-safety-filter`<br>`/global-jurisdiction-expansion.js?v=20261223-passport-nationality`<br>`/my-trips.js?v=20261225-a6-account-sync-copy`<br>`/my-world.js?v=1`<br>`/module-visuals.js?v=20261223-dynamic-panels`<br>`/admin-source-manager.js?v=20261223-review-queue-v2`<br>`/admin-partner-applications.js?v=20261224-1`<br>`/admin-visa-rules.js?v=5.1.1`<br>`/admin-visa-applications.js?v=5.1.2`<br>`/visa-application-guide.js?v=20261226-step51`<br>`/pre-booking-visa-check.js?v=20261227-step51-integration`<br>`/flight-search.js?v=20261223-4`<br>`/emergency-resources.js?v=20261223-1` | `/travel-visual-system.css?v=2`<br>`/site-icon-system.css?v=20261223-1`<br>`/traveler-navigation.css?v=20261224-grouped-service-nav`<br>`/module-visuals.css?v=1`<br>`/responsive-hardening.css?v=a3-1`<br>`/brand-experience.css?v=signature-1` | `/api/emergency/geocode`<br>`/api/chat`<br>`/api/partner/applications` |
| `admin/index.html` | `/admin/dashboard.js`<br>`/admin-source-manager.js`<br>`/admin-visa-rules.js`<br>`/admin-visa-applications.js` | `/admin/dashboard.css` | No literal API path |
| `ai-translator/index.html` | `/ai-translator/translator.js?v=step52-foundation-1` | None | No literal API path |
| `visa-immigration/index.html` | `/visa-immigration.js?v=country-law-processing-sources-20261226`<br>`/visa-application-guide.js?v=step-5-1-application-guide-20261226` | None | No literal API path |
| `travel-safety/index.html` | `/emergency-help.js?v=20261223-nearby-emergency-heading-v2`<br>`/safety-guidance.js?v=20261223-dedicated-page` | None | No literal API path |
| `trust-safety/index.html` | None | None | No literal API path |
| `travel-tools/index.html` | None | None | No literal API path |
| `cheap-travel/index.html` | None | None | No literal API path |
| `airport-transfers/index.html` | None | None | No literal API path |
| `esim/index.html` | None | None | No literal API path |
| `money-payments/index.html` | None | None | No literal API path |
| `tours-tickets/index.html` | None | None | No literal API path |
| `travel-guide/index.html` | None | None | No literal API path |
| `legal/index.html` | None | None | No literal API path |
| `website-translation/index.html` | None | None | `/api/website-translation` |

## Frame acceptance
- Navigation links resolve for supported locales or documented fallback.
- Each module has loading, empty, error and success states.
- Dynamic JS API calls map to Worker routes with method/schema/auth verification.
- Protected resources enforce user ownership in Worker handlers.
- Preview end-to-end tests cover anonymous, user, admin and super-admin roles.
