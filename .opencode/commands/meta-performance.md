---
description: Run a read-only on-demand Meta ads performance check with goal-judged winners and losers, a saved private report, and unexecuted recommendations mapped to workspace workflows
---

Use the `meta-performance-loop` skill to answer this Meta ads performance question:

$ARGUMENTS

Work inside this workspace using workspace-relative paths. Read `AGENTS.md`, resolve `META_ADS_ACCOUNT_ID` with `node scripts/workspace-account.mjs read`, read `tracking/tracking-config.md`, and read any active strategy under `strategies/<strategy-id>/strategy.md`; optionally read the latest `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` as a dated baseline only. Never read `.env` directly, ask for a token in chat, or use direct Graph API calls; only the account helper may read the non-secret ID from `.env`.

Before reading metrics:
1. Detect the live Meta backend: connected `meta-ads` MCP tools from the live tool list, or `meta auth status` + `meta ads adaccount list --output json`. Prefer MCP when both are available; if neither works, stop and say Meta is not connected.
2. Run the connection check first and confirm the configured account by name and ID. Stop on absence or on any mismatch with `tracking/tracking-config.md` or the strategy; never present an empty result as a quiet window or switch accounts.
3. Default the window to the last 7 complete days in the account timezone when unstated, and state it. Resolve the configured conversion and attribution from `tracking/tracking-config.md` and the strategy; only the configured conversion counts (`SEMANTIC MISMATCH` and separate fallback when absent).
4. Pull aggregate and per-ad insights (MCP `ads_insights_performance_trend`; CLI `meta ads insights get --output json`), plus anomalies/context/errors where the backend supports them. Report MCP-only sections as unavailable on the CLI. Never write `0` for a missing/failed read.
5. Judge against the user's stated target first, otherwise the active strategy's `kill_thresholds` / `scale_thresholds` (same currency, respect `after_spend_major`). If none exists, present raw numbers and ask for a target; never invent one.
6. Fill `templates/performance-check.md` and save the private report to `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` without silently overwriting. Run `node scripts/validate-performance-report.mjs <report-path>` and fix every error.
7. Dispatch the read-only `meta-performance-reviewer` subagent with the report path, strategy/tracking paths, baseline path if used, and a supplied query/evidence summary (no secrets or raw payloads). Fix any BLOCK finding.

Return the short summary shape from the skill (totals, verdict vs goals, top and bottom creatives, notable items, 2 to 4 recommendations, report path, validation result, reviewer verdict). Every live action (pause, budget change, activation, generation, or launch) is unexecuted and requires separate explicit confirmation; route execution to the acting workspace workflow, never from this command. For a fuller weekly report use `/meta-report`; to refresh the 90-day baseline use `/meta-audit`.
