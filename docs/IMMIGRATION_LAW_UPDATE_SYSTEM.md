# FLYSMARTGLOBAL Immigration & DMV — legal update operations

## What this system does
- Curates official government source pages by country, jurisdiction, topic and agency.
- A Cloudflare Worker scheduled trigger checks source pages every six hours (some low-priority sources every 12–24 hours).
- It stores a SHA-256 fingerprint of normalized page text, HTTP status, ETag/Last-Modified and last-check time.
- A changed page creates a private `needs_review` event. A page-content change is only a signal; it is NOT automatically a change in law.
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
1. Keep development on the feature branch; do not modify the production D1 database.
2. Create a dedicated staging D1 database and configure a separate staging Worker/Pages environment with `DB`, `SESSION_SECRET`, and `SITE_ORIGIN`.
3. Apply the complete migration sequence `0001`–`0017` to staging in numeric order. Confirm D1 migration history and run the isolated SQLite migration check before any remote migration.
4. Deploy the API Worker only to staging after positively confirming the Wrangler environment and D1 binding target staging.
5. Confirm the scheduled trigger is configured as `0 */6 * * *`.
6. Test `GET /api/legal/sources`, `GET /api/legal/updates`, scheduled source checks, admin review and EN/ES/VI UI.
7. Confirm the first successful check establishes a baseline; only later content changes create review events.
8. Production migration and deployment require separate explicit approval, a verified backup and a reviewed rollback plan.

## API
- `GET /api/legal/sources` — public source list and freshness state.
- `GET /api/legal/updates` — reviewed/published update summaries only.
- `GET /api/admin/legal/sources` — admin source diagnostics.
- `GET /api/admin/legal/changes` — content-change review queue.
- `POST /api/admin/legal/changes/review` — publish or dismiss a change. Publishing requires EN/ES/VI titles and summaries.
- `POST /api/admin/legal/check` — manually run source checks as an administrator.

## Legal and reliability controls
- The monitor does not crawl arbitrary user-provided URLs.
- It does not store full page bodies or personal immigration documents.
- HTTP errors are visible as source-monitor attention states, not silently treated as "no changes".
- A source can be inaccessible, blocked, or redesigned; administrators must resolve that status.
- Summaries must link to the government source, distinguish publication from effective dates, and state the affected jurisdiction and affected categories.
- U.S. driver-license rules are state-specific; Mexican driver/vehicle rules can be state/city-specific.
- Immigration outcomes remain with the relevant authority. FLYSMARTGLOBAL is an information and navigation service, not legal representation.
\n\n## Coverage limitations and transparency\n\n- Current curated legal-source seeds cover Mexico (federal and CDMX), United States (federal plus general state-agency directory starting points), Canada (federal and provincial/territorial starting points), United Kingdom (UK Home Office and Great Britain DVLA), Spain (national) and Vietnam (national).\n- This is not complete country-by-country legal coverage. U.S. state DMV requirements, Canadian provincial/territorial rules, UK Northern Ireland DVA rules, Mexican state-level driving rules and additional countries need individual official source records before FLYSMARTGLOBAL may present jurisdiction-specific guidance as reviewed.\n- The source monitor detects page-content changes; it does not interpret law or automatically publish legal conclusions. Administrators must review the official source and record publication/effective dates.\n- Never imply that every jurisdiction is monitored merely because its country appears in the global country selector. Show an explicit not-yet-covered state where no jurisdiction-specific official source has been curated.