# Media Buying Practitioner Playbook

This is the knowledge base the `/meta-strategy` skill operates from. It is the difference between theoretical marketing and what an actual media buyer would do for this account.

- **Where it lives:** `context/media-buying-playbook.md` (workspace-relative). A different workspace-relative override path is allowed only when the user explicitly names it; the strategy records the path it used.
- **How to fill this:** record calls with a real media-buying agency or consultant you trust. Transcribe them. Extract the rules they apply. Paste the rules below, organized by section. Cite the source (call date or person) where useful. Replace every `[fill in: ...]` bracket with a real rule for this account.
- **Update cadence:** whenever you learn a new rule that contradicts or refines an existing one. This file should evolve.
- **Currency:** state amounts in your account currency and identify it once at the top of this file (e.g. `Account currency: USD`). Do not mix currencies.
- **Gate:** if this file is missing, empty, or still contains only unfilled template placeholders, `/meta-strategy` stops. Do not run strategy work without a real playbook entry in every section needed by the campaign.

**Account currency:** [ISO 4217 code, e.g. USD]

---

## 1. Account Structure Principles

How to organize campaigns, ad sets, and ads.

### Campaign-level decisions
- **When to use CBO (Campaign Budget Optimization):** [fill in: e.g. when running 3+ similar ad sets and you want Meta to allocate budget across them]
- **When to use ABO (Ad Set Budget Optimization):** [fill in: e.g. when testing distinct audiences with controlled budgets]
- **Max campaigns running simultaneously:** [fill in: playbook rule]
- **Min/max ad sets per campaign:** [fill in: e.g. 1-5]
- **Min/max ads per ad set:** [fill in: e.g. 3-5 creatives per ad set, max]

### Objective selection rules
- **Lead generation funnels:** [fill in: which objective + why, e.g. OUTCOME_LEADS with OFFSITE_CONVERSIONS toward a custom conversion]
- **Direct purchase / ecom:** [fill in: objective, optimization event, why]
- **Webinar / VSL signups:** [fill in: objective, custom conversion, why]
- **Awareness / top-of-funnel:** [fill in: objective + when it is justified]
- **Retargeting:** [fill in: objective, audience source, exclusions]

---

## 2. Targeting Principles

### Broad vs interest-based
- **When to go broad (no interests):** [fill in: e.g. strong creatives + sufficient budget + good pixel signal]
- **When to use interest stacks:** [fill in: e.g. cold testing, small budgets, niche products]
- **Interest stack size:** [fill in: e.g. 3-5 interests, related but not identical]

### Lookalike audiences
- **When to use 1% LAL:** [fill in: condition and source audience]
- **When to use 3-5% LAL:** [fill in: condition and source audience]
- **Min source audience size:** [fill in: Meta minimum is 100; state your agency rule]
- **Best source audiences in priority order:** [fill in: e.g. purchasers > leads > website visitors > video viewers]

### Custom audiences
- **Retargeting windows (7, 14, 30, 90, 180 days):** [fill in: when to use each]
- **Engagement audiences (FB/IG):** [fill in: window and use]
- **Video view audiences (25%, 50%, 75%, 95%):** [fill in: which thresholds and use]

### Exclusions
- **Always exclude:** [fill in: e.g. existing customers, recent purchasers, staff]
- **Sometimes exclude:** [fill in: e.g. webinar registrants from cold acquisition]

### Geography / demographics
- **Country-level vs city-level:** [fill in: rule]
- **Age bracket rules:** [fill in: rule matched to ICP]
- **Gender targeting:** [fill in: rule / when to narrow]

---

## 3. Creative Principles

This is usually where campaigns are won or lost.

### Winning hook formulas
- [Hook formula 1: fill in] — e.g. "Pain agitation + solution tease"
- [Hook formula 2: fill in] — e.g. "Pattern interrupt question"
- [Hook formula 3: fill in] — e.g. "Bold claim + proof"
- [Hook formula 4: fill in] — e.g. "Curiosity gap"
- [Hook formula 5: fill in] — e.g. "Specific result number"

### Body structure
- **Static ads:** [fill in: layout principles, copy length, headline placement, one visual element per hook, etc.]
- **Talking-head videos:** [fill in: structure — hook first 3 sec, body 15-30 sec, CTA last 3-5 sec]
- **AI / no-talking-head videos:** [fill in: pacing, music, motion principles; state whether AI video is in scope for this account]
- **Carousels:** [fill in: number of cards, when to use, copy per card]

### CTA patterns
- **Top-of-funnel:** [fill in: e.g. LEARN_MORE, WATCH_MORE]
- **Mid-funnel:** [fill in: e.g. SIGN_UP, SUBSCRIBE]
- **Bottom-of-funnel:** [fill in: e.g. APPLY_NOW, SHOP_NOW, BOOK_NOW]
- **Webinar:** [fill in: e.g. SIGN_UP with urgency in copy]

### Creative refresh rules
- **Frequency threshold for refresh:** [fill in: e.g. 2.5x for cold, higher for retargeting]
- **Time threshold for refresh:** [fill in: e.g. 7-14 days]
- **Performance threshold:** [fill in: e.g. CTR drops X% from peak]

---

## 4. Budget Principles

### Test budgets
- **Cold test starting budget per ad set per day:** [amount] [account currency]
- **Min spend before kill decision:** [amount] [account currency] (rule of thumb: 2-3x target CPA/CPL)
- **Min spend before scale decision:** [amount] [account currency]

### Scale rules
- **Vertical scale (increase budget):** [rule: e.g. 20-30% every 2-3 days, never more or learning resets]
- **Horizontal scale (duplicate ad set):** [when to do this vs vertical]
- **When to launch a second campaign at scale:** [rule]

### Kill rules
- **Hard kill (creative):** [numeric rule: e.g. CPL > X after Y spend, CTR < X% after Y spend]
- **Soft kill (audience):** [numeric rule: condition, spend, action]
- **Campaign kill:** [numeric rule: when all ad sets fail, action]

### Bid strategy
- **Default:** `LOWEST_COST_WITHOUT_CAP` (Meta auto-bids) [confirm or override]
- **When to use cost cap:** [fill in: condition]
- **When to use bid cap:** [fill in: condition]

---

## 5. Metric Thresholds

### By objective

#### Lead generation
- **Target CPL:** [amount] [account currency] (state basis, e.g. industry or unit economics)
- **Acceptable CPL ceiling:** [amount] [account currency]
- **Target CTR (link):** > [X]%
- **Target landing page conversion:** > [X]%

#### Sales
- **Target ROAS:** [X.X]x
- **Minimum acceptable ROAS:** [X.X]x
- **Target purchase rate:** [X]%

#### Traffic
- **Target CPC:** < [amount] [account currency]
- **Target CTR (link):** > [X]%

#### Awareness / video views
- **Target CPM:** < [amount] [account currency]
- **Target ThruPlay rate:** > [X]%
- **Target hook rate (3s view rate):** > [X]%

### Cross-metric red flags
- High CTR + low conversion: [diagnose landing page or offer]
- Low CTR + good conversion: [diagnose creative]
- High frequency + dropping CTR: [creative fatigue — refresh]
- High spend, zero events after [amount] spend: [diagnose tracking before judging creative]

---

## 6. Common Mistakes to Avoid

[Replace this section with things the agency or consultant explicitly warned against. Be specific.]

- [Mistake 1] — why it happens, why it costs money
- [Mistake 2] — why it happens, why it costs money
- [Mistake 3] — why it happens, why it costs money

Examples to think about:
- Killing a creative too fast (before statistical significance)
- Scaling too aggressively (resets learning phase)
- Testing too many things at once (cannot isolate the winning variable)
- Ignoring the landing page when ads underperform
- Building audiences with too much overlap (audience cannibalization)
- Setting objectives that do not match the actual desired action
- Judging performance before enough conversion events have accumulated

---

## 7. Reporting Cadence

How often to check, what to look for.

- **Daily:** [fill in: e.g. spend pacing only, no major creative decisions]
- **Every 2-3 days:** [fill in: e.g. kill obvious losers, scale obvious winners]
- **Weekly:** [fill in: e.g. creative refresh review, audience rotation, frequency check]
- **Monthly:** [fill in: e.g. strategic review, unit economics check]

---

## 8. Industry-Specific Notes

[If this business is in a specific vertical, capture the rules that apply specifically to it. Otherwise state "No vertical-specific notes yet."]

### [Vertical 1, e.g. Coaching / High-ticket info]
- Typical CPL ranges: [range] [account currency]
- Typical close rate: [X]%
- Sales-call-required mechanic: [notes]

### [Vertical 2, e.g. E-commerce]
- Typical AOV-to-CPA ratio: [rule]
- Catalog vs prospecting campaign split: [rule]

---

## 9. Source Notes

| Source | Date | Topic |
|---|---|---|
| [agency name] call | [YYYY-MM-DD] | [what was covered] |
| [consultant name] | [YYYY-MM-DD] | [topic] |
| [recorded workshop] | [YYYY-MM-DD] | [topic] |

---

## How /meta-strategy uses this file

When you run `/meta-strategy`, the skill reads this playbook and uses every rule above to ground its recommendations. Every "do X" in the output strategy cites which section of this playbook it came from. That citation is the proof that the strategy is grounded, not invented.

If a section is empty or thin, the resulting strategy will be thin in that area. The skill flags it in the strategy and stops if the playbook is missing or still only placeholders.
