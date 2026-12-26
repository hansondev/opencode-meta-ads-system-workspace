---
name: scripting-and-storyboarding
description: >-
  The pre-production system for video ads and social video: turn a video idea or a strategy's video
  creative into a shootable, editable plan using the SCENE framework - the two-column AV script, the
  storyboard as a decision document, the numbered shot list, the batch-shoot plan, and the paper edit.
  Use when shoots are chaotic, edits drag, videos feel static ("just me talking"), someone wants to
  batch-film a week of content in one session, needs a storyboard but can't draw, is planning a
  multi-shot AI video sequence, or scripts keep running long. Use when the user runs /meta-script.
  Reads the target Meta Ads strategy, approved copy-handoff, and context/ brand facts first; writes
  marketing/scripts/<plan-slug>/production-plan.md, validated by scripts/validate-production-plan.mjs
  and reviewed by meta-script-reviewer. The agent writes the plan; the HUMAN shoots/generates and
  judges; publishing only happens through the gated Meta campaign commands. Never stages
  candid-as-real moments or lifts another creator's script. Distinct from meta-copy, meta-ad-creative,
  nano-banana-image-ad, meta-ad-strategy, meta-report, and meta-campaigns.
---

# scripting-and-storyboarding

The **pre-production system** for video in this OpenCode Meta Ads workspace. Start from the spine,
write both columns, envision every beat, number the shots, and edit on paper first. The agent writes
the plan; the **human shoots/generates and judges** every take; Meta publishing happens only through
the gated campaign commands, never automatically.

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first. This skill is adapted from
`skills/scripting-and-storyboarding` in `https://github.com/social-media-skills/skills` (MIT, see
`LICENSE.md`); the upstream organic-only publishing bridge is not used here.

## The POV: videos are won in pre-production — the cheapest edit is on paper

Chaotic shoots and endless edits are a pre-production deficit, not a talent deficit: the plan is
where problems get caught before they become expensive fixes on set or in post. Four truths carry
this skill.

1. **A words-only script plans half the video.** The visual half gets improvised, and improvisation
   defaults to a static talking face. The **two-column AV script** (audio | visual) writes what is
   *seen*, beat by beat, so the change-every-few-seconds rhythm is planned, not hoped for.
2. **The storyboard is a decision document, not art.** Its only question is "what is on screen at
   this beat?", answered by a shot table, stick figures, or AI previz briefs/frames. Keep camera
   intent explicit and a short character bible for consistency.
3. **The shot list regrouped BY SETUP is the batching trick.** Two weeks of content in one afternoon
   comes from sorting shots by location/framing/outfit, never by video.
4. **Runtime math doesn't negotiate.** ~130–150 wpm means a 300-word script is a 2-minute video; the
   stopwatch pass and the paper cut happen *before* the shoot. AI video sequences need **more**
   pre-production, not less: every panel becomes a generation's shot brief, and previz frames cost
   cents where video generations cost credits.

## Read these first (workspace inputs)

1. **Target strategy** (when tied to a campaign): `strategies/<strategy-id>/strategy.md`.
   Read the Creative Production Plan and `# READY FOR /meta-ads HANDOFF` YAML. If a strategy path is
   named, run `node scripts/validate-strategy.mjs <strategy.md>` and stop on errors. Use its
   `strategy_id`, creative `name` (`VID-UGC` / `VID-AI` format codes or another video creative),
   claims, offer, CTA, and landing URL. If the strategy has no video creative, stay in standalone
   planning mode and record `strategy_id: none` / `creative_name: none`.
2. **Approved copy handoff** (when present):
   `strategies/<strategy-id>/copy-handoff.md`. Approved wording is the source of truth for
   on-screen text, hooks, and claims. Do not invent claims, proof, numbers, guarantees, or urgency
   that are not in `context/`, the strategy, or the user's answers.
3. **Business context**: `context/identity.md`, `context/audience.md`, `context/voice.md`,
   `context/positioning.md`, `context/offers.md`, `context/results.md`, `context/frameworks.md`.
   Treat `UNKNOWN` as a gap: ask the user or omit; never invent facts. `context/media-buying-playbook.md`
   section 3 (Creative Principles) applies when present.
4. **Existing plan**: `marketing/scripts/<plan-slug>/production-plan.md` if it already exists. Ask
   before overwriting a plan the user approved.

## The framework: SCENE

Depth: `references/the-scene-framework.md`.

- **S — Start from the spine:** one job, audience, format target, runtime target, beat outline
  (hook -> turns -> payoff -> loop for short-form) before any words. The idea comes from the
  strategy creative, approved copy, or the user's brief (standalone mode); this skill turns it into
  production.
- **C — Columns: audio + visual:** the two-column AV script with `[VO]`, `[Dialogue]`, `[SFX]`,
  `[Action]`, `[Music]` tags. If the visual is not written, it will be improvised; no "me talking"
  twice in a row. Plan a visual change every ~2–4 seconds.
- **E — Envision every beat:** the cheapest board that answers "what's on screen" — shot table ->
  stick figures/rough boxes -> AI previz briefs or frames (explicit camera intent, character bible +
  reference image, micro-beats, directional not final). Skip boards honestly when a shot list
  suffices; for AI video, each panel is a generation shot brief.
- **N — Number the shots:** numbered shot list with setups -> **regroup by setup** for batching
  (sequence setups, buffer takes on hooks, label footage `vid<#>-shot<#>`); runtime math
  (~130–150 wpm) and a feasibility pass.
- **E — Edit on paper first:** table read / stopwatch pass, logic pass, honesty pass, cut the middle
  not the spine — then hand off to the human shoot, the edit, and the existing creative/manifest
  workflow.

## Output contract

Write the plan to:

```text
marketing/scripts/<plan-slug>/production-plan.md
```

Use `templates/production-plan.template.md` and follow its exact structure: YAML frontmatter
(`plan_id`, `title`, `strategy_id` or `none`, `creative_name` or `none`, `format_target`,
`runtime_target_seconds`, `spoken_word_count`, `wpm_assumption`, `pause_allowance_seconds`,
`estimated_runtime_seconds`, `total_estimated_runtime_seconds`) and the six required sections:
Spine (S), Two-Column AV Script (C), Storyboard (E), Shot List & Batch Plan (N), Edit on Paper (E),
Handoff & Scope.

Before reporting the plan as done:

1. Run the deterministic validator and fix every error:
   ```bash
   node scripts/validate-production-plan.mjs marketing/scripts/<plan-slug>/production-plan.md
   ```
   It checks required fields and section structure, runtime math (words ÷ 130–150 wpm + pause
   allowance within the target), two-column AV rows and tags, consecutive "me talking" visuals,
   numbered shot list, setup regroup coverage, footage labeling, the edit-on-paper checklist, and
   secret/placeholder tokens. It does not judge craft — the reviewer does.
2. Dispatch the read-only `meta-script-reviewer` subagent with the plan path, strategy path (or
   `none`), copy-handoff path (or `none`), context paths, and validator output. Fix every BLOCK
   finding before presenting the plan as ready.

## Workflow

### Step 1 — Load inputs and confirm the spine

Gather the workspace inputs above. Ask only for missing facts (one job, audience, format target,
runtime target, offers/claims); batch questions. Record the exact source paths. Do not write copy or
claims not grounded in the strategy, approved copy, `context/`, or the user's answers.

### Step 2 — Write the two-column AV script

Every audio beat (`[VO]`, `[Dialogue]`, `[SFX]`, `[Music]`) paired with a written visual (B-roll,
punch-in, text pop, prop, angle change, `[Action]`). No cell in the VISUAL column may read "me
talking" twice in a row. Keep the visual rhythm moving every ~2–4 seconds.

### Step 3 — Envision every beat

Pick the cheapest sufficient fidelity and record it in the `Fidelity` field: `shot table` (fastest),
`stick figures` / `rough boxes`, `AI previz briefs` (text panels), or `skipped` with a `Why skipped`
reason. AI previz panels follow the character bible + explicit camera intent + locked palette + no-gos
template in `references/templates-and-examples.md`. Boards stay directional, never final art.

### Step 4 — Number the shots and batch by setup

Convert the board into a numbered shot list: shot #, beat, on screen, camera, setup, audio pairing,
props, estimated duration. Then regroup every shot **by setup** in the batch table: sequence setups
to minimize changes, batch outfit swaps, add buffer takes on hooks, and keep each video's own hook
and CTA marked. Label footage `vid<#>-shot<#>` (for example `vid1-shot1`). Run runtime math
(~130–150 wpm; ~75 words ≈ 30 seconds) and a feasibility pass.

### Step 5 — Edit on paper first

Complete every checklist item: table read with stopwatch, logic pass (every visual earns its beat),
feasibility pass (people/resources, locations, props, shoot-day time including buffer takes),
honesty pass (no staged-as-candid moments, no lifted scripts, feasibility stated honestly), and the
on-paper cut (collapse the middle, never the spine). State the cuts made before shooting.

### Step 6 — Handoff and scope

Record who does what in `Handoff & Scope`: the **agent** wrote planning artifacts only; the **human**
shoots/generates and judges every take and approves; the final video is handed to `/meta-creative`
(manifest + human approval) -> `/meta-tracking` -> `/meta-preflight` -> `/meta-create-paused` ->
separate `/meta-activate`. No auto-publish, no claimed take quality, no campaign approval from this
plan.

### Step 7 — Validate, review, summarize

Run `node scripts/validate-production-plan.mjs <plan>` and dispatch `meta-script-reviewer`. Report
the plan path, validator result, runtime math, shot/setup counts, reviewer verdict, and human next
steps. Do not proceed to campaign creation or asset approval from this skill.

## Honest scope (never violate)

- **The agent** writes every planning artifact (spine, AV script, board/briefs, shot list, batch
  plan, timing pass, footage map). The **human** shoots or generates, judges every take/clip, and
  approves. The agent cannot see footage, judge a performance, or operate a camera and never
  fabricates "that take works."
- **AI previz frames** follow the image rules: no real-person likeness without consent, original or
  consented characters, disclosure where frames are published. Actual frame generation is optional
  and requires an approved adapter plus explicit approval of the exact prompts/cost; follow the
  existing `nano-banana-image-ad` credit, reference, QA, retry, and secret rules. Previz frames live
  under `marketing/scripts/<plan-slug>/previz/` and are never added to the creative manifest as ad
  assets. Without an approved adapter, write the AI-previz panel briefs as text only.
- **Production integrity:** no staged-as-candid content (scripted actors posing as unaffiliated
  strangers is deceptive endorsement; disclosed skits/dramatizations are fine); no lifted scripts
  (structure study yes, verbatim no); runtime and feasibility stated honestly.
- **Publishing:** this workspace has no WoopSocial or scheduling bridge. A finished video enters the
  Meta workflow only through `/meta-creative`'s manifest with human approval, then `/meta-tracking`
  and `/meta-preflight`; campaign creation is `PAUSED` only and activation needs a separate explicit
  approval. This skill never publishes, uploads to Meta, approves assets, or spends money.
- **Write scope:** write only under `marketing/scripts/<plan-slug>/`. Do not modify the strategy,
  context, approved copy-handoff, tracking config, creative manifest, `AGENTS.md`, `opencode.json`,
  or scripts. No secrets, credentials, customer personal data, or signed URLs in plans or previz.

## Distinct from its workspace siblings (route correctly)

- **scripting-and-storyboarding (this)** = video pre-production plan (AV script, board, shot list,
  batch plan, paper edit).
- **meta-copy / human-ad-copy** = ad copy pool and claim ledger (5/5/3) for Meta; run `/meta-copy`
  first when copy is not approved.
- **meta-ad-strategy** = campaign brief, budgets, targets, YAML handoff.
- **meta-ad-creative** = static creative manifest and asset approval; the owner of
  `assets/creatives/<strategy-id>/manifest.json`.
- **nano-banana-image-ad** = Nano Banana image-ad generation rules (and the provider-gate reference
  for optional previz frames).
- **meta-campaigns / `/meta-create-paused` / `/meta-activate`** = paused campaign creation and
  separately approved activation.
- **meta-tracking-setup** = pixel, events, conversions, UTM readiness.
- **meta-report / meta-account-audit** = read-only measurement and audit; production metrics are
  reported from observed data only, never fabricated.

## Definition of done

A shootable, editable plan that passes `scripts/validate-production-plan.mjs`: the spine is
confirmed (one job, audience, format target, beat outline), the two-column AV script is written with
every visual beat specified and production tags, the storyboard is produced at the cheapest
sufficient fidelity (or skipped with a reason; AI-previz panels carry explicit camera intent and a
character bible and stay directional), a numbered shot list is regrouped by setup with a batch plan,
buffer takes, and a `vid#-shot#` footage map, runtime is verified by stopwatch math (~130–150 wpm)
and cut on paper before the shoot, the honesty pass holds (no staged-as-candid, no lifted scripts,
feasibility stated straight), `meta-script-reviewer` has no BLOCK findings, the human shoots and
judges, and the path to publishing only goes through the gated Meta workflow. Nothing is staged as
real, nothing is plagiarized, and no production claim is fabricated.

## References

- `references/the-scene-framework.md` — SCENE gates in depth
- `references/scope-and-connections.md` — scope, sibling routing, and workspace handoffs
- `references/scripting-and-storyboarding-2026-reality.md` — stable craft vs 2026 AI layer
- `references/templates-and-examples.md` — AV script, shot table, batch regroup, previz brief, timing
  pass, worked examples
- `evals/evals.json` — adapted skill evaluation cases
