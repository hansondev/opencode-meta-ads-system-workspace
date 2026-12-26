---
plan_id: "[YYYY-MM-DD]-[video-slug]"
title: "[short video title]"
strategy_id: "[strategy-id or none]"
creative_name: "[strategy video creative name or none]"
format_target: "[for example: 9:16 vertical Reels, 30s]"
runtime_target_seconds: 0
spoken_word_count: 0
wpm_assumption: 140
pause_allowance_seconds: 0
estimated_runtime_seconds: 0
total_estimated_runtime_seconds: 0
---

# Production Plan: [short video title]

> Template for `/meta-script` (`scripting-and-storyboarding`). Replace every bracket and `0` with
> real values from the strategy, approved copy, `context/`, or the user's answers. Do not leave
> placeholder tokens. Delete these instructions before validating.

## Spine (S)

- **One job:** [the single job this video does]
- **Audience:** [who it is for, from context/audience.md]
- **Format target:** [aspect ratio, placement, runtime target]
- **Beat outline:** [hook -> turn -> payoff -> loop, with timing]

## Two-Column AV Script (C)

| # | AUDIO (heard) | VISUAL (seen) |
|---|---|---|
| 1 | [VO] "[spoken line 1]" | [written visual: B-roll, punch-in, text pop, prop, angle] |
| 2 | [VO] "[spoken line 2]" | [written visual; no "me talking" twice in a row] |

Tags: `[VO]`, `[Dialogue]`, `[SFX]`, `[Action]`, `[Music]`. Plan a visual change every ~2-4 seconds.
Escape literal pipes inside table cells as `\|`.

## Storyboard (E)

- **Fidelity:** [shot table | stick figures | rough boxes | AI previz briefs | skipped]
- **Why skipped:** [only when Fidelity is skipped; otherwise remove this line]

| Panel | Beat | On screen | Camera | Setup |
|---|---|---|---|---|
| 1 | [beat] | [what is on screen] | [explicit camera intent] | [setup code and location] |
| 2 | [beat] | [what is on screen] | [explicit camera intent] | [setup code and location] |

For AI-previz panels, include per panel: character bible (3-5 lines + one reference image), action,
setting, light, explicit camera, palette, and no-gos. Boards are directional, never final art.

## Shot List & Batch Plan (N)

| Shot # | Beat | On screen | Camera | Setup | Audio pairing | Props | Est. duration (s) |
|---|---|---|---|---|---|---|---|
| 1 | [beat] | [on screen] | [camera] | [setup code and location] | [VO/SFX pairing] | [props] | [seconds] |
| 2 | [beat] | [on screen] | [camera] | [setup code and location] | [VO/SFX pairing] | [props] | [seconds] |

### Batch-shoot regroup (by setup)

| Shoot order | Setup | Shot #s | Notes |
|---|---|---|---|
| 1 | [setup code and location] | 1, 2 | [sequence notes, outfit swaps, buffer takes on hooks] |

Footage labeling: label every clip `vid<#>-shot<#>` (video number + shot number, for example `vid1-shot1`, `vid1-shot3`) for the edit map.

## Edit on Paper (E)

- [ ] Table read / stopwatch pass: [words / wpm -> estimated seconds + pause allowance vs target]
- [ ] Logic pass: [does every visual earn its beat]
- [ ] Feasibility pass: [people/resources, locations, props, shoot-day time estimate including buffer takes]
- [ ] Honesty pass: no staged-as-candid content; no lifted scripts (structure study only); feasibility stated honestly
- [ ] Cut on paper: [cuts made before shooting, middle not spine]

## Handoff & Scope

- **Agent writes:** [planning artifacts only: spine, AV script, board/briefs, shot list, batch plan, timing pass, footage map]
- **Human owns:** [shooting or generating every clip, judging every take, and approving the plan and final video]
- **Publishes via:** [final video -> /meta-creative manifest with human approval -> /meta-tracking -> /meta-preflight -> /meta-create-paused -> separate /meta-activate; never auto-publish]
- **Next handoff:** [shoot day, edit, and /meta-creative manifest once the final video exists]

Scope notes: this plan is not an approved ad asset, not campaign preflight, and not activation approval.
