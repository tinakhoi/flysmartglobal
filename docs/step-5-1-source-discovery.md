# Step 5.1 — zero-cost official immigration source collection

## Binding cost policy

- FLYSMARTGLOBAL visa/immigration collection uses public government and intergovernmental websites, public government RSS/Atom feeds, public legal gazettes, official embassy/consulate pages and other explicitly free official sources.
- No paid visa database, paid visa API, paid search API, paid crawler, or new subscription is permitted for this collection.
- The legacy Brave-powered discovery function is disabled in code. A previously configured Brave key must not trigger requests or charges through this feature.
- Do not use a third-party visa matrix as the legal authority. A free catalogue may be used only as a discovery index; every candidate URL must be fetched from and verified against the issuing government or intergovernmental authority.
- Respect robots.txt, published access terms, rate limits and copyright. Do not bypass access controls, scrape prohibited systems, or copy restricted commercial datasets.

## Free collection pipeline

1. **Country inventory:** maintain ISO country/territory records and map each jurisdiction to its immigration, foreign-affairs, border, eVisa, legal-gazette and consular authorities.
2. **Official source discovery:** use curated source links, government open-data catalogues and official RSS/Atom feeds. Third-party CC BY source directories may suggest candidate URLs, but do not establish official status.
3. **Direct source capture:** fetch public HTML, PDF, RSS/Atom or structured government data from the official host. Store canonical URL, authority, country/jurisdiction, topic, content hash, capture time, HTTP status and source metadata.
4. **Change detection:** compare snapshots and create review candidates when source content changes. A change notification is not itself a changed visa rule.
5. **Human verification:** reviewer checks exact source text, applicable passport nationality, document class, purpose, stay, dates and jurisdiction; records evidence excerpt, checked time and reviewer.
6. **Rule publication:** only approved, evidence-backed records enter the verified visa/transit/residence rule registry.
7. **AI answers:** AI retrieves only approved evidence for definitive assessments. Unreviewed candidates are labelled unverified; missing/conflicting/stale evidence returns Further verification required.

## Data coverage targets and honest reporting

- Target: discover at least one valid official source for every country/territory where such a public source is available.
- Coverage must be reported separately for: countries inventoried, official sources discovered, sources fetched, snapshots captured, changes awaiting review, verified rules, verified application routes and verified consular offices.
- Never describe a country as visa-covered merely because a source URL or third-party reference record exists.
- Do not infer visa-free status from missing data.

## Existing free infrastructure

- Cloudflare D1 stores source registry, snapshots, sync state and review evidence within current available quota.
- Cloudflare Worker fetches public source URLs directly and runs bounded scheduled capture.
- Existing Workers AI may be used only within its available quota for summarization/triage; it cannot approve legal rules. If unavailable or quota-limited, source capture and human review continue without AI.
- Existing TravelRequirements.info and Passport Privilege CC BY 4.0 catalogues may be used as attributed discovery indexes only. Their passport/destination matrix and portal listings are not FSG-verified government rules.
- Canada IRCC public Atom feed is an example of an official government feed.

## Security and legal boundaries

- Allow HTTPS only; validate host and redirect destination; reject localhost/private-network targets and unsafe ports; cap response size and timeout; deduplicate URLs; enforce per-host fetch intervals.
- Do not expose internal reviewer IDs, credentials, personal trip data or private source-capture diagnostics publicly.
- Preserve source attribution and licence notices for any third-party catalogue used as a directory.
- If a government site blocks automated access or has restrictive terms, record the limitation and use its public browser-accessible page for manual review instead of bypassing controls.

## Operational schedule

The existing six-hour source snapshot and country-source rotation may continue only within current free Cloudflare quota. Monitor D1 row reads/writes and Worker subrequests. If quota is exhausted, stop or defer ingestion and report the coverage gap; do not upgrade a plan automatically.

## Admin review

Existing review endpoints remain admin-only. Approving a candidate requires an independent official-government verification URL and explicit human confirmation. Discovery, AI triage, source snapshots and source counts never auto-create visa rules.
