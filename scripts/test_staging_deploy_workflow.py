#!/usr/bin/env python3
"""Guard the staging deploy workflow against accidental production/email coupling."""
from pathlib import Path

workflow = Path(".github/workflows/deploy-staging-api.yml").read_text(encoding="utf-8")
required = [
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "STAGING_D1_DATABASE_ID",
    "STAGING_SITE_ORIGIN",
    "STAGING_SITE_ORIGINS",
    "SESSION_SECRET",
    "ADMIN_BOOTSTRAP_SECRET",
    "AFFILIATE_INGEST_SECRET",
]
required_line = next(
    (line for line in workflow.splitlines() if "for name in CLOUDFLARE_API_TOKEN" in line),
    "",
)
assert required_line, "Core staging configuration validation loop is missing."
for name in required:
    assert name in required_line, f"Required staging setting missing: {name}"
for optional in ["FSG_AUTH_FROM_EMAIL", "FSG_SUPPORT_FROM_EMAIL", "FSG_SUPPORT_ADMIN_EMAIL", "RESEND_API_KEY"]:
    assert optional not in required_line, f"Email setup must not block staging: {optional}"
assert 'if [ -n "${RESEND_API_KEY:-}" ]; then' in workflow, "Resend secret must be conditional."
assert "staging email features will remain disabled" in workflow
assert "21f27cc8-cd91-4b93-b1e2-80435735f410" in workflow, "Pinned staging D1 ID guard missing."
assert "a5a3b1a1-b988-4d65-a650-0ab36b9acec7" not in workflow, "Production D1 ID must never appear in staging workflow."
assert "flysmartglobal-api-staging" in workflow
assert "wrangler.staging.generated.toml" in workflow
print("PASS staging deployment requires core staging credentials only.")
print("PASS email sender values and Resend remain optional until domain setup.")
print("PASS staging D1 identity is pinned and production D1 is excluded.")
