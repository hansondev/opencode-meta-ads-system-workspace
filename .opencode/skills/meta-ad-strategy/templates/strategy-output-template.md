# Ad Strategy: [CAMPAIGN THEME]

**Date:** [YYYY-MM-DD]
**Strategy ID:** [YYYY-MM-DD-slug]
**Author:** OpenCode via /meta-strategy
**Status:** Draft for review → ready for /meta-ads handoff (only after `node scripts/validate-strategy.mjs <path>` passes)
**Currency:** [ISO 4217, e.g. USD]
**Inputs used:**
- Business context: [workspace-relative paths read from `context/`, e.g. `context/identity.md`, `context/audience.md`, `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/results.md`, `context/funnel.md`, `context/frameworks.md`]
- Competitor research: [`research/competitors/<label>/<date>-<mode>/report.md` and `top-10-handoff.json`]
- Funnel teardowns: [`research/funnels/<brand-slug>/teardown.md` — or: `SKIPPED — <reason> (user-confirmed <YYYY-MM-DD>)`]
- Practitioner playbook: [`context/media-buying-playbook.md` — or user-confirmed workspace-relative override; note if generic starter baseline]

---

## Executive Summary

[3 sentences. What this campaign aims to achieve. The one big bet. The expected outcome at the metric level.]

---

## Unit Economics

All amounts in [CURRENCY]. Do not fill `UNKNOWN` values with guesses; ask the user and cite the source.

| Metric | Value | Source |
|---|---|---|
| Average order value (AOV) | [amount] [CURRENCY] | [business context source, e.g. `context/offers.md`] |
| Customer lifetime value (LTV) | [amount] [CURRENCY] | [source] |
| Gross margin | [X]% | [source] |
| Target CAC | [amount] [CURRENCY] | [playbook rule, e.g. playbook §4] |
| Break-even CPL | [amount] [CURRENCY] | (LTV × margin) / expected close rate; cite close-rate source |
| Target ROAS | [X.X]x | [playbook rule] |

**Reasoning:** [2-3 sentences explaining how target CAC and ROAS were derived from the unit economics, with sources.]

---

## North Star KPIs

The dashboard and reports evaluate against these. If we hit these, the campaign is succeeding.

1. **[KPI 1]** — target: [number], minimum acceptable: [number]
2. **[KPI 2]** — target: [number], minimum acceptable: [number]
3. **[KPI 3]** — target: [number], minimum acceptable: [number]

---

## Campaign Plan

Every campaign and ad set below must have explicit numeric kill and scale thresholds. Do not use vague language such as "good performance" or "use judgment".

### Campaign 1: [Name in naming convention, e.g. LEADS_EXAMPLE-US_2026-12-24]

**Objective:** [OUTCOME_LEADS / OUTCOME_SALES / OUTCOME_TRAFFIC / etc.]
**Daily budget:** [X] [CURRENCY] ([X × currency minor-unit factor] minor units; for USD, ×100)
**Duration:** [N] days
**Total budget:** [X] [CURRENCY] ([total minor units])
**Optimization goal:** [e.g. OFFSITE_CONVERSIONS]
**Promoted object:** [e.g. custom_conversion_id from account — never invent; mark unresolved if unknown]
**Why this campaign:** [1-2 sentences citing competitor finding, context file, or playbook rule]
**Kill thresholds for this campaign:** [metric + numeric ceiling + after-spend amount + action; must align with the handoff `kill_thresholds`]
**Scale thresholds for this campaign:** [metric + numeric floor + after-spend amount + action; must align with the handoff `scale_thresholds`]

#### Ad Set 1.1: [Name, e.g. LEADS-EXAMPLE-1224_INT-STACK-A_PAIN-AGITATION]

- **Audience hypothesis:** [who and why]
- **Targeting:** [country, age, gender, interest names OR lookalike OR retargeting; names only — no invented interest IDs]
- **Source for this audience:** [competitor X signal in `research/...` or playbook §2; tag `(low confidence - test small)` if inferred]
- **Daily budget (if set at ad-set level):** [X] [CURRENCY] ([X × currency minor-unit factor] minor units)
- **Kill thresholds for this ad set:** [metric + numeric ceiling + after-spend amount + action]
- **Scale thresholds for this ad set:** [metric + numeric floor + after-spend amount + action]

#### Ad Set 1.2: [Name]

[Copy the same structure: audience hypothesis, targeting, source, daily budget if applicable, kill thresholds, scale thresholds]

### Campaign 2: [Name]

[Copy the same structure: objective, daily budget in major + minor units, duration, total budget, optimization goal, promoted object, why, kill/scale thresholds, and ad sets]

---

## Creative Production Plan

Total assets needed: [N] statics, [N] talking-head video scripts, [N] optional AI video ads (only with an approved adapter). Names must follow the creative naming convention and match the YAML handoff.

### Statics (use `/meta-creative`; optional Nano Banana adapter)

| Name | Angle | Hook | Dimensions | Source |
|---|---|---|---|---|
| [CAMPAIGN-SHORT]_STAT_PAIN-AGI_V01 | Pain agitation | "Tired of [X]?" | 1080x1080 | Funnel-spy: competitor A hook; playbook §3 |
| [CAMPAIGN-SHORT]_STAT_BENEFIT_V01 | Benefit-led | "Get [X] in [Y] days" | 1080x1080 | Playbook §3: high-CTR formula |
| [fill in] | [angle] | [hook] | [dimensions] | [source] |

### Talking-head video scripts (user records)

| Name | Hook | Body angle | CTA | Source |
|---|---|---|---|---|
| [CAMPAIGN-SHORT]_VID-UGC_PROOF_V01 | "[hook]" | Case study, 30s | "Apply at [URL]" | Funnel-spy: competitor B mechanic; playbook §3 |
| [fill in] | [hook] | [body angle] | [CTA] | [source] |

### AI video ads (optional; no video provider is configured by default)

Only produce these with a separately approved adapter; otherwise keep them as script concepts, not generated assets.

| Name | Concept | Hook | Style | Source |
|---|---|---|---|---|
| [CAMPAIGN-SHORT]_VID-AI_LIFESTYLE_V01 | [concept] | "[hook]" | [cinematic / editorial / UGC] | Playbook §3 |
| [fill in] | [concept] | [hook] | [style] | [source] |

Asset files are written under `assets/creatives/<strategy-id>/`; the manifest at `assets/creatives/<strategy-id>/manifest.json` records each asset, source, dimensions, file path, and approval status (draft until human review).

---

## Tracking Requirements

Before launch, confirm:

- [ ] Meta Pixel firing on landing page: [LP URL]
- [ ] Standard event: `Lead` (or `Purchase` for sales)
- [ ] Custom conversion configured: `[name]` → ID `[to be filled from Events Manager; never invent]`
- [ ] Pixel ID confirmed from the ad account: `[to be filled from account; never invent]`
- [ ] UTMs applied to all destination links: `utm_source=meta&utm_campaign=[CAMPAIGN-NAME]&utm_content=[CREATIVE-NAME]`
- [ ] Conversion event registered in Events Manager (for iOS 14+ support)
- [ ] Tracking config prepared by `/meta-tracking` at `tracking/tracking-config.md`; server-side CAPI is out of scope unless separately implemented and verified

---

## Success Criteria

These thresholds are targets set **before** launch. They are global in the YAML handoff (`kill_thresholds` and `scale_thresholds` at the top level) and apply explicitly to every campaign and ad set; preflight copies them into each normalized campaign plan. Amounts are in [CURRENCY].

### Kill thresholds (auto-flag in dashboard)

| Metric | Ceiling | After spend | Action |
|---|---|---|---|
| CPL | [amount] [CURRENCY] | [amount] [CURRENCY] | Kill creative |
| CTR (link) | < [X]% | [amount] [CURRENCY] | Kill or refresh creative |
| ROAS | < [X.X] | [amount] [CURRENCY] | Kill ad set |

### Scale thresholds (auto-flag in dashboard)

| Metric | Floor | After spend | Action |
|---|---|---|---|
| ROAS | > [X.X] | [amount] [CURRENCY] | Duplicate creative and increase budget 50% (`duplicate_and_increase_budget_50pct`) |
| CPL | < [amount] [CURRENCY] | [amount] [CURRENCY] | Increase daily budget 30% |
| CTR (link) | > [X]% | [amount] [CURRENCY] | Generate 5 variations of this creative |

### Refresh triggers

- Frequency > [2.5] → refresh creative angle
- [7] days at flat performance → diagnose via `/meta-report` and insights
- CTR drops more than [30]% from peak → refresh creative

---

## Risks and Assumptions

What we are betting on. If any of these is wrong, the campaign may underperform.

1. **[Assumption 1]** — source/confidence; mitigation: [what to do if wrong]
2. **[Assumption 2]** — source/confidence; mitigation: [what to do if wrong]
3. **[Assumption 3]** — source/confidence; mitigation: [what to do if wrong]
4. [If funnel teardown was skipped: "Funnel teardown skipped — <reason>"; downstream claims tagged low confidence.]

---

## Open Questions for the User

Anything that needs the user's decision or real account data before `/meta-ads` handoff. Include every unresolved ID (pixel, custom conversion, interest IDs resolved at launch) and every `UNKNOWN` context fact.

1. [Question 1]
2. [Question 2]

---

# READY FOR /meta-ads HANDOFF

```yaml
strategy_id: "[YYYY-MM-DD-slug]"
currency: "[CURRENCY]"  # ISO 4217; must match the ad account currency
campaigns:
  - name: "[CAMPAIGN-NAME]"
    objective: OUTCOME_[X]
    daily_budget_minor: "[INTEGER_MINOR_UNITS]"  # unquoted positive integer in minor units; for USD, $50.00 = 5000
    duration_days: "[N]"
    optimization_goal: "[GOAL, e.g. OFFSITE_CONVERSIONS]"
    promoted_object:
      custom_conversion_id: "[ID from account; never invent]"
    ad_sets:
      - name: "[AD-SET-NAME]"
        targeting:
          geo_locations: {countries: ["[US]"]}
          age_min: "[N]"
          age_max: "[N]"
          interests:
            - {name: "[Interest name]"}  # names only; campaign phase resolves IDs at launch — never invent IDs
          publisher_platforms: [facebook, instagram]
          facebook_positions: [feed, reels, story]
          instagram_positions: [stream, reels, story, explore]
          targeting_automation:
            advantage_audience: 0
        creatives:
          - name: "[CREATIVE-NAME]"
            format: static  # or video-ugc, video-ai, carousel
            asset_path: ./assets/creatives/[strategy-id]/[file].png
            primary_text: |-
              [primary text exactly as it should appear]
            headline: "[headline]"
            description: "[description]"
            # Optional: added by /meta-copy after explicit copy approval.
            # copy_pool:
            #   bodies: [5 primary texts]
            #   titles: [5 headlines]
            #   descriptions: [3 descriptions]
            cta: LEARN_MORE  # or SIGN_UP, SHOP_NOW, APPLY_NOW, etc.
            link_url: "[URL with UTMs, e.g. https://example.com/?utm_source=meta&utm_campaign=[CAMPAIGN-NAME]&utm_content=[CREATIVE-NAME]]"
kill_thresholds:
  - metric: CPL
    ceiling_major: "[AMOUNT]"  # major units of currency; unquoted number
    after_spend_major: "[AMOUNT]"  # unquoted number
scale_thresholds:
  - metric: ROAS
    floor: "[X.X]"  # unquoted number
    after_spend_major: "[AMOUNT]"  # unquoted number
    action: duplicate_and_increase_budget_50pct
tracking:
  pixel_id: "[PIXEL_ID from account; never invent]"
  custom_conversion_id: "[CUSTOM_CONVERSION_ID from account; never invent]"
  attribution_window: "[ATTRIBUTION_SETTING, e.g. 7d_click; must match tracking config]"
  required_utms: [source, campaign, content]
```

> Fill-in note: replace every quoted placeholder and remove the quotes from numeric fields so `daily_budget_minor` is a positive integer, `duration_days`, `age_min`, `age_max`, `ceiling_major`, `after_spend_major`, and `floor` are numbers (not strings or lists). Validate while drafting with `node scripts/validate-strategy.mjs <path-to-this-file>` (assets may still be planned, so missing assets warn). Do not invent IDs and do not leave placeholder markers in the YAML: if an ID is unknown, keep the document as DRAFT with no validated handoff and list the missing value under Open Questions until the user supplies the real account value. Preflight later requires `--strict-assets` and an approved manifest.

**Next step:** `/meta-creative --strategy [path-to-this-file]`, then `/meta-tracking`, then `/meta-preflight`. Nothing is launched until separate explicit approval.
