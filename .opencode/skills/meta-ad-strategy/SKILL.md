---
name: meta-ad-strategy
description: Build a grounded Meta ad campaign strategy and YAML handoff for this workspace. Use when the user asks to create a campaign brief, plan the next campaign, or run /meta-strategy after business context, competitor research, funnel teardown, and a practitioner playbook are available. Produces strategies/<strategy-id>/strategy.md; does not launch or generate assets.
---

# Meta Ad Strategy

Build a complete Meta ad campaign strategy from four inputs and write a reviewable brief with a machine-readable YAML handoff. Downstream phases consume the brief: `/meta-creative` for static assets, `/meta-tracking` for readiness, and `/meta-preflight` (skill `meta-campaigns`) before any paused campaign creation.

**This skill writes a strategy document. It does not launch campaigns, call Meta, or generate creative assets.**

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first. Resolve the workspace's single Meta account with `node scripts/workspace-account.mjs read` and use it as the strategy's account scope. If missing, stop and point to `templates/pre-setup-prompt.md`; if the request, tracking config, or existing strategy/preflight records another account, stop and require a fresh clone. Never read `.env` directly; only the helper may resolve the non-secret ID from `.env`.

## The four required inputs

1. **Business context** — all files in `context/`: `identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md`. These carry the offer, ICP, pricing, voice, proof, and unit economics.
2. **Competitor research** — output from `/meta-research`, under `research/competitors/<label>/<date>-<mode>/` (`report.md`, `top-10-handoff.json`, `run-manifest.json`, `raw-ads.json`).
3. **Funnel teardown** — output from `/meta-funnel`, under `research/funnels/<brand-slug>/teardown.md` (seven sections with citations and confidence tags). If no teardown exists, the strategy may proceed only with an **explicit documented skip** (see below).
4. **Practitioner playbook** — at `context/media-buying-playbook.md`, or an explicit workspace-relative override path confirmed by the user. Without it, this skill refuses to run.

**If any required input is missing, ask the user where it is OR explain how to produce it. Do not invent inputs, facts, IDs, or data.**

### Input gate rules

- **Business context:** read every file in `context/`. If a required fact (price, margin, target CAC, ICP, offer) is `UNKNOWN`, ask the user. Do not fill gaps with assumptions. If there are no filled context files, stop and point to `/meta-context`.
- **Competitor research:** required. If no run exists under `research/competitors/`, stop and point to `/meta-research`. Never invent competitors, hooks, or performance signals.
- **Funnel teardown:** required unless skipped explicitly. A valid skip must:
  1. be confirmed by the user,
  2. be recorded in the strategy under `Inputs used` as `Funnel teardown: SKIPPED — <reason> (user-confirmed <YYYY-MM-DD>)`,
  3. be listed in `Risks and Assumptions` as a limitation, and
  4. tag funnel-dependent recommendations `(low confidence - test small)`.
  Do not skip silently.
- **Practitioner playbook:** required. Canonical path is `context/media-buying-playbook.md`. If absent, empty, or still only template placeholders, **STOP** and tell the user to create it from `.opencode/skills/meta-ad-strategy/templates/practitioner-playbook-template.md` (or copy the generic baseline from `.opencode/skills/meta-ad-strategy/templates/starter-playbook.md` into `context/media-buying-playbook.md` and refine it). Do not generate a strategy without it. Do not auto-fall-back to the starter playbook.
- **Playbook override:** if the user points to a different playbook inside this workspace, use it and record its path in `Inputs used`.

## Iron rules

- **No playbook, no strategy.** Generic LLM strategy without practitioner grounding is what this skill exists to prevent.
- **No invented facts, IDs, or citations.** Never fabricate Meta interest IDs, pixel IDs, custom conversion IDs, ad account IDs, Page IDs, landing URLs, competitor metrics, or unit economics. Use the workspace's configured `META_ADS_ACCOUNT_ID` as the account ID; never substitute another account. If a required ID is not available from the user, the workspace config, or account data, stop before writing the final YAML handoff: keep the strategy as a DRAFT, list missing values under `Open Questions for the User`, and obtain the real values. Never put placeholder markers (brackets, `UNKNOWN`, `TO_RESOLVE_AT_LAUNCH`, `YOUR_*`) in the YAML handoff; the validator rejects them until real values are supplied.
- **Longevity is not proof.** Competitor ads that ran a long time are a research signal, not evidence of profitability or conversions. Do not present them as proven performance.
- **Budgets in BOTH major and minor units, with currency.** Show major units (e.g. `$50`) for human review and integer minor units in the YAML handoff (`daily_budget_minor: 5000`). Minor units are integer subunits of the declared `currency` (USD: cents = major × 100). Do not assume a 100:1 ratio for every currency — confirm the currency's minor-unit exponent before converting. Every amount must be positive and checked against the approved total budget cap.
- **Targets BEFORE launch.** Global `kill_thresholds` and `scale_thresholds` in the handoff apply explicitly to every campaign and ad set and must contain a metric, numeric threshold, minimum spend before evaluating, and action (scale requires an action). "Use judgment", "good performance", or "monitor" is not a threshold. The validator and preflight copy these thresholds into every normalized campaign plan; never invent or omit them.
- **Recommendations must be grounded.** Every recommendation cites its source: a `context/*.md` file, a `research/...` file, or a named section of the playbook. If a recommendation cannot be grounded, omit it — or include it explicitly tagged `(low confidence - test small)` and add it to `Risks and Assumptions`.
- **Naming convention is mandatory.** Every campaign, ad set, and creative gets a structured, unique name (see Naming convention below).
- **Honest about confidence.** Tag any angle, audience, or claim inferred rather than evidenced as `(low confidence - test small)`.
- **Output is a strategy document, not a campaign.** Save the file, run the validator, summarize decisions, and point to the next phase.

## Workspace paths

| Artifact | Workspace-relative path |
|---|---|
| Business context | `context/*.md` |
| Competitor research | `research/competitors/<label>/<date>-<mode>/` |
| Funnel teardowns | `research/funnels/<brand-slug>/teardown.md` |
| Practitioner playbook | `context/media-buying-playbook.md` (or user-confirmed override) |
| Playbook template | `.opencode/skills/meta-ad-strategy/templates/practitioner-playbook-template.md` |
| Starter playbook | `.opencode/skills/meta-ad-strategy/templates/starter-playbook.md` |
| Strategy output template | `.opencode/skills/meta-ad-strategy/templates/strategy-output-template.md` |
| Strategy output | `strategies/<strategy-id>/strategy.md` |
| Copy handoff artifact (after `/meta-copy`) | `strategies/<strategy-id>/copy-handoff.md` |
| Video production plan (optional, after strategy) | `marketing/scripts/<plan-slug>/production-plan.md` |
| Video pre-production skill | `.opencode/skills/scripting-and-storyboarding/SKILL.md` |
| Copy skill | `.opencode/skills/human-ad-copy/SKILL.md` |
| Copy validator | `node scripts/validate-copy.mjs <copy.json\|draft.txt>` |
| Creative manifest | `assets/creatives/<strategy-id>/manifest.json` |
| Strategy validator | `node scripts/validate-strategy.mjs <strategy-path>` |

## Step-by-step workflow

### Step 1 — Gather and verify inputs

Check each of the four inputs against the workspace paths above. Read the actual files. For each input, record the exact path (and selected research run / funnel slug) to cite in `Inputs used`. If missing or placeholder-only, apply the input gate rules and stop or ask. Also resolve `META_ADS_ACCOUNT_ID` with the workspace helper and compare it with `tracking/tracking-config.md` when present; stop on a mismatch rather than drafting for another account.

### Step 2 — Confirm the campaign goal

Ask the user (if not already supplied in `$ARGUMENTS`) and do not proceed until answered:

- Primary objective (leads, sales, traffic, awareness/retention)?
- Total budget cap, daily cap, campaign window, and account currency?
- Which offer/promotion this drives toward?
- Audiences or geographies that must be included or excluded?
- Any known constraints (sales cycle, close rate, compliance claims)?

### Step 3 — Synthesize using the output template

Use `.opencode/skills/meta-ad-strategy/templates/strategy-output-template.md` as the skeleton. Fill every section for the actual campaign; the template brackets are placeholders, not final content.

For each recommendation, ground it in one of the four inputs and name the source, for example:

- "Interest stack of X, Y, Z" → cite `research/competitors/.../top-10-handoff.json` and playbook §2.
- "Hook angle: pain agitation around X" → cite `research/funnels/<slug>/teardown.md` finding and playbook §3.
- "Daily budget of 50 [CURRENCY] to start" → cite playbook §4 test-budget rule and the user's approved total cap.
- "Kill if CPL > 25 [CURRENCY] after 200 [CURRENCY] spend" → cite unit economics in `context/results.md`/`context/offers.md` and playbook §4–§5.

### Step 4 — Grounding and arithmetic check (mandatory before writing the file)

Produce a short internal check (you may include it in the strategy as a table):

1. **Recommendation ledger:** list each major recommendation (objective, audience, budget, creative angle, threshold) with its exact source. Re-read the cited source and verify it actually supports the claim. Delete unsupported recommendations or tag them `(low confidence - test small)`.
2. **ID check:** list every ID used in the document (pixel ID, custom conversion ID, ad account, Page, interest IDs). Each must come from the user, the workspace's configured `META_ADS_ACCOUNT_ID`, `context/`, or actual account data. Interest targeting in the handoff uses names only; interest IDs are resolved at launch by the campaign phase. If a required ID is unknown, do not finalize the handoff: leave the strategy as DRAFT, list the missing value in `Open Questions for the User`, and ask for the real account value before validation. Never guess or leave placeholder tokens in the YAML.
3. **Budget check:** for every campaign, verify `daily_budget_minor` is a positive integer, equals the major amount × the currency's minor-unit factor, currency matches, and campaign days × daily budget stays within the approved cap. Show both major and minor in the prose.
4. **Threshold check:** global `kill_thresholds` and `scale_thresholds` are complete (metric, numeric threshold, after-spend condition, and action for scale) and apply to every campaign and ad set. No vague language.
5. **Name check:** campaign, ad set, and creative names follow the convention and are unique across the strategy.
6. **Claim check:** no invented proof, numbers, or competitor performance claims; competitor longevity is described as a signal only.

### Step 5 — Write the strategy doc

Default output path:

```text
strategies/<strategy-id>/strategy.md
```

where `<strategy-id>` is `[YYYY-MM-DD]-[campaign-theme-slug]` (e.g. `2026-12-24-example`). Create the directory if it does not exist. Set `strategy_id` in the front matter/header and in the handoff YAML to the same value.

The document structure (see template for full detail):

1. Header + `Inputs used`
2. Executive summary (3 sentences)
3. Unit economics (currency-aware)
4. North Star KPIs (3–5 metrics with numeric target and minimum acceptable)
5. Campaign plan (one block per campaign, ad set, and creative)
6. Creative production plan (exact list of statics/video scripts needed, dimensions, names, sources)
7. Tracking requirements (pixel, standard event, custom conversion, UTMs)
8. Success criteria (kill + scale thresholds, refresh triggers)
9. Risks and assumptions
10. Open questions for the user
11. `# READY FOR /meta-ads HANDOFF` followed by the fenced YAML handoff block

### Step 6 — Validate

Run the local validator from the workspace root while the strategy is being accepted (assets are still planned at this point, so missing assets warn):

```bash
node scripts/validate-strategy.mjs strategies/<strategy-id>/strategy.md
```

Fix every reported error and re-run until it passes. If the script is unavailable, state that in the summary rather than claiming validation passed. The handoff is not ready while the validator fails. After `/meta-creative` has produced assets and the human has approved the manifest, `/meta-preflight` and `/meta-create-paused` must run the validator with `--strict-assets`.

For an independent check, delegate to the `meta-strategy-reviewer` subagent with the strategy path and input paths; address blockers before presenting the strategy as ready.

### Step 7 — Summarize to the user

Chat output should be under 400 words. Cover:

- One-line summary of the strategy
- Number of campaigns/ad sets and total budget (major + currency), plus total minor units
- Top 3 creative angles selected and the source for each
- Top 3 risks/assumptions to validate
- The file path and validator result
- Open questions requiring a decision
- Next step: "When ready, run `/meta-copy --strategy <path>` if the ad copy needs writing, revision, or validation, then `/meta-creative --strategy <path>` to plan/produce assets, then `/meta-tracking` and `/meta-preflight`. Nothing has been launched."

## Naming convention

Campaign, ad-set, and creative names must be unique and parseable downstream.

**Campaign:** `[OBJECTIVE]_[PRIMARY-AUDIENCE]_[YYYY-MM-DD]`
Examples:
- `LEADS_BIZ-OWNERS-US_2026-12-24`
- `TRAFFIC_LOOKALIKE-1PCT_2026-12-24`
- `SALES_RETARGETING-30D_2026-12-24`

**Ad set:** `[CAMPAIGN-SHORT]_[AUDIENCE-SLICE]_[ANGLE-SLUG]`
Examples:
- `LEADS-BIZOWN-1224_INT-STACK-A_PAIN-AGITATION`
- `LEADS-BIZOWN-1224_LOOKALIKE-1PCT_BENEFIT-LED`

**Creative:** `[CAMPAIGN-SHORT]_[FORMAT]_[ANGLE]_[VARIANT]`
Format codes: `STAT` (static), `VID-UGC` (talking head), `VID-AI` (AI video, only with an approved adapter), `CAR` (carousel).
Examples:
- `LEADS-BIZOWN-1224_STAT_PAIN-AGI_V01`
- `LEADS-BIZOWN-1224_VID-UGC_PROOF_V02`

Keep slugs short but readable; avoid abbreviations that need a decoder. A campaign/ad-set/creative name may not be reused elsewhere in the same strategy.

## Practitioner playbook

This is the most important input; it separates grounded media-buying strategy from generic AI advice.

- Canonical location: `context/media-buying-playbook.md`.
- A project-level override path inside this workspace is allowed only when the user explicitly identifies it; record it in `Inputs used`.
- If absent or template-only, stop and direct the user to `.opencode/skills/meta-ad-strategy/templates/practitioner-playbook-template.md`. A generic starter baseline is available at `.opencode/skills/meta-ad-strategy/templates/starter-playbook.md`; if the user copies that into `context/media-buying-playbook.md`, label it as a generic baseline in `Inputs used` and flag thin areas in `Risks and Assumptions`.

The playbook should cover: account structure principles, targeting principles, creative principles, budget principles, metric thresholds by objective/industry, common mistakes, naming conventions, reporting cadence, and source notes. When citing a rule, name the playbook section (e.g. `playbook §4 Budget Principles`).

## Output handoff block (YAML)

The strategy doc ends with the marker `# READY FOR /meta-ads HANDOFF` followed by a fenced YAML block matching `docs/IMPLEMENTATION_SPEC.md` §6.2:

```yaml
strategy_id: 2026-12-24-example
currency: USD
campaigns:
  - name: LEADS_EXAMPLE-US_2026-12-24
    objective: OUTCOME_LEADS
    daily_budget_minor: 5000  # integer minor units; for USD 5000 = $50.00
    duration_days: 14
    optimization_goal: OFFSITE_CONVERSIONS
    promoted_object:
      custom_conversion_id: "123456789"
    ad_sets:
      - name: LEADS-EXAMPLE-1224_INT-STACK-A_PAIN-AGITATION
        targeting:
          geo_locations: {countries: [US]}
          age_min: 25
          age_max: 55
          # interest names only; the campaign phase resolves IDs at launch
          interests:
            - {name: "Entrepreneurship"}
          publisher_platforms: [facebook, instagram]
        creatives:
          - name: LEADS-EXAMPLE-1224_STAT_PAIN-AGI_V01
            format: static
            asset_path: ./assets/creatives/2026-12-24-example/leads-example-1224_stat_pain-agi_v01.png
            primary_text: "Example primary copy approved for this account."
            headline: "Example headline"
            cta: LEARN_MORE
            link_url: "https://example.com/?utm_source=meta&utm_campaign=LEADS_EXAMPLE-US_2026-12-24&utm_content=LEADS-EXAMPLE-1224_STAT_PAIN-AGI_V01"
kill_thresholds:
  - metric: CPL
    ceiling_major: 25
    after_spend_major: 200
scale_thresholds:
  - metric: ROAS
    floor: 2.5
    after_spend_major: 500
    action: review_and_scale
tracking:
  pixel_id: "1234567890"
  custom_conversion_id: "123456789"
  attribution_window: "7d_click"
  required_utms: [source, campaign, content]
```

Handoff rules:
- `daily_budget_minor` is an integer in minor units of `currency`; `*_major` fields are in major units of `currency`. `currency` must match the ad account currency.
- Campaign/ad-set names must be unique. `strategy_id` must match the directory/file name and the creative manifest's `strategy_id`.
- If interest IDs are needed, the strategy lists interest names and notes that IDs are resolved at launch; never invent interest IDs.
- Every required account value (pixel, custom conversion, attribution window) must be known and consistent. If any value is missing, keep the strategy as DRAFT with no validated handoff and ask the user; the validator rejects placeholders and UNKNOWN tokens.
- `asset_path` must stay inside `assets/creatives/<strategy_id>/`. A new strategy may be validated without `--strict-assets` while assets are still only planned; `/meta-preflight` later requires approved manifest assets and strict validation.
- Optional `copy_pool`: after `/meta-copy` obtains explicit copy approval, each paired creative may carry `copy_pool` with exactly 5 `bodies`, 5 `titles`, and 3 `descriptions`. The scalar `primary_text`, `headline`, and `description` must equal the first item of the matching array so single-variant fallbacks stay consistent. Creative copy and `copy_pool` items must not contain em dashes (U+2014). Downstream, `meta-campaigns` builds one flexible ad unit per media asset with the full pool rather than five separate ads.
- Copy edits after strategy approval: re-run `node scripts/validate-strategy.mjs <strategy.md>`. If a preflight approval already exists, its `plan_digest` no longer matches and `/meta-preflight` must be re-run and re-approved.

## When to use vs not use this skill

**Use it for:**
- Building a new campaign brief from scratch
- After `/meta-research` and `/meta-funnel` have produced fresh research
- When the user wants a structured plan before any assets or campaign creation
- Iterating on a previous strategy (read old strategy, build a v2, note what changed and why)

**Do not use it for:**
- Launching campaigns — that is `/meta-preflight` / the `meta-campaigns` skill
- Quick tests without a documented strategy — the system still requires an approved strategy handoff before spends
- Generating images/videos — that is `/meta-creative`; scripting/storyboarding a strategy video creative or video idea is `/meta-script` (`scripting-and-storyboarding`)
- Tracking setup — that is `/meta-tracking`

## Quick reference

| Operation | What to do |
|---|---|
| Run with theme | Ask for objective, budget cap, window, currency. Verify 4 inputs. Synthesize. Validate. Write. |
| Missing playbook | Stop. Point to `.opencode/skills/meta-ad-strategy/templates/practitioner-playbook-template.md`. Do not proceed. |
| Missing business context | Stop. Point to `/meta-context`. Ask for `UNKNOWN` facts. |
| Missing competitor research | Stop. Point to `/meta-research`, or ask for an existing research path. |
| Missing funnel teardown | Point to `/meta-funnel`, or record an explicit user-confirmed skip and tag dependent recommendations low confidence. |
| Updating an old strategy | Read previous `strategy.md`. Build v2. Note what changed and why. |
| Copy not final | Run `/meta-copy --strategy <path>` (human-ad-copy); sync approved 5/5/3 pool into strategy creative fields and optional `copy_pool`; re-run strategy validator. |
| Video creative needs a script/storyboard | Run `/meta-script` (`scripting-and-storyboarding`); it writes a validated SCENE plan under `marketing/scripts/<plan-slug>/`, reviewed by `meta-script-reviewer`. The final video still goes through `/meta-creative` manifest + human approval. |
| Handoff | Run validator, then `/meta-copy` if copy is not final, then `/meta-creative --strategy <path>` (and `/meta-script` for video pre-production), `/meta-tracking`, `/meta-preflight`. |

## Common gotchas

- **Generic strategy output.** If the output reads like a marketing textbook, the playbook was thin or ignored. Flag it and ask for deeper playbook input.
- **Invented IDs.** Never invent Meta interest, pixel, custom conversion, account, or Page IDs. Resolve them from the account or mark unresolved.
- **Budget minor-unit mismatch.** Double-check every `daily_budget_minor` against the major amount and currency, and check totals against the approved cap.
- **Missing kill or scale threshold.** Every campaign and ad set must have explicit numeric thresholds with an after-spend condition.
- **Missing citation.** When grounding a recommendation, name the source file or playbook section. This forces honesty.
- **Launch readiness is not implied.** A passing strategy is still not approval to create or activate campaigns; that is a separate human gate.
