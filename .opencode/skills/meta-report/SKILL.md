---
name: meta-report
description: Read-only Meta Ads reporting through the connected `meta-ads` MCP tools or official `meta` CLI. Collect metrics with returned source values, reconcile account/timezone/currency/date range/attribution, distinguish unavailable data from zero, validate conversion semantics, and write a local weekly or ad hoc report. Use when the user asks for a weekly report, campaign performance review, reporting, dashboard numbers, creative performance, or trend and fatigue analysis.
---

# Meta Report (Read-Only Reporting)

Produce a local, source-backed report from Meta Ads data. This skill never writes to Meta, never deploys a dashboard, and never substitutes estimated or fabricated values for data it could not read. For a quick on-demand question (which ads are winning, CPA this week, should I kill anything), use `meta-performance-loop` / `/meta-performance`; this weekly report remains the fuller reconciliation and threshold matrix.

## Hard rules

- **Read-only.** Call only list/get/insights/account-metadata reads through the connected `meta-ads` MCP or the official Meta Ads CLI. Never call pause, budget, activation, creation, deletion, or any write action from this skill.
- **Report locally first.** Write the report to `reports/`. Do not deploy the upstream `meta-ads-dashboard`; its security and data-integrity blockers are documented in `docs/DASHBOARD-READINESS.md`.
- **No secrets in prompts, files, logs, or chat.** Use credentials already configured in the connected backend or platform secret storage. Resolve the non-secret `META_ADS_ACCOUNT_ID` only via `node scripts/workspace-account.mjs read`; never construct authenticated HTTP requests, read `.env` directly, or print, echo, or paste tokens. Let the connected MCP/CLI attach auth, and do not log credential values, Authorization headers, or signed URLs.
- **No invented values, IDs, or claims.** If a metric cannot be read, record it as `UNAVAILABLE` with the reason. Never write `0` for a failed or missing read.
- **No competitor performance claims.** Public ad-library signals (longevity, ad count, creative) are research observations, not conversions, CPA, ROAS, or profitability.
- **No live changes from recommendations.** Recommendations are proposals. Any pause, budget change, or activation requires a separate explicit user approval with the exact objects and scope.

## Inputs to load first

0. Resolve the workspace's single account with `node scripts/workspace-account.mjs read`; if missing, stop and point to `templates/pre-setup-prompt.md`. Never read `.env` directly.
1. `docs/IMPLEMENTATION_SPEC.md` §6.2, §8 for strategy/handoff and reporting constraints.
2. The active strategy document (e.g. `strategies/.../strategy.md`) for `kill_thresholds`, `scale_thresholds`, currency, campaign/ad-set names, and conversion target.
3. `tracking/tracking-config.md` for configured pixel, custom conversion ID/name, events, timezone, and currency. Treat missing fields as `UNKNOWN`, not defaults.
4. `context/identity.md` and `context/offers.md` only for naming the business/offer in the report; do not invent business facts.
5. Output format: `templates/weekly-report.md` for weekly reports.

## Argument defaults

If the user did not specify, use:
- Window: last 7 complete days in the ad account timezone, plus prior 7 days for comparison, and last 30 days for context.
- Level: account rollup plus campaign/ad-set/ad breakdown.
- Output: `reports/<YYYY-MM-DD>-weekly-report.md`.

If account, timezone, currency, or attribution window cannot be established from `tracking/tracking-config.md` or the ad account metadata, label them `UNKNOWN` and surface as a caveat; do not assume USD, UTC, or a 7-day-click window.

## Step 1 — Establish authorization and adapter

Prefer the existing connected `meta-ads` MCP server configured in `opencode.json` (discover the live registered callable names in the tool list). Otherwise use the official Meta Ads CLI (`meta auth status`, then `meta ads ... --output json`, configured by the user from the workspace root). Do not use direct Graph API HTTP calls, do not read `.env` directly, and do not ask the user to paste a token into chat. This workspace has no guaranteed live provider connection; if neither read-only backend is available, produce the report skeleton with every metric `UNAVAILABLE — no read-only Meta connection`, list what is needed, and stop.

Record in the report:
- adapter used (connected Meta MCP tool names, or official `meta` CLI version/commands),
- collection timestamp (UTC) and report timezone,
- credential type only (e.g. "read-only system user token"), never the value.

## Step 2 — Reconcile source identity before reading metrics

Read account metadata (id, name, timezone, currency, account status) and record a reconciliation block:
- The expected ID is the workspace's configured `META_ADS_ACCOUNT_ID` (resolved with `node scripts/workspace-account.mjs read`) and must also match `tracking/tracking-config.md` when present. Stop on any mismatch; never substitute a different account from the account list, even if the display name is similar.

| Field | Source value | Expected / tracking config | Match? |
|---|---|---|---|
| Ad account ID | `act_...` | workspace `META_ADS_ACCOUNT_ID` / tracking config | yes/no/UNKNOWN |
| Account timezone | IANA name | tracking config | yes/no/UNKNOWN |
| Account currency | ISO code | strategy currency | yes/no/UNKNOWN |
| Date range | inclusive start–end in account timezone | user request | yes/no |
| Attribution setting/window | e.g. 7d_click, 1d_view | tracking config / strategy | yes/no/UNKNOWN |
| Campaign filter | campaign ID(s) or `ALL_ACCOUNT` | strategy campaign | yes/no/UNKNOWN |

Rules:
- Date boundaries are computed in the **ad account timezone**, not the server timezone or UTC date.
- If no campaign filter is set, label results **"Account-level (all campaigns)"**. Never label account-wide data with a single campaign's name.
- If a campaign filter is set, apply the same filter to every query (rollups, timeseries, ad-level, actions). If any query could not apply it, mark the affected section `UNAVAILABLE — filter mismatch`.
- Attribution window changes affect conversion counts; if it was not confirmed, state `UNKNOWN` and avoid comparing conversions against targets that assume a different window.
- Amounts stay in the account currency. Do not convert currencies. Do not assume cents: use the account currency's minor units only where the API returns major units and state the conversion. Prefer reporting the API's major-unit strings alongside formatted values.

## Step 3 — Collect read-only metrics

Collect per window (current, prior, 30-day context):
- Account rollup: spend, impressions, reach (if available), clicks, inline link clicks, CTR, CPM, frequency, actions.
- Daily timeseries for trend analysis.
- Ad-level cumulative and (if needed) daily metrics: ad id, ad name, status, spend, impressions, link clicks, frequency, actions.
- Campaign/ad-set level spend and status for context.

Pagination and completeness:
- Follow pagination until exhausted for every list/insights call. Record rows returned and whether paging was exhausted.
- If paging could not be exhausted, mark affected totals `PARTIAL` and do not present them as complete.
- Record any failed query separately with its error class (auth, permission, rate limit, timeout, parse) and omit its values.

## Step 4 — Distinguish unavailable data from zero

For every metric cell, use one of:
- a number / formatted amount when the source returned a value (including a legitimate `0`),
- `UNAVAILABLE — <reason>` when the call failed, returned no row, lacked permission, or the field was absent,
- `N/A` only for a mathematically undefined rate (e.g. cost per conversion with zero conversions). Never show `$0` for an undefined cost.

Do not coerce errors, missing rows, or missing action entries to `0`. A zero spend/conversion is only valid when the source explicitly returned `"0"`. If upstream tooling or a dashboard coerces null/error values to zeros, do not copy those zeros; re-derive from raw responses or mark `UNAVAILABLE`.

## Step 5 — Validate conversion semantics

Identify the configured conversion first:
- From strategy/tracking: custom conversion ID and name, or a named standard event if that is the strategy target.
- Record the exact action type used, e.g. `offsite_conversion.custom.<id>` or `offsite_conversion.fb_pixel_lead` / `offsite_conversion.fb_pixel_complete_registration`.
- Inspect the `actions[]` array returned for the row and record observed action types.

Semantic mismatch check (required):
- If a custom conversion ID is configured, only `offsite_conversion.custom.<id>` (or the exact configured action) counts as that conversion. If it is absent, report the configured conversion as `UNAVAILABLE — configured custom conversion not present in actions[]`.
- If a fallback action such as `offsite_conversion.fb_pixel_lead` is present, report it **separately** under its own label/action type. Never silently substitute it for the configured conversion, never sum it into the configured conversion, and never call it "registrations" or "leads" if the strategy defines a different conversion.
- Flag `SEMANTIC MISMATCH` whenever the configured conversion cannot be read and only a fallback exists. Include both numbers side by side if both exist, clearly labeled.
- If no conversion is configured at all, state `Conversion target UNKNOWN`; report observed action types raw and do not compute cost per conversion against an assumed event.

## Step 6 — Creative performance

For each ad with spend in the window, report: ad id/name, status, spend, impressions, link clicks, link CTR, frequency, configured conversions, cost per configured conversion, and share of spend. Sort by spend and by cost per conversion where defined. Note ads with spend but no impressions or no conversion data as `UNAVAILABLE` rather than infinite/zero cost. Do not declare a winner from insufficient data (e.g. low spend or learning phase).

## Step 7 — Trend and fatigue signals

Compute current vs prior period deltas for spend, conversions, cost per conversion, CTR, CPM, frequency. Signals to flag, with evidence values:
- rising frequency and falling link CTR with rising CPM (creative fatigue candidate),
- rising cost per conversion after spend threshold,
- spend without delivery or delivery collapsing,
- conversion tracking gaps or sudden action-type changes.

Treat these as signals for review, not proof of cause or guaranteed future performance. If data is partial or the window is in learning, say so.

## Step 8 — Recommendations tied to strategy thresholds

Read the strategy's `kill_thresholds` and `scale_thresholds`. For each relevant threshold, produce a row:

| Threshold (from strategy) | Current value | Window / source | Status | Recommended action |
|---|---|---|---|---|

Status must be one of: `MET`, `NOT MET`, `INSUFFICIENT DATA`, `NOT EVALUABLE — <reason>`. Cite the strategy file path and threshold text. Do not invent thresholds; if the strategy has none or is unreadable, mark all threshold rows `NOT EVALUABLE` and say a strategy threshold is required.

Separate **recommendations** from **approval-needed next actions**. No recommendation may be executed by this skill.

## Step 9 — Write the report

- Weekly: render `templates/weekly-report.md` to `reports/<YYYY-MM-DD>-weekly-report.md`.
- Ad hoc: same sections, or a subset requested by the user, always keeping source/window per KPI, caveats, and conversion semantics.
- Never overwrite an existing report with different data silently; use a suffix or ask.
- Include the data-quality/caveats section even when clean (write "No known data-quality issues within checked scope" and list what was checked).

## Step 10 — Self-check before finishing

- Every KPI has a source, window, and status.
- No error/missing read is shown as zero.
- Conversion label and action type are explicit; fallback is separate.
- Account, timezone, currency, date window, attribution, and campaign filter are recorded.
- No token, secret, or credential appears anywhere.
- Recommendations cite strategy thresholds; approval-needed items are unexecuted.
- No competitor performance or profitability claims.
- Report file exists at the stated path and no other files were modified.
