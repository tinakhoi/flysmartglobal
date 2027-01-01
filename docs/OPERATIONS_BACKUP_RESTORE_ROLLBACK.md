# FLYSMARTGLOBAL — Backup, Restore and Rollback Runbook

Status: operational procedure documented; **not yet drill-verified**.
Scope: Cloudflare D1, `flysmartglobal-api` Worker and `flysmartglobal` Pages.
Safety: this document does not authorize a Production restore, rollback, migration or deployment. Obtain explicit owner approval before any destructive Production action.

## 1. Preconditions and evidence

Before a migration or release, record:

- Git commit SHA, PR and deployed Worker version ID.
- Pages deployment ID/URL and production branch commit.
- D1 database name/ID, storage backend version and migration list.
- Current D1 Time Travel bookmark (when supported).
- Provider/binding names and secret-presence status only; never export or print secret values.
- Health, API and critical user-journey smoke results.
- Operator, UTC start time, change ticket/reason and approval.

Run read-only inspection from `worker/` using the repository's pinned Wrangler version:

```sh
npx wrangler d1 info flysmartglobal
npx wrangler d1 migrations list flysmartglobal --remote
npx wrangler deployments list --name flysmartglobal-api
```

Confirm D1 reports the `production` storage backend before relying on Time Travel. Time Travel is automatic on supported D1 databases; current Cloudflare documentation states a 7-day recovery window on Workers Free and 30 days on Workers Paid. Confirm the actual account/database capability rather than assuming it.

## 2. Capture a recovery point

For a supported D1 production-backend database:

```sh
npx wrangler d1 time-travel info flysmartglobal
```

Record the returned current bookmark and UTC timestamp in the release evidence. To inspect a historical point without restoring:

```sh
npx wrangler d1 time-travel info flysmartglobal --timestamp="YYYY-MM-DDTHH:MM:SSZ"
```

Optional supplemental SQL export (not a substitute for Time Travel):

```sh
mkdir -p backups
npx wrangler d1 export flysmartglobal --remote --output="./backups/flysmartglobal-UTC_TIMESTAMP.sql"
```

Store exports only in an approved encrypted backup location; never commit database exports to Git. D1 export can block other database requests while running and has documented virtual-table limitations. Schedule and validate it accordingly. Do not run a Production export during peak traffic without approval.

## 3. Restore procedure — staging drill first

A D1 Time Travel restore overwrites the database in place and cancels in-flight queries. It is destructive.

1. Identify the incident timestamp/bookmark and the affected environment.
2. Obtain explicit owner approval and a second-person review of database name, ID, bookmark and expected data-loss window.
3. Record the current bookmark immediately before restore; this is the recovery point to undo the restore.
4. Prefer a staging restore drill first. Verify the target is `flysmartglobal-staging` and use `--config wrangler.staging.toml`.
5. For an approved restore, run interactively (never add `--force` in normal operations):

```sh
npx wrangler d1 time-travel restore flysmartglobal-staging --config wrangler.staging.toml --bookmark="<APPROVED_BOOKMARK>"
```

6. Capture the returned bookmark and message. Run migration-list, schema, row-count and application smoke checks. Confirm the app's expected schema version and critical owner-scoped records.
7. If the drill is not acceptable, restore to the pre-drill bookmark returned in step 3, then re-run the same checks.
8. Do not restore Production as a shortcut for a failed deployment. Production restore requires a separate explicit approval and incident plan.

For supported Production D1, the equivalent command is intentionally shown only as a guarded reference:

```sh
# DESTRUCTIVE — do not execute without explicit owner approval and incident review.
npx wrangler d1 time-travel restore flysmartglobal --bookmark="<APPROVED_BOOKMARK>"
```

The restore response's `previous_bookmark` is required to undo a restore. Record it securely before proceeding.

## 4. Worker rollback

A Worker rollback publishes the selected previous Worker version to 100% traffic. It does **not** revert D1 migrations or restore data.

1. Identify the last known-good Worker version ID from the deployment history and confirm its bindings/secrets still exist.
2. Check compatibility with the current D1 schema and Pages assets before rollback.
3. Obtain explicit owner approval.
4. Run interactively:

```sh
npx wrangler rollback "<KNOWN_GOOD_VERSION_ID>" --name flysmartglobal-api
```

5. Verify `/api/health`, auth boundaries, API bridge, flight/visa/translation critical routes and logs. Record the new rollback deployment/version ID.
6. If the old Worker is incompatible with the current schema or bindings, do not force rollback. Use a forward fix or an approved coordinated data/code recovery plan.

## 5. Pages rollback

Use Cloudflare Dashboard → Workers & Pages → `flysmartglobal` → Deployments. Select the last known-good deployment and use the platform rollback/redeploy action available for that deployment. Record the deployment ID, commit SHA and resulting URL.

After rollback, verify that cached/previously loaded pages do not request assets missing from the older deployment. Worker rollback and Pages rollback are separate operations and must be coordinated.

## 6. Migration safety and forward recovery

- Production migrations run before Worker deployment; a migration failure must stop deployment.
- Treat migrations as forward-only unless a reviewed, tested down-migration exists. Never improvise destructive SQL rollback.
- Confirm remote migration parity before deploying code that depends on a new schema.
- Prefer backward-compatible expand/contract migrations: add nullable structures, deploy compatible code, backfill in bounded batches, then remove old structures only in a later approved release.
- After a failed migration, inspect the exact D1 migration state and logs; do not manually mark a migration applied or edit the remote migrations table.
- A Worker rollback alone cannot undo schema changes. A D1 restore alone cannot roll back Worker/Pages assets.

## 7. Recovery validation checklist

A restore/rollback drill is PASS only when all are evidenced on the isolated staging environment:

- [ ] Pre-change Worker, Pages and D1 recovery points captured.
- [ ] Restore target and environment independently verified.
- [ ] D1 restore completed and returned a bookmark.
- [ ] Schema and migration state verified.
- [ ] Critical row counts and representative owner-scoped records verified.
- [ ] Worker rollback or redeploy completed with expected version.
- [ ] Pages deployment points to compatible assets.
- [ ] Health, auth/RBAC, owner isolation and critical journeys pass.
- [ ] Logs contain no secret values or sensitive traveler data.
- [ ] Recovery time, data-loss window, operator and evidence recorded.
- [ ] Undo path using the pre-restore bookmark demonstrated.

Until this drill is executed, mark backup/restore/rollback as **DOCUMENTED / NOT DRILL-VERIFIED**, not PASS.

## 8. Quota and release controls

- If D1 daily row-read quota is exhausted, mark the dependent remote backup/migration/verification task BLOCKED or SKIPPED and continue only with independent checks.
- Do not bypass Cloudflare quotas, upgrade a paid plan, run destructive D1 actions, alter Production bindings or expose secrets without explicit owner approval.
- Keep the release boundary: no merge to `main` and no Production deployment until the complete acceptance gate passes and the owner explicitly approves.

## Official Cloudflare references

- D1 Time Travel and backups: https://developers.cloudflare.com/d1/reference/time-travel/
- D1 import/export: https://developers.cloudflare.com/d1/best-practices/import-export-data/
- Worker rollbacks: https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
