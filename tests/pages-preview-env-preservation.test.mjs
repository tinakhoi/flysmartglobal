import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../.github/workflows/validate-site.yml", import.meta.url), "utf8");
const start = workflow.indexOf('      - name: Deploy exact Git-integrated Cloudflare Pages Preview');
const end = workflow.indexOf('      - name: Diagnose Pages Advanced Mode worker routing and Gemini binding', start);
assert.ok(start >= 0 && end > start, "Pages Preview deployment step must exist");
const step = workflow.slice(start, end);

test("Pages Preview build config update does not replace or erase existing Preview secrets", () => {
  const patchStart = step.indexOf("CONFIG_PATCH=");
  const patchEnd = step.indexOf('UPDATED="$(curl', patchStart);
  assert.ok(patchStart >= 0 && patchEnd > patchStart, "Cloudflare config patch must be present");
  const patch = step.slice(patchStart, patchEnd);
  assert.match(patch, /CONFIG_PATCH='\{"build_config":/);
  assert.doesNotMatch(patch, /deployment_configs/, "Do not PATCH preview deployment_configs without preserving its complete env_vars map");
  assert.match(step, /VERIFIED_CONFIG=.*curl/);
  assert.match(step, /deployment_configs\.preview\.env_vars\.GEMINI_API_KEY\.type/, "Re-read Preview config after updating the project build settings");
  assert.match(step, /PREVIEW_GEMINI_TYPE.*secret_text/, "Require the existing Preview Gemini secret to remain present");
});

test("homepage chat fallback routes Preview hosts to staging and only production hosts to production", () => {
  const homepage = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(homepage, /productionApiHosts\.has\(location\.hostname\.toLowerCase\(\)\)/);
  assert.match(homepage, /flysmartglobal-api-staging\.tinakhoi0303\.workers\.dev/);
  assert.match(homepage, /flysmartglobal-api\.tinakhoi0303\.workers\.dev/);
});
