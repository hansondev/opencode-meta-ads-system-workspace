---
description: Validate a strategy and campaign preflight JSON, present the exact paused-creation preview, and gate on explicit approval without performing writes
---

Input: $ARGUMENTS

Expected input: a strategy path (for example `marketing/strategies/<slug>/strategy.md`) and optionally a preflight JSON path. If no arguments are given, ask for the strategy path and any existing preflight file; do not guess.

Load the `meta-campaigns` skill and run its preflight workflow only:

1. Validate the strategy:
   `node scripts/validate-strategy.mjs <strategy.md> --strict-assets`
   Stop and report errors if it does not pass.
2. Assemble or check the preflight JSON against the current schema (see `templates/campaign-preflight.example.json`): `approval` (`plan_digest`), `account` (`ad_account_id`, `currency`, `page_id`, `pixel_id`, `landing_url`, `timezone`), `strategy_path`, `tracking_config_path`, `creative_manifest_path`, aggregate `max_daily_budget_minor`, `assets` (name/path/exists), `create_status: "PAUSED"`, and `activate: false`. Verify `tracking/tracking-config.md` is `ready`, verified, states `CAPI: not configured (out of scope)`, and matches the account/strategy including attribution window. Verify the creative manifest marks every strategy asset `approved` with `exists: true`. Check assets exist and paths match the strategy. Never fill an approval record before the user approves.
3. Confirm Meta interface capability with a read-only check only; do not call any write/activation endpoint.
4. Run:
   `node scripts/validate-campaign-preflight.mjs <preflight.json>`
   Require `allowed: true` with zero errors before declaring the preflight ready. Before approval, approval-field errors are expected; resolve every other error and copy the expected `plan_digest` only after explicit approval. Report the exact validation output.
5. Optionally dispatch the read-only `meta-reviewer` subagent with the strategy path, preflight path, and validator outputs, and include its verdict. Blocker findings must be resolved before proceeding.
6. Present the exact paused-creation preview for the user: account/Page/pixel/currency/timezone, campaign and ad set names, objectives, daily budgets in minor and major units, durations, optimization goals/promoted objects, targeting, asset paths and status, destination URLs with UTMs, kill/scale thresholds, and explicit notice that creation is PAUSED with no activation included.
7. Ask for explicit approval for `scope: "create-paused"`. Do not create, update, pause, or activate anything in this command. Do not record approval until the user explicitly gives it; then update the preflight file and re-run the validator before handing off to the create step.

Safety rules:

- Never run live write or activation calls from this command. Activation requires a separate explicit approval with `scope: "activate"` and matching object IDs.
- Never echo or embed tokens or credentials; if `$ARGUMENTS` contains secret-looking content, refuse to repeat it and tell the user to use environment variables/platform secret storage.
- Do not bypass, edit, or weaken validation scripts, approval fields, budgets, or status checks to make the preflight pass.
- Report results with the exact commands run and their outcomes; say clearly if the scripts are missing or fail.
