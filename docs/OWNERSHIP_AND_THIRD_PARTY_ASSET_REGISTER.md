# FLYSMARTGLOBAL — Ownership, provenance and third-party asset register

**Working register:** 23 December 2026  
**Repository:** `tinakhoi/flysmartglobal`  
**Branch:** `feature/commercial-core-stabilization`  
**Purpose:** operational due diligence and handover preparation. This is not a legal opinion or a completed chain-of-title certificate.

## 1. Repository licensing decision — intentionally not assumed

- No root `LICENSE`, `LICENSE.md` or `LICENSE.txt` was confirmed in the audited source.
- Do **not** add MIT, Apache-2.0, GPL, CC0 or another open-source license automatically. That would grant rights the owner may not intend to grant and may be inappropriate while contributor and asset ownership are unresolved.
- Until the owner makes an informed decision, treat FLYSMARTGLOBAL application code, brand assets, copy and original designs as proprietary / all-rights-reserved, subject to GitHub's platform terms and any third-party licenses.
- A public GitHub repository is not the same as an open-source license. GitHub's terms allow viewing and forking through GitHub; this does not establish a general commercial reuse license. Review the current GitHub terms and obtain legal advice before making a formal rights statement.
- If commercial confidentiality is important, the owner should consider changing repository visibility to private. This does not recall existing forks or copies.
- A final license or proprietary notice must be selected and approved by the verified rights holder, not inferred from the repository being public.

References:
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- https://choosealicense.com/no-permission/
- https://docs.github.com/en/site-policy/github-terms/github-terms-of-service

## 2. Ownership and account-control register

| Asset / account | Current evidence | Required owner verification | Status |
|---|---|---|---|
| GitHub repository `tinakhoi/flysmartglobal` | Repository and development branch are accessible to the connected GitHub integration | Confirm legal owner, recovery email, 2FA, organization/personal ownership, billing contact and recovery codes | Account dashboard not inspected |
| Cloudflare account / Pages project | Source references Pages project `flysmartglobal` and production URL | Confirm account owner, account ID, project ownership, deploy permissions, billing plan, build settings and recovery methods | Not verified in dashboard |
| Cloudflare Worker / D1 | Source includes Worker and D1 binding assumptions | Confirm Worker ownership, D1 database ownership, backups, binding names, secrets, access tokens and who can deploy | Not verified in dashboard |
| Domain / DNS / registrar | Current canonical host is `flysmartglobal.pages.dev` | Confirm whether a custom domain exists; registrar, registrant, DNS zone owner, renewal and transfer lock | No registrar proof |
| Travelpayouts | Referral IDs and partner links appear in source | Confirm account owner, publisher ID, site approval, each program approval, payout profile and tax identity | Partner dashboard not inspected |
| Other affiliate programs | Partner links for Klook, KKday, Tiqets, Localrent, Kiwitaxi and Airalo appear in source | Confirm legal account owner, publisher identifiers, program status, terms and payout settings per program | Not verified individually |
| Email provider | Code supports optional Resend configuration | Confirm account owner, verified sender/domain, SPF/DKIM/DMARC, sending limits, bounce monitoring and retention | Not verified |
| Analytics / search verification | Verification tokens and SEO tags appear in source | Confirm owner access and recovery for Search Console / Impact or equivalent dashboards | Not verified |
| Brand / logo / domain name | FLYSMARTGLOBAL name and visual identity appear in code | Search trademark conflicts; document who created and owns name, logo, artwork and brand files | Legal clearance not performed |

**Never paste passwords, API tokens, private keys, recovery codes or session cookies into chat or commit them to Git.** Enter secrets directly in the relevant provider dashboard.

## 3. Identified third-party assets and services

This list is based on source references inspected in the development branch. It is a starting inventory, not a complete generated SBOM or a substitute for checking the exact asset and provider terms before commercial launch.

| Asset / provider | Use identified in source | License / terms lead | Required action | Status |
|---|---|---|---|---|
| Wikimedia Commons — Eneas De Troya, Mexico City photo | Homepage hero background; visible attribution link in page | Source page identifies CC BY 2.0 | Keep creator credit and license link; verify source file page, attribution wording and modifications before release | Attribution present; file-level audit pending |
| Unsplash CDN images | Flight, destination and module editorial imagery | Unsplash License / provider terms | Inventory every photo ID and source page; verify each image remains available and terms permit intended use; retain source/author records | IDs present in source; per-image provenance pending |
| Aviasales / Travelpayouts widgets and referral links | Flight search, fares and outbound affiliate referrals | Publisher agreement, widget/API terms and program-specific rules | Verify exact marker, campaign/promo IDs, approved website, brand use and redirect behavior in publisher dashboard | Code evidence only |
| PlaneTrack.ai | Third-party flight map/embed | Provider terms and privacy policy | Label as third-party; verify embed permission, data coverage, cookies, privacy and uptime; do not describe as FSG flight API | Label corrected; provider review pending |
| MET Norway Locationforecast 2.0 | Development-branch weather proxy | CC BY 4.0 plus MET Norway identification, attribution and fair-use requirements | Keep attribution and source update timestamp; configure identifying User-Agent; respect fair use and no-SLA limitation | Branch implementation; staging test pending |
| Photon / Komoot public demo | Development-branch city geocoding | Photon software is open source; public demo endpoint has separate operational policy and no SLA | Use only occasional user-initiated lookups, throttle/cache, credit project where required; do not treat demo server as guaranteed commercial infrastructure | Branch implementation; policy and load review pending |
| Frankfurter | Indicative currency reference rates | Provider documentation / data-source terms | Display reference-rate date and indicative-only disclaimer; never imply payment or executable FX quote | Code integration; live test pending |
| Nominatim / OpenStreetMap | Geocoding and map discovery in existing modules | OSM data ODbL; Nominatim and tile services have separate usage policies | Identify each endpoint and tile source; comply with attribution, caching, rate limits and tile usage policy | Exact usage inventory pending |
| TimeAPI.io | Time-zone lookup in existing local-time tool | Provider API terms | Confirm endpoint, quotas, commercial terms, privacy and failure handling | Source reference; terms review pending |
| Google Maps links | External navigation/search handoff | Google Maps Platform / Maps URLs terms | Keep as user-initiated outbound links; review branding and terms if embedding maps or APIs | Link usage only; full audit pending |
| Resend (optional) | Transactional email code path | Resend plan and acceptable-use terms | Confirm account/sender ownership and current free quota; configure fail-closed limits; monitor bounces | Optional code path; no live delivery verified |
| System fonts Arial / Helvetica | CSS typography fallback | Installed OS/browser fonts | No external font download identified in inspected CSS | No third-party web font identified in inspected files |
| Emoji / CSS-generated icons and local SVG | Service icons and app icon | Unicode emoji rendering / original local artwork; individual SVG provenance must be checked | Inventory local SVG files and confirm original authorship or license | Partial inventory only |

### Source image IDs seen in homepage / styles inspected

- Unsplash: `photo-1436491865332-7a61a109cc05` (aircraft wing/clouds).
- Unsplash: `photo-1501785888041-af3ef285b470` (mountain/lake destination).
- Wikimedia Commons: `Mexico_City_8_Feb_2024_-_Flickr_themed_sky.jpg`, credited to Eneas De Troya, CC BY 2.0 in homepage markup.

The complete website may reference additional images from `module-visuals.css`, destination modules, policy pages, SVGs, embeds and scripts. Search all deployed files and nested routes before marking this inventory complete.

## 4. Software dependency and license audit — not yet complete

The inspected homepage CSS uses system font fallbacks (Arial, Helvetica, sans-serif). A full dependency inventory still needs:
1. Scan all HTML, JS, CSS, SVG, JSON, Worker and Pages Function files for external script/style URLs, CDN imports, embedded SDKs and copied code.
2. Enumerate package manifests, lockfiles, vendored libraries and generated assets, if any.
3. Generate an SBOM (CycloneDX or SPDX) from the actual dependency manifests and record package name, exact version, license expression, source URL and vulnerability status.
4. Review transitive dependencies, attribution notices, font licenses, icon packs, map tiles, photo sources and AI/provider terms.
5. Replace or remove any asset whose source, license or permission cannot be established.
6. Keep third-party notices in a dedicated `THIRD_PARTY_NOTICES.md` only after the inventory is verified.

No blanket statement that "all third-party assets are licensed" is permitted until this work is complete.

## 5. Contributor and chain-of-title register

Git history shows authorship metadata, not necessarily a signed assignment of copyright. For each human or organization that contributed code, design, copy, photos, translations or brand assets, retain:
- legal name and contact details in the owner's private records;
- contribution dates and commit / pull-request references;
- whether the work was created as employee, contractor, agency, volunteer or owner;
- signed IP assignment or work-made-for-hire agreement where legally valid;
- written permission for any pre-existing materials incorporated;
- applicable third-party license and attribution;
- any restrictions, payment or moral-rights terms that may apply.

Do not claim that all contributions have transferred to the business until the underlying agreements have been checked. GitHub usernames and commit email addresses alone are insufficient.

## 6. Handover package acceptance checklist

- [ ] Owner confirms legal identity and authority to operate the project.
- [ ] GitHub, Cloudflare, registrar/DNS, Travelpayouts, affiliate programs, email and analytics accounts are under owner-controlled email and 2FA.
- [ ] Recovery methods and emergency contacts are stored securely outside the repository.
- [ ] Production and staging environments are documented separately.
- [ ] All secrets are listed by *name only*; values remain in provider secret stores.
- [ ] D1 backup/restore procedure and migration history are tested.
- [ ] Deploy, rollback, incident response and provider outage runbooks are documented.
- [ ] Third-party asset inventory and SBOM are complete; required notices are present.
- [ ] Contributor IP assignments and asset permissions are collected.
- [ ] Privacy notice, cookie/consent behavior, data retention and data-subject request workflow are reviewed for actual production data flows.
- [ ] Partner IDs, allowed tracking parameters, postbacks and payout account ownership are verified in each partner dashboard.
- [ ] Test click is distinguished from conversion, approved commission and paid commission.
- [ ] No paid tier, paid API, billing, auto-overage or payment method is enabled without explicit owner approval.

## 7. Owner decisions still required

These decisions cannot safely be made from source code alone:
1. Whether the repository should remain public or become private.
2. Whether FLYSMARTGLOBAL code is intended to remain proprietary or be released under a specific open-source license.
3. Which legal person/entity owns the brand, website, domain and commercial operation.
4. Whether any contributors or agencies require assignment, permission or payment documentation.
5. Whether the owner authorizes legal counsel to review chain of title, trademarks, privacy and consumer obligations.

**Release rule:** this register is a blocker for a formal commercial handover until the account-owner checks, contributor rights and asset-license inventory are completed. It does not block continued private development and automated testing.
