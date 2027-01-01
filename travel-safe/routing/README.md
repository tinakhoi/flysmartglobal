# Offline route graph pack contract

The routing runtime consumes a signed JSON graph pack published through `travel-safe/routing/catalog.json`. A pack is free for travelers and is built centrally from a source dataset whose exact licence and redistribution rights have been reviewed.

## Manifest

Required fields:
- `schema_version: 1`, stable `id`, `version`, ISO-3166-1 alpha-2 `country_code`.
- `bounds: [west, south, east, north]`.
- Same-origin HTTPS `graph_url`, exact `graph_bytes`, SHA-256 `graph_sha256`.
- `nodes_count`, `edges_count`, supported `profiles` from `walk|drive|bike`.
- `updated_at`, `source_registry_version`, `license_registry_version`, non-empty `attributions`.
- Ed25519 publisher `signature` verified with the same trusted public-key registry used by Travel Safe POI packs.

## Graph payload

```json
{
  "nodes": [
    { "id": "node-1", "lat": 19.4326, "lon": -99.1332 },
    { "id": "node-2", "lat": 19.4330, "lon": -99.1328 }
  ],
  "edges": [
    {
      "from": "node-1",
      "to": "node-2",
      "distance_m": 58.4,
      "oneway": false,
      "allowed_profiles": ["walk", "drive", "bike"]
    }
  ]
}
```

- Every edge must reference existing nodes and have positive finite distance.
- `oneway: true` permits travel only from `from` to `to`.
- `allowed_profiles` restricts access per mode; omitted means all three supported profiles.
- The importer must honor road access, pedestrian restrictions, private roads, vehicle restrictions, one-way rules, bridges/tunnels/ferries and mode-specific access from source tags. Never infer missing access permissions.
- The current client caps a graph at 128 MiB and snaps route endpoints only when a routable node is within 5 km.
- Duration is an estimate based on conservative profile speeds, not a live traffic prediction or provider quote.

## Current status

The client-side A* engine, signed manifest validator, checksum check, IndexedDB install/list/delete and map UI route controls are implemented. `catalog.json` is empty. No real graph dataset is published or approved. Do not fabricate routes. Build/import a real graph only after source/licence approval, then test representative walking/driving/cycling routes and airplane-mode behavior on mobile devices.
