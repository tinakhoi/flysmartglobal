# FLYSMARTGLOBAL Admin Dashboard — Operations & API Notes

## Scope

The Admin Console is served at `/admin/`. It uses the Cloudflare Worker API and the D1 database configured by `worker/wrangler.toml` (`DB` binding). The dashboard does not use browser-side demo records in production. The browser acceptance test uses mocked responses only to verify rendering and interaction; production data is read from D1.

## Authentication and roles

- `POST /api/auth/login`: creates a signed, HttpOnly session cookie after credential verification.
- `GET /api/auth/me`: returns the current session identity and role.
- `POST /api/auth/logout`: revokes the current session.
- `user`: normal account; no Admin Console access.
- `admin`: can read operational dashboard, reports, users, audit logs, notifications, settings and source-management panels.
- `super_admin`: additionally may change user roles/status and update global system preferences.
- Public registration cannot assign an administrator role. Initial administrator bootstrap is a one-time server-side operation and must not expose its secret to browser code.

All protected API routes must enforce authorization in the Worker; hiding a button in the browser is not an authorization control.

## Dashboard API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admin/overview` | Summary metrics, partner clicks, confirmed affiliate events, payouts and provider finance snapshots. Optional `from` and `to` date filters use `YYYY-MM-DD`. |
| GET | `/api/admin/metric-details` | Paginated drill-down records for `users`, `trips`, `affiliateClicks`, or `affiliateEvents`. Supports `page`, `pageSize`, `q`, `from`, `to`, `filter`, `sort`, and `direction`. |
| GET | `/api/admin/reports` | D1-backed daily, weekly, monthly or yearly counts for users, trips, affiliate clicks and partner events. Query: `groupBy=daily\|weekly\|monthly\|yearly`, optional `from`, `to`. Aggregation uses the persisted IANA `report_timezone`; weekly periods start Monday and daylight-saving transitions are respected. |
| GET | `/api/admin/users` | Search/filter/sort/paginate user accounts. Query: `page`, `pageSize` (10–100), `q`, `role`, `status`, `sort`, `direction`. |
| POST | `/api/admin/users/role` | Super Admin changes a user's role. |
| POST | `/api/admin/users/status` | Super Admin activates/suspends an account; suspension revokes active sessions. |
| GET | `/api/admin/audit-logs` | Search and date-filter audit events with server-side pagination. Query: `page`, `pageSize`, `from`, `to`, `q`, `action`, `sort`, `direction`. |
| GET | `/api/admin/notifications` | Recent operational events with per-admin read state. |
| POST | `/api/admin/notifications/:id/read` | Marks an event as read for the current administrator. |
| GET | `/api/admin/settings` | Reads persisted dashboard preferences. |
| PUT | `/api/admin/settings` | Super Admin updates allowed preferences. |

Visa source, visa-rule, application-route, consular-office and partner-application administration is provided by the corresponding `/api/admin/legal/*`, `/api/admin/visa/*` and `/api/admin/partner-applications*` routes. Draft or third-party legal references must not be represented as verified traveler instructions without a recorded human review.

## Reporting and exports

- Reports aggregate persisted D1 rows; they are not fabricated sample values.
- Finance snapshots and commissions remain grouped by currency. Do not add unlike currencies into one total.
- CSV export uses UTF-8 with BOM for spreadsheet compatibility and prefixes formula-leading untrusted cell values to prevent spreadsheet formula injection.
- Excel export produces a modern `.xlsx` workbook with a valid Open XML package. Text cells are written as inline strings, not formulas.
- PDF action opens the browser print dialog with a print-specific layout; the administrator selects “Save as PDF”. It is not a server-generated PDF download.
- User and audit exports retrieve all matching pages for the active filters rather than exporting only the visible page.

## Database, audit and recovery

- User accounts, sessions, settings, notification read state, audit logs, visa sources and reporting records are persisted in D1.
- Administrative mutations write audit events. Access is enforced by the Worker session and role checks.
- Cloudflare D1 Time Travel is automatically enabled for supported production-backend databases; no manual enablement is required. Retention is 7 days on Workers Free or 30 days on Workers Paid, and Cloudflare documents no separate Time Travel restore fee.
- The Admin Settings page links to the repository's D1 recovery and point-in-time restore GitHub Actions workflow. It runs a non-destructive availability check daily and supports a manual restore only after the operator provides an ISO-8601 timestamp and the exact confirmation phrase RESTORE FLYSMARTGLOBAL D1.
- The restore workflow checks that the timestamp resolves to a retained bookmark, performs the in-place restore, reapplies the current D1 migrations, checks critical tables and verifies Worker health. A restore overwrites live production data and cancels in-flight D1 queries; only repository maintainers with GitHub Actions permission can run it.
- D1 Time Travel is point-in-time recovery within the same Cloudflare account, not an independent off-account backup. A separate R2 or external backup copy is not provisioned. Never expose database credentials or backup artifacts publicly.
- Before any destructive restore, confirm the target database/account, notify operators, choose a restore point before the incident, and validate restored records and critical workflows before reopening normal traffic.

## Known acceptance gaps to close before final handover

1. A native PDF generation/download flow is not implemented; current PDF output uses browser print-to-PDF.
2. An independent off-account D1 backup is not configured. Current recovery uses Cloudflare D1 Time Travel within the same account; the GitHub Actions restore workflow has not yet been exercised against a production incident.
3. The report timezone preference currently supports UTC, America/Mexico_City, America/New_York, Europe/London and Asia/Tokyo. Other IANA zones are not yet selectable.
4. The Admin Console currently supports the implemented account status/role and source-review actions; it is not a generic CRUD interface for every database table.

These limitations must remain visible in acceptance notes until the relevant implementation and recovery tests are completed. The report-timezone implementation has automated tests for Mexico City local-midnight boundaries, New York and London daylight-saving transitions, Monday-start weekly buckets, and monthly/yearly labels.
