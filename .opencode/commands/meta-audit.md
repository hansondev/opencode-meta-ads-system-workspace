---
description: Run a read-only 90-day Meta Ads account audit with explicit creative coverage and data gaps
---

Use the `meta-account-audit` skill to run a read-only account audit for this request:

$ARGUMENTS

Resolve the workspace's single account with `node scripts/workspace-account.mjs read` before account scoping. If the arguments are empty, list the connected Meta ad accounts read-only and confirm that exact configured ID by name and ID; default to the last 90 complete days in its timezone. Never pick another account, even if several accounts exist; stop on absence or mismatch.

Before collecting data:
1. Read `AGENTS.md`; resolve `META_ADS_ACCOUNT_ID` with `node scripts/workspace-account.mjs read`; read `tracking/tracking-config.md` and the active strategy under `strategies/` when present. Treat template `UNKNOWN` values as gaps.
2. Confirm the configured account is available through the live read-only Meta backend; stop on mismatch or absence. Never ask for or print a token, read `.env` directly, call Meta write endpoints, or use direct Graph API URLs; only the account helper may read the non-secret ID from `.env`.
3. Reconcile account ID/name, timezone, currency, window, attribution, and configured conversion before collecting metrics. Use `UNAVAILABLE — <reason>` for failed or unsupported reads and never replace missing values with zero.
4. Collect structure, settings, creatives, and performance within the ~200-ad cap. Always measure creative coverage before analyzing copy. Run `node scripts/meta-audit-coverage.mjs` with the observed counts when shell is available. Prefix partial findings with `partial coverage`; block completion below 90% unless the user explicitly accepts the gap.
5. Write one private report using `templates/account-audit.md` to `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md`; never overwrite silently and never write account data outside that gitignored tree. Do not modify other workspace files.
6. End with the audit label (`audit complete` only when coverage passes and no material section is a gap; otherwise `audit PARTIAL` with the gap), the private report path, and unexecuted recommendations. Audit findings never satisfy preflight, approve assets, or authorize any live Meta action.
