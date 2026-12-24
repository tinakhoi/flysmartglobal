#!/usr/bin/env node
/**
 * Static release guard for FLYSMARTGLOBAL staging.
 * This validates repository configuration only; it does not provision Cloudflare
 * resources, authenticate to D1, apply migrations, or prove a live staging deployment.
 */
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const deploy = read("../.github/workflows/deploy-staging-api.yml");
const smoke = read("../.github/workflows/staging-smoke.yml");
const smokeScript = read("./staging_smoke.mjs");
const productionConfig = read("../worker/wrangler.toml");
const runbook = read("../docs/STAGING_RELEASE_RUNBOOK.md");

const checks = [
  ["staging deploy is manual-only", /on:\s*\n\s+workflow_dispatch:\s*\n/.test(deploy)],
  ["staging deploy uses protected staging environment", /environment:\s*staging/.test(deploy)],
  ["staging Worker has a distinct name", deploy.includes("flysmartglobal-api-staging")],
  ["staging D1 has a distinct name", deploy.includes("flysmartglobal-staging")],
  ["staging D1 ID comes from a protected secret", /STAGING_D1_DATABASE_ID:\s*\$\{\{\s*secrets\.STAGING_D1_DATABASE_ID\s*\}\}/.test(deploy)],
  ["production D1 ID is explicitly rejected", /STAGING_D1_DATABASE_ID.*a5a3b1a1-b988-4d65-a650-0ab36b9acec7/.test(deploy)],
  ["staging origin must be HTTPS and reject production hosts", /requiredHttps[\s\S]*flysmartglobal\.pages\.dev[\s\S]*smartglobal\.pages\.dev/.test(deploy)],
  ["migrations target staging D1 only", /d1 migrations apply flysmartglobal-staging --remote --config wrangler\.staging\.generated\.toml/.test(deploy)],
  ["all staging credentials come from protected staging secrets", [
    "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "STAGING_D1_DATABASE_ID",
    "STAGING_SESSION_SECRET", "STAGING_ADMIN_BOOTSTRAP_SECRET",
    "STAGING_AFFILIATE_INGEST_SECRET", "STAGING_RESEND_API_KEY"
  ].every(name => deploy.includes(`secrets.${name}`))],
  ["staging secrets are not hard-coded as literal values", !/(?:SESSION_SECRET|ADMIN_BOOTSTRAP_SECRET|AFFILIATE_INGEST_SECRET|RESEND_API_KEY):\s*["'][^"'$]+["']/.test(deploy)],
  ["staging migration runs before secret setup and Worker deploy", (() => {
    const migration = deploy.indexOf("Apply all D1 migrations to the staging database only");
    const secrets = deploy.indexOf("Configure staging-only Worker secrets");
    const publish = deploy.indexOf("Deploy the staging Worker");
    return migration >= 0 && secrets > migration && publish > secrets;
  })()],
  ["temporary generated config is removed", /if: always\(\)[\s\S]*rm -f worker\/wrangler\.staging\.generated\.toml/.test(deploy)],
  ["smoke test is manual-only and uses protected staging URL", /workflow_dispatch/.test(smoke) && /STAGING_API_BASE_URL:\s*\$\{\{\s*secrets\.STAGING_API_BASE_URL\s*\}\}/.test(smoke)],
  ["smoke test rejects production hosts", /flysmartglobal\.pages\.dev/.test(smokeScript) && /smartglobal\.pages\.dev/.test(smokeScript)],
  ["smoke test is read-only", /read-only/i.test(smoke) && !/method:\s*["']POST["']/.test(smokeScript)],
  ["production Wrangler config remains the production binding", /database_name = "flysmartglobal"/.test(productionConfig) && /a5a3b1a1-b988-4d65-a650-0ab36b9acec7/.test(productionConfig)],
  ["runbook requires separate Pages Preview D1 binding", /Preview.{0,12}environment only[\s\S]*flysmartglobal-staging/.test(runbook)]
];

let failed = false;
for (const [label, ok] of checks) {
  console.log((ok ? "PASS " : "FAIL ") + label);
  if (!ok) failed = true;
}
if (failed) process.exit(1);
console.log("\nSTAGING CONFIGURATION GUARDS PASSED. Live Cloudflare/D1 provisioning and API acceptance remain separate requirements.");
