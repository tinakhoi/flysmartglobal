# Step 5.0 — Travel Pack Publisher Key Operations

**Status:** Required before publishing or installing any production Travel Pack, map region or routing graph.

## Current verified implementation

- `travel-safe/offline-search.js` verifies Ed25519 signatures and rejects missing, malformed, invalid or untrusted publisher keys.
- The verifier reads trusted public keys from `globalThis.FSG_TRAVEL_SAFE_TRUSTED_KEYS`.
- `scripts/build_travel_pack.py` can sign manifests using an Ed25519 PEM private key supplied through `--signing-key` and a matching `--key-id`.
- The builder documentation explicitly requires the private key to remain outside the repository.
- The browser application currently loads MapLibre GL JS and PMTiles from pinned CDN URLs; the service worker attempts to cache these assets for offline use.

## Audit finding — release blocker

A repository-wide search of the audited Step 5.0 branch and inspection of `index.html` found no production assignment/configuration for `FSG_TRAVEL_SAFE_TRUSTED_KEYS`. The verifier therefore has no configured trust anchor in the checked-in application. The verifier correctly fails closed, but a valid signed pack cannot be trusted until a public key is provisioned through a reviewed deployment configuration.

This is a **configuration/key-custody blocker**, not a reason to disable signature verification or accept unsigned packs.

## Required owner-controlled key ceremony

1. The project owner appoints the publisher-key custodian and confirms who may sign production data.
2. Generate a fresh Ed25519 key pair in a controlled environment. Do not generate or store the private key in the repository, client bundle, issue, pull request or CI logs.
3. Store the private key in an approved secret manager with least-privilege access, audit logging and a documented rotation/revocation procedure. CI may receive it only as a protected secret for the narrowly scoped publishing job.
4. Publish only the corresponding raw public key and a stable key ID in a reviewed, version-controlled trust registry/configuration. Public keys are not secrets; the private key is.
5. Add automated tests proving that a valid signature from the configured key is accepted, while unknown key IDs, altered payloads, expired/revoked keys and missing trust configuration are rejected.
6. Document key rotation and revocation. A compromised key must be removable without accepting manifests signed by that key.
7. Verify the exact deployed Pages build contains the intended public-key registry and that no private-key material appears in generated assets, source maps, logs or artifacts.

## No implicit approval

No key pair, key ID, custodian, secret-manager location or production trust configuration is created by this audit. The project owner must authorize and control those choices. Until completed, production pack publication and installation remain blocked; keep catalogues empty and fail closed.

## Acceptance tests

- [ ] Owner confirms key custodian and approved secret storage.
- [ ] Production Ed25519 key pair generated outside repository.
- [ ] Private key stored as protected secret; no plaintext copy committed.
- [ ] Public key and key ID reviewed and configured in the app trust registry.
- [ ] Positive and negative signature-verification tests pass.
- [ ] Rotation/revocation procedure tested.
- [ ] Production bundle inspected for private-key leakage.
- [ ] Signed test pack installed successfully in a real browser.
