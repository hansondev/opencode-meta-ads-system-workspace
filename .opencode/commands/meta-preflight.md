---
description: Validate a strategy and campaign preflight JSON, present the exact paused-creation preview, and gate on explicit approval without performing writes
---

Input: $ARGUMENTS

Expected input: a strategy path (for example `strategies/<slug>/strategy.md`) and optionally a preflight JSON path. If no arguments are given, ask for the strategy path and any existing preflight file; do not guess.

Load the `meta-campaigns` skill and run its preflight workflow only:

1. Validate the strategy:
   `node scripts/validate-strategy.mjs <strategy.md> --strict-assets`
   Stop and report errors if it does not pass.
2. Assemble or check the preflight JSON against the current schema (see `templates/campaign-preflight.example.json`): `approval` (`plan_digest`), `account` (`ad_account_id`, `currency`, `page_id`, `pixel_id`, `landing_url`, `timezone`), optional `destination` (`mode`: `new` | `existing` | `mirror`, `reference` IDs, `mirrored_fields` only for mirror), `strategy_path`, `tracking_config_path`, `creative_manifest_path`, aggregate `max_daily_budget_minor`, `assets` (name/path/exists), `create_status: "PAUSED"`, and `activate: false`. Resolve the workspace's single account with `node scripts/workspace-account.mjs read`; `account.ad_account_id` must match it and the tracking config, and any existing strategy/approval record naming another account is a stop condition. Verify `tracking/tracking-config.md` is `ready`, verified, states `CAPI: not configured (out of scope)`, and matches the account/strategy including attribution window. Verify the creative manifest marks every strategy asset `approved` with `exists: true`. Check assets exist and paths match the strategy, and check any destination/mirror reference values are in the validated `destination` block or strategy (not invented or unapproved). Never fill an approval record before the user approves.
3. Confirm Meta interface capability with a read-only check only (live `meta-ads` MCP tools or `meta auth status` / `meta ads adaccount list --output json` for the CLI; never direct Graph API calls) and confirm the configured account is present by ID and name; stop on absence or mismatch. Do not call any write/activation endpoint. Record which backend will carry which operation and any unavailable capability. Known MCP `-32602 "meta"` interop errors or "gradually rolled out" upload replies are availability signals, not bad credentials: note the route fallback or stop and present choices.
4. Run:
   `node scripts/validate-campaign-preflight.mjs <preflight.json>`
   Report the exact validation output. Before approval, approval-field errors are expected; resolve every other error first (destination block, tracking/manifest/assets, budgets, URLs) and copy the expected `plan_digest` only after explicit approval. After writing the real approval record with that digest, re-run the validator and require `allowed: true` with zero errors before declaring the preflight ready. Also confirm the planned destination/mirror values are in the validated `destination` block or strategy, with unreadable fields listed as gaps, and confirm copy handoff version/hash matches the strategy.
5. Optionally dispatch the read-only `meta-reviewer` subagent with the strategy path, preflight path, and validator outputs, and include its verdict. Blocker findings must be resolved before proceeding.
6. Present the exact paused-creation preview for the user: account/Page/pixel/currency/timezone, campaign and ad set names, objectives, daily budgets in minor and major units, durations, optimization goals/promoted objects, targeting, asset paths and status, creative copy (primary text, headline, description, CTA, and the full `copy_pool` plus copy-handoff version/hash when present), destination URLs with UTMs, kill/scale thresholds, destination block (mode, reference IDs, mirrored fields with source labels)/backend route, planned `ad-runs/` ledger path, and explicit notice that creation is PAUSED with no activation included. The separate verbatim copy approval gate and run ledger writing happen in `/meta-create-paused` before any upload/create; this preflight does not write.
7. Ask for explicit approval for `scope: "create-paused"`. Do not create, update, pause, or activate anything in this command. Do not record approval until the user explicitly gives it; then update the preflight file and re-run the validator before handing off to the create step.

Safety rules:

- Resolve the workspace account only with `node scripts/workspace-account.mjs read`; never read `.env` directly, print tokens, or call direct Graph API endpoints.
- Never run live write or activation calls from this command. Activation requires a separate explicit approval with `scope: "activate"` and matching object IDs.
- Never echo or embed tokens or credentials; if `$ARGUMENTS` contains secret-looking content, refuse to repeat it and tell the user to use environment variables/platform secret storage.
- Do not bypass, edit, or weaken validation scripts, approval fields, budgets, or status checks to make the preflight pass.
- Report results with the exact commands run and their outcomes; say clearly if the scripts are missing or fail.
