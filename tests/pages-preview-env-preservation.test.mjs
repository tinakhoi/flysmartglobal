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

test("Cloudflare Pages preview alias uses the full normalized branch name without legacy truncation", () => {
  const aliasLines = workflow.split("\n").filter(line => line.includes("PREVIEW_SLUG="));
  assert.equal(aliasLines.length, 1, "only the Cloudflare alias metadata fallback may derive a branch slug; smoke tests must use immutable deployment URLs");
  for (const line of aliasLines) {
    assert.match(line, /tr '\[:upper:\]' '\[:lower:\]'/);
    assert.match(line, /sed 's\/\[\^a-z0-9-\]\/\-\/g/);
    assert.match(line, /s\/--\*\/\-/);
    assert.doesNotMatch(line, /cut -c1-28/, "do not truncate Pages aliases to the legacy 28-character limit");
  }
  const branch = "docs/step-5-6-marketplace-roadmap";
  const alias = branch.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  assert.equal(alias, "docs-step-5-6-marketplace-roadmap");
  assert.ok(alias.length > 28, "regression fixture must cover a branch alias longer than 28 characters");
});

test("Preview smoke tests use the exact immutable deployment URL, not a guessed branch alias", () => {
  const deploy = workflow.indexOf("- name: Deploy exact Git-integrated Cloudflare Pages Preview");
  const destination = workflow.indexOf("- name: Verify destination search against the exact Cloudflare Pages deployment");
  const diagnose = workflow.indexOf("- name: Diagnose Pages Advanced Mode worker routing and Gemini binding");
  assert.ok(deploy >= 0 && destination > deploy && diagnose > destination, "destination smoke must run after exact deployment discovery");
  const destinationBlock = workflow.slice(destination, diagnose);
  assert.match(destinationBlock, /steps\.pages_preview\.outputs\.preview_url/);
  assert.doesNotMatch(destinationBlock, /PREVIEW_SLUG/);
  const a2 = workflow.indexOf("- name: A2 Preview authentication integration");
  assert.ok(a2 > deploy, "A2 integration must run after exact Preview discovery");
  const a2Block = workflow.slice(a2);
  assert.match(a2Block, /steps\.pages_preview\.outputs\.preview_url/);
  assert.doesNotMatch(a2Block, /PREVIEW_SLUG/);
});

test("docs-only pull requests skip Pages deployment while Pages-affecting changes require exact Preview checks", () => {
  const detectStart = workflow.indexOf("- name: Detect Pages-affecting pull request changes");
  const deployStart = workflow.indexOf("- name: Deploy exact Git-integrated Cloudflare Pages Preview");
  assert.ok(detectStart >= 0 && deployStart > detectStart, "preview scope must be detected before Pages deployment");
  const detectEnd = workflow.indexOf("- name:", detectStart + 10);
  const detect = workflow.slice(detectStart, detectEnd);
  assert.match(detect, /if: github.event_name == 'pull_request'/);
  assert.doesNotMatch(detect, /steps\.preview_scope\.outputs\.required/, "scope detection must not depend on its own output");
  assert.match(detect, /git diff --name-only FETCH_HEAD HEAD/);
  assert.match(detect, /required=true/);
  assert.match(detect, /required=false/);
  assert.match(detect, /Skipping Cloudflare Pages Preview deployment/);

  const previewSteps = [
    "- name: Deploy exact Git-integrated Cloudflare Pages Preview",
    "- name: Verify destination search against the exact Cloudflare Pages deployment",
    "- name: Diagnose Pages Advanced Mode worker routing and Gemini binding",
    "- name: Verify AI chat through the Pages Advanced Mode worker handler",
    "- name: Diagnose Preview and upstream API routing",
    "- name: Verify Preview health connection evidence without exposing secrets",
    "- name: Verify Preview anonymous auth boundaries and admin visa route safety",
    "- name: Verify Global Visa Intelligence through the matching Pages preview API bridge",
    "- name: Verify Cloudflare Workers AI language catalogue through Pages preview API bridge",
    "- name: Verify 15-locale Pages preview routing",
    "- name: A2 Preview authentication integration"
  ];
  for (const name of previewSteps) {
    const start = workflow.indexOf(name);
    assert.ok(start >= 0, "missing preview-dependent step: " + name);
    const end = workflow.indexOf("- name:", start + 10);
    const block = workflow.slice(start, end < 0 ? workflow.length : end);
    assert.match(block, /steps\.preview_scope\.outputs\.required == 'true'/, "preview-dependent step must be gated by Pages-affecting changes: " + name);
  }
});
