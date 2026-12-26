# Step 5.1 — worldwide official-source discovery

## What this adds

- Brave Search API discovery runs once per six-hour Worker schedule and rotates across Africa, the Americas, Asia-Pacific, Europe and the Middle East.
- Each search stores at most ten HTTPS candidates. Search results and snippets are untrusted input.
- Cloudflare Workers AI classifies at most one newly discovered candidate per run as a triage hint.
- Discovery candidates never become legal sources automatically. An administrator must confirm the country, jurisdiction, authority, topic and a separate official government verification URL before promotion into `legal_sources`.
- Dismissed candidates remain in the audit trail. This process does not create visa rules or legal advice.

## Required secret

Production status (25 December 2026): the Brave Search API key is configured on the Cloudflare Worker. The production health endpoint reports `globalSourceDiscovery: true`, and the deployment smoke test confirms worldwide search is configured. Do not add or paste the secret again. The six-hour scheduler is deployed; successful recurring searches and populated, reviewed source coverage must still be monitored separately.

From the repository root:

```sh
cd worker
npx wrangler secret put BRAVE_SEARCH_API_KEY
```

If the key ever needs rotation, update it only through the secure Cloudflare secret interface or Wrangler prompt. Never put it in source code, `wrangler.toml`, GitHub commits or browser JavaScript.

Alternatively, in Cloudflare Dashboard open Workers & Pages → `flysmartglobal-api` → Settings → Variables and Secrets → Add secret:
- Name: `BRAVE_SEARCH_API_KEY`
- Value: the private Brave Search API key

The current Brave Search API documentation lists Web Search at US$5 per 1,000 requests and includes US$5 monthly credits on each plan. At one query per six-hour schedule (about 120 requests/month), expected usage is about US$0.60/month before any additional queries or plan changes. Confirm current billing and credits in the Brave dashboard.

## Admin endpoints

- `GET /api/admin/legal/source-candidates` — inspect candidates, AI triage and discovery status.
- `POST /api/admin/legal/discover` — manually run the next regional search.
- `POST /api/admin/legal/source-candidates/review` — approve or dismiss a candidate. Approval requires `candidateId`, `decision: "approve"`, `confirmed: true`, `countryCode`, `jurisdiction`, `topic`, `agency`, `verificationUrl` and optional `checkIntervalHours` (6–168).

Example review body (replace all example values with a real reviewed candidate):

```json
{
  "candidateId": "candidate-id",
  "decision": "approve",
  "confirmed": true,
  "countryCode": "XX",
  "jurisdiction": "XX-NATIONAL",
  "topic": "visa",
  "agency": "Verified government authority",
  "verificationUrl": "https://official-government.example/visa-page",
  "checkIntervalHours": 24
}
```

## Important boundaries

- No search engine can guarantee complete worldwide legal coverage.
- Search snippets and AI classifications are not official evidence.
- Some government sites block automated requests, use JavaScript/PDFs or publish changes outside feeds. A failed fetch is reported as a source-health issue, not as proof that no change occurred.
- The six-hour schedule is periodic monitoring, not real-time notification.
- Visa eligibility still requires a matching human-approved rule for the exact passport, residence, destination, purpose, route and travel date.
