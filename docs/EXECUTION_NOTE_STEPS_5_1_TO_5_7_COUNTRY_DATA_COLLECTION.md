# FLYSMARTGLOBAL — Execution Note: Steps 5.1–5.7

**Purpose:** Record the approved implementation direction: collect, verify, integrate, and maintain country-by-country visa and immigration information; fix defects in a controlled sequence; do not advance a step until its acceptance criteria pass.

**Status:** Execution plan only. This document does not claim that country data has been collected, legally verified, deployed, or approved.

## Operating rules

1. Work in the order 5.1 → 5.2 → 5.3 → 5.4 → 5.5 → 5.6 → 5.7, respecting dependencies and the acceptance criteria already defined in the repository.
2. Fix one identified defect at a time. Before changing code for a failed run, inspect the exact workflow, job, failing step, logs, stack trace, affected code path, and whether the failure is a code defect, external-provider outage, quota/rate limit, secret/configuration issue, or test-environment issue.
3. Change only the root cause. Add or update a regression test, run the narrowest relevant test first, then the required CI suite. Do not repeatedly rerun a failed workflow without a diagnosis.
4. Create a checkpoint after each independently verified unit of work. Keep pull requests scoped and dependency order explicit.
5. Do not merge to main or deploy production until acceptance criteria, CI, preview/browser checks, and required live integration checks pass, and the owner approves.
6. Never fabricate visa rules, eligibility, fees, processing times, application channels, embassy/VAC addresses, flight numbers, or schedules.
7. External reference data and AI-discovered links are leads, not legal evidence. They must never automatically become verified rules.
8. Keep translation free-first. Do not add or subscribe to a paid translation provider/API unless the exact provider, price, limits, and reason are disclosed and the owner explicitly approves.

## Blocker handling — keep the roadmap moving

If a step is blocked by an expired provider entitlement, unavailable external service, exhausted free quota, missing owner-controlled credential, or another dependency that cannot reasonably be restored during the current work window:

- Inspect and record the exact evidence and the affected acceptance criteria. Do not label a skipped or blocked check as passed.
- Do not spend time on blind retries, invent a workaround, upgrade a paid plan, or change provider credentials without owner approval.
- Mark only the dependent acceptance items as **BLOCKED / WAITING**, preserve the checkpoint, and continue to the next roadmap step that is independently actionable and does not depend on the blocked item.
- Return to the blocked items when the dependency is available; do not silently drop them from the release gate.
- A code-related Run Failed is not an external blocker: inspect its job logs and code path, fix the confirmed root cause, add a regression test, and rerun only the relevant checks before moving on.

## Step 5.1 — Country-by-country visa and immigration intelligence

### Collection direction

Build a country-by-country source catalogue for every destination and passport nationality supported by the product. Collect information from the destination country's official immigration authority, ministry of foreign affairs, official eVisa/eTA portal, border authority, and official embassy/consulate pages. Use reputable secondary datasets only as clearly labelled fallback/reference material while official evidence is missing.

For each source and each extracted rule, retain at minimum:

- Destination country/territory and issuing passport nationality (where the rule is nationality-specific).
- Travel purpose, visa/entry category, permitted stay and relevant conditions.
- Entry outcome classification: visa-free, visa required, eVisa, eTA, visa on arrival, transit visa, or unknown/not yet verified.
- Official agency name, exact source URL, source type, source language, and jurisdiction.
- Evidence excerpt or captured snapshot/hash, retrieval timestamp, effective date (if stated), last-verified timestamp, and next review due date.
- Rule status, reviewer/admin identity, review timestamp, and reason for any rejection or supersession.
- Application route: official online portal, embassy/consulate, VAC, or other officially documented channel.
- Fees and processing estimates only when directly supported by a current official source; preserve currency, date, category, and location context.
- Embassy/consulate/VAC contact and location only when confirmed from the official provider's own directory.

### Trust and publication states

Use explicit states such as `DISCOVERED_UNVERIFIED`, `OFFICIAL_SOURCE_CAPTURED`, `PENDING_HUMAN_REVIEW`, `HUMAN_VERIFIED`, `NEEDS_RECHECK`, and `SUPERSEDED`. Only an approved human-verified record may feed a verified legal-rule result. When evidence is absent, conflicting, stale, or inaccessible, return `NOT_YET_VERIFIED` / review required rather than guessing.

### Integration and safeguards

- Integrate the existing passport × destination reference matrix as a lookup aid, preserving its licence and attribution. Do not describe its matrix rows as verified FLYSMARTGLOBAL legal decisions.
- Make country/source ingestion idempotent, rate-limited, retry-safe, observable, and quota-aware. Use incremental sync and bounded batches; avoid unbounded D1 scans and repeated full-table reads.
- Keep source discovery separate from legal-rule publication. AI may classify and summarize candidate pages, but cannot approve a source or a rule.
- Add country-level coverage metrics that distinguish catalogue coverage, official-source coverage, captured evidence, human-reviewed rules, and current rules. Never combine these into one misleading “verified coverage” number.
- Record source changes and notify admins when evidence changes, becomes unavailable, or passes its review date.
- Ensure the traveler-facing result shows the exact source, verification status, last checked date, caveats, and official application link.

### Step 5.1 acceptance gate

- No invented or auto-approved legal rules.
- Country catalogue and passport/destination lookup are complete for the declared supported scope.
- Coverage metrics distinguish reference data from official captured sources and human-verified rules.
- Every published verified rule has provenance, evidence, reviewer, and current review metadata.
- Missing/ambiguous evidence fails closed to an unverified/review-required result.
- D1 quota, migration, API, admin-review, and browser regression tests pass without uncontrolled reads.
- Official application routes, fees, processing times, and consular/VAC records are only displayed when individually sourced and verified.

## Step 5.2 — AI Translator and Visual Travel Assistant

Implement against the existing Step 5.2 specification and its acceptance tests. Ground responses in the verified traveler/country context; preserve the distinction between translation and legal interpretation. Do not imply that translation changes the legal meaning of source documents. Keep the AI advisory and cite official sources for visa guidance. Do not introduce paid translation APIs without explicit approval.

## Steps 5.3–5.7 — Sequential execution

For each of Steps 5.3, 5.4, 5.5, 5.6, and 5.7:

1. Read the corresponding existing product/technical specification and acceptance matrix before coding.
2. Record prerequisites, current implementation, gaps, affected files/APIs, data dependencies, and test commands.
3. Select one highest-priority reproducible defect or missing acceptance item.
4. Implement the smallest safe correction and regression test.
5. Run targeted tests, then the relevant CI/browser/integration checks; audit failures from their logs before any retry.
6. Create a checkpoint and update the step's completion record only when evidence supports it.
7. Do not start the next step while required acceptance items remain blocked, except for the blocker-handling rule above: continue with independent work and keep the blocked acceptance items open.

**Specific known constraint for Step 5.4:** Preserve English, Spanish, and Vietnamese behavior while implementing the specified multilingual scope, including dynamic content and RTL handling. Free translation providers first; paid provider/API requires explicit prior approval with exact cost and limits.

## Release record template

For every completed unit, record:

- Step / defect:
- Root cause and evidence (workflow run, job, log, file, line/function):
- Change and regression test:
- Targeted test result:
- Full CI / browser / preview result:
- External dependency or quota caveat:
- Checkpoint branch and commit:
- PR and review status:
- Production verification (only after approved deployment):

**Do not mark complete based on a green UI mock, source discovery count, skipped check, or Preview build alone.**
