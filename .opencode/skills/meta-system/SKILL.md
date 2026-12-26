---
name: meta-system
description: Orchestrate the end-to-end OpenCode Meta Ads workflow phase by phase. Use when the user asks to run the full Meta Ads system, continue the next phase, or check what is ready. Enforces context, research, strategy, creative, tracking, paused-campaign, and reporting gates.
---

# Meta Ads System Orchestrator

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first. Work in this order unless the user explicitly resumes at a later phase with its inputs present.

## Phase status check

Inspect which artifacts already exist before starting. First resolve the workspace's single account with `node scripts/workspace-account.mjs read`; if missing or invalid, stop and point to `templates/pre-setup-prompt.md`. Never read `.env` directly. Treat any mismatch between that ID, live account metadata, tracking config, strategy, preflight, or approvals as a hard stop; use a fresh clone for another account.

| Phase | Ready when |
|---|---|
| 0 Account | `META_ADS_ACCOUNT_ID` resolves to one normalized `act_<digits>` ID and no existing record names another account |
| 1 Context | `context/identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md` exist and contain no unresolved required `UNKNOWN` fields |
| 2 Research | `research/competitors/<label>/<date>-<mode>/top-10-handoff.json` exists with sources and run manifest |
| 3 Funnel | `research/funnels/<slug>/teardown.md` has all seven sections, citations, and confidence tags |
| 4 Strategy | `strategies/<id>/strategy.md` passes `node scripts/validate-strategy.mjs <path>` (planned assets may warn; strict at preflight) |
| 4b Copy (optional) | When `/meta-copy` was used, `strategies/<strategy-id>/copy-handoff.md` exists with an approved 5/5/3 block and content hash, and any synced strategy creative `primary_text`/`headline`/`description` plus `copy_pool` matches that approved block exactly |
| 4c Script/storyboard (optional) | When `/meta-script` was used, `marketing/scripts/<plan-slug>/production-plan.md` passes `node scripts/validate-production-plan.mjs <plan>` and has a `meta-script-reviewer` verdict with no BLOCK findings; the plan does not approve assets, publish, or satisfy preflight |
| 5 Creative | `assets/creatives/<strategy-id>/manifest.json` exists; approved assets are marked approved by the user; Nano Banana assets follow `nano-banana-image-ad` and typography/UI assets follow `chatgpt-image-ad` (prompt approval, credit gate, visual QA) and `meta-creative-reviewer` verdict is recorded when used |
| 6 Tracking | `tracking/tracking-config.md` has verified pixel/event/conversion/UTM details and no secrets |
| 7 Campaign | `node scripts/validate-campaign-preflight.mjs <preflight.json>` passes (ready tracking, approved manifest, matching values, valid plan digest, aggregate cap); user approved `create-paused` |
| 8 Report | Reports reconcile against source data with caveats |
| 8b Performance check (on-demand) | When `/meta-performance` is used, the dated private report under `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` passes `node scripts/validate-performance-report.mjs` and has a `meta-performance-reviewer` verdict with no BLOCK findings; recommendations are unexecuted |

## Execution rules

1. Announce the current phase and missing prerequisites. Verify the configured account before any account-scoped work and stop on mismatch instead of switching accounts.
2. Load the matching skill for the phase. Do not skip context or playbook gates.
3. Ask only for what is needed; batch questions where sensible.
3b. After the strategy, optionally route copy work through `/meta-copy` (`human-ad-copy`): it enforces a claim ledger, the no-em-dash rule, the 5/5/3 copy pool, and `node scripts/validate-copy.mjs`, then presents the handoff block verbatim for explicit approval before syncing it into strategy creative copy and optional `copy_pool`. Never treat copy approval as `create-paused` or activation approval.
3c. For strategy video creatives or a standalone video idea, optionally route pre-production through `/meta-script` (`scripting-and-storyboarding`): it writes a SCENE plan at `marketing/scripts/<plan-slug>/production-plan.md`, validates it with `node scripts/validate-production-plan.mjs`, and gets a `meta-script-reviewer` verdict. The plan is planning only; the human shoots/generates and judges, and the final video still enters `/meta-creative` manifest + human approval. Never treat a production plan as asset, preflight, or activation approval.
3d. For on-demand performance questions ("which ads are winning?", "what's my CPA this week?", "should I kill any ads?"), route to `/meta-performance` (`meta-performance-loop`): it runs the auth-before-data check, compares returned metrics against user-stated goals or the active strategy's `kill_thresholds`/`scale_thresholds`, writes a private report under `reports/meta-performance/`, validates it with `node scripts/validate-performance-report.mjs`, and returns 2 to 4 unexecuted recommendations mapped to other commands. It never pauses, scales, activates, or creates anything; any live change remains a separate confirmation-gated mutation. The fuller weekly report stays `/meta-report`; the dated audit baseline stays `/meta-audit`.
4. Before any paid, provider, or Meta write call, state exactly what will happen, which account/resources are affected, and request explicit approval.
5. After each phase, show output paths and verification results. Update a short status in `logs/workflow-status.md` (non-secret).
6. Stop and report blockers instead of inventing inputs or claiming live verification.

## Delegation

Use `meta-researcher` for public evidence gathering, `meta-evidence-reviewer` after a funnel teardown, `meta-strategy-reviewer` after drafting a strategy, `meta-copy-reviewer` after drafting a copy handoff or syncing copy into a strategy, `meta-script-reviewer` after drafting a production plan under `scripting-and-storyboarding`, `meta-creative-reviewer` after drafting or generating creative assets under `meta-ad-creative` / `nano-banana-image-ad` / `chatgpt-image-ad`, `meta-performance-reviewer` after drafting a performance check under `meta-performance-loop`, and `meta-reviewer` before campaign preflight. Give each subagent exact file paths; subagents start with fresh context.

## Gated write commands

After preflight passes and the user explicitly approves a `scope: "create-paused"` record with `plan_digest`, use `/meta-create-paused` (or the `meta-campaigns` skill) to create only paused objects and read them back. That flow also requires the separate verbatim copy approval gate, a gitignored run ledger under `ad-runs/<run>/ledger.json`, live backend capability discovery (MCP or official CLI only), one flexible creative per media asset, and read-back verification. Activation requires a separate `/meta-activate` invocation with explicit `scope: "activate"` approval and exact object IDs. Cleanup of run-owned objects uses `/meta-retire` after explicit per-ID confirmation and never touches pre-existing account objects. Never auto-activate from `/meta-system`.

## Next phase

After a validated strategy, run `/meta-copy` when ad copy still needs writing, revision, or validation; run `/meta-script` when a strategy video creative or video idea needs a shootable pre-production plan (the human still shoots/generates and judges, and the final video goes through `/meta-creative` manifest + approval); then continue with creative and tracking readiness. Copy sync edits to `strategy.md` invalidate any previous preflight `plan_digest`, so re-run `/meta-preflight` after copy is final. Do not proceed to campaign creation until assets are approved and tracking is verified. Never activate without separate explicit confirmation of object IDs and spend. After delivery, `/meta-performance` gives on-demand goal-judged performance checks and `/meta-report` gives the weekly report; neither executes recommended changes.
