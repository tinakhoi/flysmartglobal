# FLYSMARTGLOBAL Immigration & DMV — legal update operations

## What this system does
- Curates official government source pages by country, jurisdiction, topic and agency.
- A Cloudflare Worker scheduled trigger checks source pages every six hours (some low-priority sources every 12–24 hours).
- It stores a SHA-256 fingerprint of normalized page text, HTTP status, ETag/Last-Modified and last-check time.
- The first successful fetch stores a bounded text snapshot. A changed page creates a private `needs_review` event and is compared with the previous snapshot by Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`). The AI proposes a structured candidate: possible materiality, category, headline, summary, explicit dates, affected nationalities/categories, confidence and short evidence quotes. A page-content change is only a signal; it is NOT automatically a change in law.\n- AI inference is triggered only for detected changes, with a maximum of three analyses per six-hour run. Overflow, unavailable bindings and failed analyses remain queued/retryable. This is scheduled work, not continuous polling.\n- AI candidates are advisory and private. No AI result can activate a rule, change a traveler result or publish a legal update. An authorized administrator must verify the official notice and publish a reviewed EN/ES/VI summary.
- An authorized administrator reviews the official notice and manually publishes a summary in EN/ES/VI with publication and effective dates.
- Public endpoints expose source freshness and reviewed updates. Unreviewed changes are never presented as confirmed law.

## First coverage
Initial country coverage now includes Mexico (federal and CDMX sources), United States (federal immigration/border and state-driver starting points), Canada (IRCC and provincial/territorial driving guidance), United Kingdom (Home Office and Great Britain DVLA sources), Spain (immigration ministry, BOE and DGT), and Vietnam (Immigration Department, Ministry of Public Security and official legal database). This is not complete coverage of every state, province, territory or region. Add jurisdiction-specific authorities before claiming local coverage.

## Country expansion model
- Each country is added with its own official immigration, legal-publication and driver/vehicle authority sources.
- Do not apply a national source to a state/province/territory when the law is locally administered.
- Canada licensing is provincial/territorial; UK DVLA covers Great Britain and Northern Ireland has a separate DVA; U.S. DMV rules are state-based; Mexico licensing is state/city-based.
- Expand additional countries only after official sources and jurisdiction boundaries have been checked.

## Required release steps
1. Back up the production D1 database.
2. Resolve migration numbering with the separate affiliate-click PR before applying this migration. This file is numbered `0007_legal_source_monitor.sql`; do not rename it to a migration number already present in production.
3. Apply migrations to a staging D1 first, then production after verifying migration history:
   `wrangler d1 migrations apply flysmartglobal --remote`
4. Deploy the API Worker from `worker/` with its existing D1 binding and secrets:
   `wrangler deploy`
5. Confirm the Worker has `DB`, `AI`, `SESSION_SECRET`, and `SITE_ORIGIN` bindings. The scheduled trigger is configured as `0 */6 * * *`. Workers AI inference is usage-billed by Cloudflare; the monitor caps new/retry analyses at three per six-hour run. Check account usage before expanding the cap.
6. Test `GET /api/legal/sources`, `GET /api/legal/updates`, the scheduled event, admin review, and the EN/ES/VI UI.
7. Confirm the first successful check establishes a baseline; only later content changes create review events.

## API
- `GET /api/legal/sources` — public source list and freshness state.
- `GET /api/legal/updates` — reviewed/published update summaries only.
- `GET /api/admin/legal/sources` — admin source diagnostics.
- `GET /api/admin/legal/changes` — content-change review queue, including AI candidate JSON, model and analysis status.
- `POST /api/admin/legal/changes/review` — publish or dismiss a change. Publishing requires EN/ES/VI titles and summaries.
- `POST /api/admin/legal/check` — manually run source checks as an administrator.

## Legal and reliability controls
- The monitor does not crawl arbitrary user-provided URLs.\n- AI output is treated as untrusted triage, not legal authority; source evidence and human review are mandatory.\n- The AI does not invent missing dates or nationality coverage; unknown fields remain empty or low-confidence.
- It does not store full page bodies or personal immigration documents.
- HTTP errors are visible as source-monitor attention states, not silently treated as "no changes".
- A source can be inaccessible, blocked, or redesigned; administrators must resolve that status.
- Summaries must link to the government source, distinguish publication from effective dates, and state the affected jurisdiction and affected categories.
- U.S. driver-license rules are state-specific; Mexican driver/vehicle rules can be state/city-specific.
- Immigration outcomes remain with the relevant authority. FLYSMARTGLOBAL is an information and navigation service, not legal representation.
