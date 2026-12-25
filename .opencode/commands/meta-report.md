---
description: Generate a read-only Meta Ads report (weekly by default) reconciled against source data
---

Use the `meta-report` skill to produce a read-only Meta Ads report for this request:

$ARGUMENTS

If the arguments are empty, produce the weekly report for the last 7 complete days in the ad account timezone, with the prior 7-day comparison and last-30-day context, unless the strategy or tracking config specifies otherwise.

Before collecting metrics:
1. Read `docs/IMPLEMENTATION_SPEC.md` §6.2 and §8, the active strategy document (including `kill_thresholds` and `scale_thresholds`), and `tracking/tracking-config.md`.
2. Confirm the read-only adapter available in this environment (connected Meta tool or SDK with read-only credentials). If none is available, write the report skeleton with every metric `UNAVAILABLE` and state exactly what is needed; do not invent numbers and do not ask for secrets in chat.
3. Reconcile ad account ID, account timezone, currency, date range, attribution window, and campaign filter before reading performance data. Label account-wide data as account-level, never as a specific campaign.
4. Follow pagination and distinguish `UNAVAILABLE` from a real zero. If a configured custom conversion is missing from `actions[]`, report it as `UNAVAILABLE` and keep any `fb_pixel_lead` fallback as a separate labeled metric; flag the semantic mismatch.
5. Write the report to `reports/<YYYY-MM-DD>-weekly-report.md` using `templates/weekly-report.md`. Do not modify other files. Do not call Meta write endpoints, change budgets, pause or activate anything, launch paid APIs, or deploy the upstream dashboard.

Include a one-paragraph executive summary, the KPI table with source and window, spend/conversion/cost detail, creative performance, trend/fatigue signals, threshold-based decision recommendations, data-quality caveats, and approval-needed next actions. End by telling the user the report path and any `UNAVAILABLE` blockers. Any live action remains unexecuted until the user gives separate explicit approval for that exact action.
