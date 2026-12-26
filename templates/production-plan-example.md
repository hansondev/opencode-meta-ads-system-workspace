---
plan_id: "2026-12-24-example-video"
title: "Example invoice-follow-up video (fixture)"
strategy_id: "none"
creative_name: "none"
format_target: "9:16 vertical Reels, 30s"
runtime_target_seconds: 30
spoken_word_count: 56
wpm_assumption: 140
pause_allowance_seconds: 4
estimated_runtime_seconds: 24.0
total_estimated_runtime_seconds: 28.0
---

# Production Plan: Example invoice-follow-up video (fixture)

> Fixture plan for validator and reviewer tests only. Replace with real strategy, copy, and context
> facts before any live use. Standalone planning mode (`strategy_id: none`).

## Spine (S)

- **One job:** show solo bookkeepers and small studio owners why choosing a shorter payment term fixes late invoices.
- **Audience:** solo bookkeepers and small studio owners who invoice clients manually (fixture persona).
- **Format target:** 9:16 vertical Reels, 30 seconds, talking-head plus tabletop B-roll.
- **Beat outline:** hook (0-4s) -> claim (4-12s) -> fix (12-16s) -> action (16-20s) -> CTA/loop (20-24s) -> pause allowance (24-28s); 6 shots of 4s each (24s) plus 4s pause allowance inside the 28s total, within the 30s target.

## Two-Column AV Script (C)

| # | AUDIO (heard) | VISUAL (seen) |
|---|---|---|
| 1 | [VO] "Most invoices get paid late for one reason: the due date you chose." | Punch-in on face; text pop: "one reason" |
| 2 | [VO] "It is not the client." | B-roll: calendar close-up |
| 3 | [VO] "It is the day you put on the invoice." | Punch-in on calendar; [SFX] tick; text pop: "day one" |
| 4 | [Dialogue] "Here is the fix: net-7, not net-30." | Back to face, medium; prop: printed invoice |
| 5 | [VO] "Send it the day the work ships and watch the calendar." | Hands slide invoice across desk; [Action] marker circles day one |
| 6 | [VO] "Full breakdown in the caption. Save this for your next invoice." | End card, brand template; loop frame matches open |

Tags: `[VO]`, `[Dialogue]`, `[SFX]`, `[Action]`. Visual changes every 2-4 seconds; no "me talking"
visual repeats twice in a row. No music bed is planned (`[Music]` unused).

## Storyboard (E)

- **Fidelity:** shot table

| Panel | Beat | On screen | Camera | Setup |
|---|---|---|---|---|
| 1 | Hook | Face, punch-in | MCU, eye-level | A (desk, key light) |
| 2 | Claim | Calendar B-roll | CU, top-down | B (tabletop) |
| 3 | Claim detail | Calendar punch-in + text pop | CU, top-down | B (tabletop) |
| 4 | Fix | Face + printed invoice | MS, eye-level | A (desk, key light) |
| 5 | Action | Hands sliding invoice | CU, top-down | B (tabletop) |
| 6 | CTA/loop | End card | Static | C (post / end card) |

## Shot List & Batch Plan (N)

| Shot # | Beat | On screen | Camera | Setup | Audio pairing | Props | Est. duration (s) |
|---|---|---|---|---|---|---|---|
| 1 | Hook | Face, punch-in | MCU, eye-level | A (desk, key light) | [VO] hook line | Desk, key light | 4 |
| 2 | Claim | Calendar B-roll | CU, top-down | B (tabletop) | [VO] claim line part 1 | Calendar | 4 |
| 3 | Claim detail | Calendar punch-in + text pop | CU, top-down | B (tabletop) | [VO] claim line part 2 + [SFX] tick | Calendar | 4 |
| 4 | Fix | Face + printed invoice | MS, eye-level | A (desk, key light) | [Dialogue] fix line | Printed invoice | 4 |
| 5 | Action | Hands sliding invoice | CU, top-down | B (tabletop) | [VO] action line | Printed invoice, marker | 4 |
| 6 | CTA/loop | End card | Static | C (post / end card) | [VO] CTA line | Brand template | 4 |

### Batch-shoot regroup (by setup)

| Shoot order | Setup | Shot #s | Notes |
|---|---|---|---|
| 1 | A (desk, key light) | 1, 4 | Shoot all talking segments; buffer 2 extra takes on hook shot 1 |
| 2 | B (tabletop) | 2, 3, 5 | Calendar and invoice inserts; keep props in frame order |
| 3 | C (post / end card) | 6 | Built in the edit from the brand template, not on the shoot day |

Footage labeling: label every clip `vid<#>-shot<#>` (video number + shot number, for example
`vid1-shot1`, `vid1-shot3`, `vid1-shot6`) for the edit map.

## Edit on Paper (E)

- [x] Table read / stopwatch pass: 56 spoken words / 140 wpm = 24.0s of shot content (shot durations sum to 24s) + 4s pause allowance = 28.0s, inside the 30s target.
- [x] Logic pass: every visual earns its beat; no two consecutive visuals are a talking face.
- [x] Feasibility pass: one person, two setups (desk A, tabletop B) in one location, props on hand (calendar, printed invoice, marker), end card built in post; shoot-day estimate ~1.5h including setups A -> B -> C and hook buffer takes.
- [x] Honesty pass: no staged-as-candid content; no lifted scripts (structure study only); feasibility stated honestly.
- [x] Cut on paper: the 56-word script is already the post-cut version (one redundant claim sentence removed before shooting); 24.0s + 4s pause = 28.0s.

## Handoff & Scope

- **Agent writes:** planning artifacts only (spine, AV script, shot table, shot list, batch plan, timing pass, footage map).
- **Human owns:** shooting or generating every clip, judging every take, and approving the plan and final video.
- **Publishes via:** final video -> /meta-creative manifest with human approval -> /meta-tracking -> /meta-preflight -> /meta-create-paused -> separate /meta-activate. No auto-publish; this plan is not campaign approval.
- **Next handoff:** human shoot day, edit with the AV script and `vid#-shot#` footage map, then /meta-creative manifest once the final video exists.

Scope notes: fixture plan only; not an approved ad asset, not campaign preflight, and not activation approval.
