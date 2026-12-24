# Emergency Assistance API and release notes

## User flows

1. Manual search: the traveler enters a city, region or address. The browser posts the text to `POST /api/emergency/geocode`. Photon is tried first; if it is unavailable, a globally throttled Nominatim fallback is used. The result list is displayed and the traveler can choose the correct match.
2. GPS search: only after the traveler presses **Use my current location** does the browser request geolocation permission. The coordinates are reverse-geocoded through the same endpoint, with the same Photon-to-Nominatim fallback.
3. Nearby services: both flows set the same transient map center and call `POST /api/emergency/nearby` for the selected category. The browser sorts results by distance, renders result cards and puts service markers on the interactive OpenStreetMap map using the documented standard tile endpoint and visible © OpenStreetMap contributors attribution.
4. If Leaflet cannot load, the embedded OpenStreetMap view remains available. If geocoding or Overpass is unavailable, the UI explains that the service is temporarily unavailable and provides an OpenStreetMap search link.

## API contract

### `POST /api/emergency/geocode`

Manual text:
```json
{"q":"Mexico City"}
```

Reverse GPS:
```json
{"lat":19.4326,"lon":-99.1332}
```

Returns `{ok:true,results:[{lat,lon,name,display_name,country,country_code}]}`.

### `POST /api/emergency/nearby`

```json
{"lat":19.4326,"lon":-99.1332,"category":"hospital"}
```

Supported categories: `alerts`, `hospital`, `police`, `ambulance`, `fire`, `pharmacy`, `embassy`, `tourist`.

Returns source/retrieval metadata and community-mapped places. Phone, website and opening-hours fields are optional because OpenStreetMap contributors may not have supplied them.

## Data and privacy

- No D1 schema migration is required: migration `0001_initial.sql` already creates `auth_attempts`, used for a secret-keyed rate-limit token.
- Exact coordinates are request-scoped and are not inserted into D1, account profiles, logs or browser storage by this feature.
- GPS is requested only after an explicit click; no background or continuous location tracking is used.
- The Worker accepts only valid coordinates and allowlisted service categories.
- External website links are accepted only when their URL scheme is HTTP or HTTPS.
- Photon is the primary geocoder. Photon is also used as a location-biased POI fallback. Nominatim is the final fallback for geocoding and bounded nearby POI search only, guarded by an atomic D1 throttle of at most one request per 1.2 seconds across the application. If both geocoders are unavailable or the fallback throttle is occupied, the UI reports a temporary/busy state rather than inventing a location.\n- Photon/Nominatim geocoding and Overpass uses four independent global mirrors (FOSSGIS, VK Maps, OpenStreetMap.ru and Private.coffee) before reporting an upstream outage. OSM community data can still be incomplete, rate-limited or temporarily unavailable. Emergency numbers and consular contacts must be verified against official government sources. FLYSMARTGLOBAL is not an emergency dispatch service.

## Validation

Run from the repository root:

```bash
python scripts/validate_emergency.py
node --check emergency-help.js
node --check worker/src/index.js
npm test --prefix worker
```

The Worker regression tests mock upstream provider responses; they verify request validation, route logic, failover and privacy boundaries, not live provider availability.

## Release sequence

1. Review and merge the Emergency Assistance PR after CI passes.
2. Confirm the Cloudflare Pages build succeeded.
3. No separate `wrangler deploy` is required for same-origin emergency requests: the Cloudflare Pages Function bridge imports the updated Worker handler as part of the Pages deployment. No new D1 migration is needed.
4. Confirm `/api/health` on the deployed Pages origin, then perform live manual geocoding, GPS allow/deny, category queries, map tile/marker rendering, and mobile/desktop checks.
5. If live provider checks fail, roll back the Pages deployment or disable the nearby-results action until the provider recovers. Deploy the standalone scheduled Worker only when its cron functionality needs updating.
