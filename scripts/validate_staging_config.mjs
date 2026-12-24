#!/usr/bin/env node
/**
 * Static release guard for FLYSMARTGLOBAL staging.
 * This validates repository configuration only; it does not provision Cloudflare
 * resources, authenticate to D1, apply migrations, or prove a live staging deployment.
 */
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const deploy = read("../.github/workflows/deploy-staging-api.yml");
const smoke = read("../.github/workflows/staging-smoke.yml");
const smokeScript = read("./staging_smoke.mjs");
const productionConfig = read("../worker/wrangler.toml");
const runbook = read("../docs/STAGING_RELEASE_RUNBOOK.md");

const checks = [
  ["staging deploy is manual-only", /on:\s*\n\s+workflow_dispatch:\s*\n/.test(deploy)],
  ["staging deploy uses protected staging environment", /environment:\s*staging/.test(deploy)],
  ["staging Worker has a distinct name", /name = \\"flysmartglobal-api-staging\\"/.test(deploy)],
  ["staging D1 has a distinct name", /database_name = \\"flysmartglobal-staging\\"/.test(deploy)],
  ["staging D1 ID comes from a protected secret", /STAGING_D1_DATABASE_ID:\s*\$\{\{\s*secrets\.STAGING_D1_DATABASE_ID\s*\}\}/.test(deploy)],
  ["production D1 ID is explicitly rejected", /STAGING_D1_DATABASE_ID.*a5a3b1a1-b988-4d65-a650-0ab36b9acec7/.test(deploy)],
  ["staging origin must be HTTPS and reject production hosts", /requiredHttps[\s\S]*flysmartglobal\.pages\.dev[\s\S]*smartglobal\.pages\.dev/.test(deploy)],
  ["migrations target staging D1 only", /d1 migrations apply flysmartglobal-staging --remote --config wrangler\.staging\.generated\.toml/.test(deploy)],
  ["staging secrets are isolated", /STAGING_SESSION_SECRET/.test(deploy) && /STAGING_RESEND_API_KEY/.test(deploy)],
  ["temporary generated config is removed", /if: always\(\)[\s\S]*rm -f worker\/wrangler\.staging\.generated\.toml/.test(deploy)],
  ["smoke test is manual-only and uses protected staging URL", /workflow_dispatch/.test(smoke) && /STAGING_API_BASE_URL:\s*\$\{\{\s*secrets\.STAGING_API_BASE_URL\s*\}\}/.test(smoke)],
  ["smoke test rejects production hosts", /flysmartglobal\.pages\.dev/.test(smokeScript) && /smartglobal\.pages\.dev/.test(smokeScript)],
  ["smoke test is read-only", /read-only/i.test(smoke) && !/method:\s*["']POST["']/.test(smokeScript)],
  ["production Wrangler config remains the production binding", /database_name = "flysmartglobal"/.test(productionConfig) && /a5a3b1a1-b988-4d65-a650-0ab36b9acec7/.test(productionConfig)],
  ["runbook requires separate Pages Preview D1 binding", /Preview environment only[\s\S]*flysmartglobal-staging/.test(runbook)]
];

let failed = false;
for (const [label, ok] of checks) {
  console.log((ok ? "PASS " : "FAIL ") + label);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log("\\nSTAGING CONFIGURATION GUARDS PASSED. Live Cloudflare/D1 provisioning and API acceptance remain separate requirements.");
