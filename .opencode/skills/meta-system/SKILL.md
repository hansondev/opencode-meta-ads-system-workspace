---
name: meta-system
description: Orchestrate the end-to-end OpenCode Meta Ads workflow phase by phase. Use when the user asks to run the full Meta Ads system, continue the next phase, or check what is ready. Enforces context, research, strategy, creative, tracking, paused-campaign, and reporting gates.
---

# Meta Ads System Orchestrator

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first. Work in this order unless the user explicitly resumes at a later phase with its inputs present.

## Phase status check

Inspect which artifacts already exist before starting:

| Phase | Ready when |
|---|---|
| 1 Context | `context/identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md` exist and contain no unresolved required `UNKNOWN` fields |
| 2 Research | `research/competitors/<label>/<date>-<mode>/top-10-handoff.json` exists with sources and run manifest |
| 3 Funnel | `research/funnels/<slug>/teardown.md` has all seven sections, citations, and confidence tags |
| 4 Strategy | `marketing/strategies/<id>/strategy.md` passes `node scripts/validate-strategy.mjs <path>` (planned assets may warn; strict at preflight) |
| 5 Creative | `assets/creatives/<strategy-id>/manifest.json` exists; approved assets are marked approved by the user |
| 6 Tracking | `tracking/tracking-config.md` has verified pixel/event/conversion/UTM details and no secrets |
| 7 Campaign | `node scripts/validate-campaign-preflight.mjs <preflight.json>` passes (ready tracking, approved manifest, matching values, valid plan digest, aggregate cap); user approved `create-paused` |
| 8 Report | Reports reconcile against source data with caveats |

## Execution rules

1. Announce the current phase and missing prerequisites.
2. Load the matching skill for the phase. Do not skip context or playbook gates.
3. Ask only for what is needed; batch questions where sensible.
4. Before any paid, provider, or Meta write call, state exactly what will happen, which account/resources are affected, and request explicit approval.
5. After each phase, show output paths and verification results. Update a short status in `logs/workflow-status.md` (non-secret).
6. Stop and report blockers instead of inventing inputs or claiming live verification.

## Delegation

Use `meta-researcher` for public evidence gathering, `meta-evidence-reviewer` after a funnel teardown, `meta-strategy-reviewer` after drafting a strategy, and `meta-reviewer` before campaign preflight. Give each subagent exact file paths; subagents start with fresh context.

## Gated write commands

After preflight passes and the user explicitly approves a `scope: "create-paused"` record with `plan_digest`, use `/meta-create-paused` (or the `meta-campaigns` skill) to create only paused objects and read them back. Activation requires a separate `/meta-activate` invocation with explicit `scope: "activate"` approval and exact object IDs. Never auto-activate from `/meta-system`.

## Next phase

After a validated strategy, continue with creative and tracking readiness. Do not proceed to campaign creation until assets are approved and tracking is verified. Never activate without separate explicit confirmation of object IDs and spend.
