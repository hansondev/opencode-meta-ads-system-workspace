# Media Buying Practitioner Playbook (Starter Version)

> **Status:** Generic starter playbook. Every rule below is an industry baseline gathered from public sources (Meta's own documentation, widely cited media-buying frameworks, Alex Hormozi's offer/hook work). **Replace it with your own practitioner notes for better strategy.**
>
> This starter ships with the `meta-ad-strategy` skill so a first strategy can be attempted without a blank page. Copy it to `context/media-buying-playbook.md` only if the user chooses to start from the baseline; the skill does not auto-fallback to it. The skill produces sharper strategy when this is replaced with real-world notes — record calls with a media buyer you trust, transcribe them, and overwrite the sections below. Tag each rule `[CONFIRMED: <source>]` once you have validated it against your own data.
>
> **Currency:** dollar amounts below are USD examples only. Convert to your account currency and confirm the currency's minor-unit factor before writing the handoff.

---

## 1. Account Structure Principles

### Campaign-level decisions

- **CBO (Campaign Budget Optimization):** use when running 3+ similar ad sets and you want Meta to allocate budget across them. Best for testing audiences at the campaign level. [General industry baseline]
- **ABO (Ad Set Budget Optimization):** use when testing distinct audiences with controlled budgets, or when you want to manually balance budget across ad sets. Better for low-budget testing (under $100/day) and audience research. [General industry baseline]
- **Max campaigns running simultaneously:** depends on budget. As a rule of thumb, do not exceed 1 campaign per $500/day in spend — below that, you cannot give each enough learning signal. [General industry baseline]
- **Min/max ad sets per campaign:** 1-5. More than 5 splinters spend. [General industry baseline]
- **Min/max ads per ad set:** 3-5. Below 3 and you cannot test creative. Above 5 and Meta will not distribute spend evenly. [General industry baseline]

### Objective selection

- **Lead generation funnels (webinar registration, application, free guide):** `OUTCOME_LEADS` with `OFFSITE_CONVERSIONS` optimization toward a custom conversion. [Meta-recommended]
- **Direct purchase / ecom:** `OUTCOME_SALES` with `OFFSITE_CONVERSIONS` toward the `Purchase` event. [Meta-recommended]
- **Webinar / VSL signups:** `OUTCOME_LEADS` toward a custom conversion such as `WebinarRegistration`. [Meta-recommended]
- **Awareness / top-of-funnel:** `OUTCOME_AWARENESS` with `REACH` optimization. Only use when you have an existing brand and want to reach a market broadly. [General industry baseline]
- **Retargeting:** `OUTCOME_SALES` toward `Purchase`, or `OUTCOME_LEADS` for re-engagement. Use custom audiences (website visitors, video viewers, engagers). [Meta-recommended]

---

## 2. Targeting Principles

### Broad vs interest-based

- **Go broad (no interests):** when you have strong creatives (link CTR above ~1.5%), a budget over $200/day per ad set, and the pixel has at least 50 events/week. Meta's algorithm can find the audience faster than an interest stack. [General industry baseline]
- **Use interest stacks:** for cold testing with small budgets (under $100/day), niche products, or new ad accounts with weak pixel signal. [General industry baseline]
- **Interest stack size:** typically 3-5 interests, related but not identical. Stacking 10+ similar interests adds no signal. [General industry baseline]

### Lookalike audiences

- **1% LAL:** highest similarity. Use when the source audience has clear winners (purchasers, high-LTV customers). [Meta-recommended]
- **3-5% LAL:** broader. Use to scale once 1% LAL is exhausted or as a parallel test. [Meta-recommended]
- **Min source audience size:** Meta requires 100, but in practice you want 1,000+ for reliable lookalikes. With under 500, prefer interest stacks. [General industry baseline]
- **Best source audiences in priority order:** purchasers > high-LTV customers > leads > webinar attendees > website visitors > 75% video viewers > engagers. [General industry baseline]

### Custom audiences

- **Retargeting windows:** 7d (hot), 14d (warm), 30d (warm-cool), 90d (cool), 180d (cold). Match window to your sales cycle. [Meta-recommended]
- **Engagement audiences (FB/IG):** people who interacted with your Page or posts in the last 30-90 days. Decent for warming cold traffic. [General industry baseline]
- **Video view audiences:** 25%/50%/75%/95% completion. 75%+ is the strongest signal — these people actually consumed the content. [General industry baseline]

### Exclusions

- **Always exclude:** existing customers, recent purchasers (within sales cycle), staff. [Standard practice]
- **Sometimes exclude:** webinar registrants from cold acquisition (they are already in the funnel), 7d engagers from cold-acquisition campaigns. [General industry baseline]

### Geography / demographics

- **Country-level:** default for most campaigns. [Standard practice]
- **City-level:** when the product is geographically limited (local service, event). [Standard practice]
- **Age bracket rules:** match to the ICP. Wider brackets (e.g. 25-60) when there is no data yet; narrow once top-performing age segments appear in breakdowns. [General industry baseline]
- **Gender targeting:** all by default; narrow only when the product is gender-specific. [Standard practice]

---

## 3. Creative Principles

This is usually where campaigns are won or lost.

### Winning hook formulas

1. **Pain agitation + solution tease** — "Tired of [pain]? Here's why nothing has worked..." [Alex Hormozi framework]
2. **Pattern interrupt question** — "Are you making this mistake with [X]?" [General copywriting principle]
3. **Bold claim + proof** — "I lost 50 pounds eating pizza. Here's how:" [General copywriting principle]
4. **Curiosity gap** — "The 3-minute morning ritual that doubled my..." [General copywriting principle]
5. **Specific result number** — "How I went from $0 to $30K MRR in 90 days" [General copywriting principle]

### Body structure (Hook / Body / CTA — Hormozi)

- **Static ads:** Hook in headline (max 6 words), body in primary text (2-3 short sentences max), single visual element matching the hook. Headline goes top-left for English audiences (heat-map studies). [General industry baseline]
- **Talking-head videos:** Hook in first 3 seconds (face on camera, single sentence). Body 15-30 seconds (one value bit OR one proof point — not both). CTA last 3-5 seconds (verbal + on-screen button cue). [Hormozi + UGC industry baseline]
- **AI / no-talking-head videos:** Pacing matters — about 1.5 second average cut for cold scroll-stopping. Music sets mood. Motion principles: every 2 seconds, something on screen must change. [General industry baseline]
- **Carousels:** 5-7 cards optimal. Card 1 = hook. Cards 2-6 = proof / list / story beats. Card 7 = CTA. Copy 1 short sentence per card. [General industry baseline]

### CTA patterns

- **Top-of-funnel:** `LEARN_MORE`, `WATCH_MORE` [Meta CTA list]
- **Mid-funnel:** `SIGN_UP`, `SUBSCRIBE` [Meta CTA list]
- **Bottom-of-funnel:** `APPLY_NOW`, `SHOP_NOW`, `BOOK_NOW` [Meta CTA list]
- **Webinar:** `SIGN_UP` with urgency in copy ("starts Tuesday", "spots limited") [General industry baseline]

### Creative refresh rules

- **Frequency threshold for refresh:** 2.5x for cold audiences. Higher (3-4x) tolerated for retargeting. [General industry baseline]
- **Time threshold for refresh:** 7-14 days for cold creatives. 21+ days for retargeting. [General industry baseline]
- **Performance threshold:** if CTR drops more than 30% from peak, refresh. [General industry baseline]

---

## 4. Budget Principles

### Test budgets

- **Cold test starting budget per ad set per day:** $20-$50. Below $20, Meta cannot exit the learning phase. [General industry baseline — convert to account currency]
- **Min spend before kill decision:** 2-3x your target CPA (e.g. if target CPA is $30, spend at least $60-$90 before killing). [General industry baseline]
- **Min spend before scale decision:** 3-5x target CPA at a stable CPL. [General industry baseline]

### Scale rules

- **Vertical scale (increase budget):** 20-30% every 2-3 days. More than that resets Meta's learning phase and tanks performance. [Meta-recommended]
- **Horizontal scale (duplicate ad set):** when vertical scale plateaus or when you want to test a new audience without disturbing the original. [General industry baseline]
- **When to launch a second campaign at scale:** when the current campaign is profitable and you want to test a fundamentally different positioning angle or audience type. [General industry baseline]

### Kill rules

- **Hard kill (creative):** CPL > 3x target after 3x target-CPA spend, OR CTR < 0.5% after $50 spend. [General industry baseline]
- **Soft kill (ad set):** if the entire ad set CPL is 2x target with no positive trend over 5 days. [General industry baseline]
- **Campaign kill:** if all ad sets are below kill thresholds AND no learnings remain to extract. [General industry baseline]

### Bid strategy

- **Default:** `LOWEST_COST_WITHOUT_CAP` (Meta auto-bids). Best for most campaigns. [Meta-recommended]
- **Cost cap:** when CAC must stay within strict bounds and volume is secondary. [Meta-recommended]
- **Bid cap:** advanced; use only when you have precise CPA targets and accept lower delivery. [Meta-recommended]

---

## 5. Metric Thresholds

### By objective

#### Lead generation
- **Target CPL:** depends on the offer's LTV. For high-ticket ($2K+ offers), $25-$100 CPL is typical. For low-ticket ($100 offers), $5-$15. [General industry baseline — adjust to your unit economics]
- **Acceptable CPL ceiling:** 2x target CPL. [General industry baseline]
- **Target CTR (link):** > 1.0% for cold; > 1.5% for warm/retargeting. [General industry baseline]
- **Target landing page conversion:** > 15% for opt-in pages; > 25% for high-intent pages. [General industry baseline]

#### Sales
- **Target ROAS:** depends on margin. For 50% gross margin, target 2.5x ROAS minimum. [General industry baseline]
- **Minimum acceptable ROAS:** 1.5x (break-even territory — acceptable in scale phase only). [General industry baseline]
- **Target purchase rate:** > 2% for cold; > 4% for warm. [General industry baseline]

#### Traffic
- **Target CPC:** < $1.50 for B2C, < $5 for B2B. [General industry baseline — convert to account currency]
- **Target CTR (link):** > 1.5%. [General industry baseline]

#### Awareness / video views
- **Target CPM:** < $15 in most markets. [General industry baseline — convert to account currency]
- **Target ThruPlay rate:** > 5%. [General industry baseline]
- **Target hook rate (3s view rate):** > 25%. [General industry baseline]

### Cross-metric red flags

- **High CTR + low conversion:** problem is the landing page or offer, not the ad. Investigate the LP next.
- **Low CTR + good conversion:** problem is the creative (audience is right but the ad is not pulling them in).
- **High frequency + dropping CTR:** classic creative fatigue. Refresh now.

---

## 6. Common Mistakes to Avoid

1. **Killing a creative too fast** (before statistical significance — at least 2-3x target CPA spend before any kill decision).
2. **Scaling too aggressively** (more than 30% budget increase per 2-3 days resets the learning phase).
3. **Testing too many things at once** (cannot isolate the winning variable — change ONE thing per test: audience OR creative OR copy, not all three).
4. **Ignoring the landing page when ads underperform** (the ad got the click, the page lost the sale — debug both halves).
5. **Building audiences with too much overlap** (audience cannibalization — Meta's auction makes your own ad sets compete against each other).
6. **Setting objectives that do not match the actual desired action** (e.g. running a `Traffic` objective when you want sales — Meta optimizes for clicks, not buyers).
7. **Letting custom audiences expire** (re-create exclusion audiences quarterly; old ones lose accuracy).
8. **Not exiting the learning phase before judging performance** (Meta needs about 50 events per ad set per week to optimize — below that, metrics are noise).

---

## 7. Reporting Cadence

- **Daily:** spend pacing only. No major creative decisions on day-old data. [General industry baseline]
- **Every 2-3 days:** kill obvious losers (clear above-ceiling CPL with sufficient spend). Scale obvious winners. [General industry baseline]
- **Weekly:** creative refresh review, audience rotation, frequency check, learning-phase status. [General industry baseline]
- **Monthly:** strategic review, unit economics check, refresh hooks if the entire ad set fatigued. [General industry baseline]

---

## 8. Industry-Specific Notes

[Empty — fill in for the actual vertical. Examples below are illustrative only.]

### Coaching / High-ticket info ($2K-$10K offers)
- Typical CPL ranges: $25-$100
- Typical close rate (after sales call): 15-30%
- Sales-call-required mechanic: usually drives higher CAC tolerance because LTV is higher.

### E-commerce
- Typical AOV-to-CPA ratio: target CPA < 50% of AOV for sustainable economics.
- Catalog vs prospecting campaign split: 30% catalog (retargeting) / 70% prospecting (cold) is a common starting split.

---

## 9. Source Notes

| Source | Date | Topic |
|---|---|---|
| Meta Marketing API docs | n/a | Learning phase, audience minimums |
| Meta CTA list | n/a | Approved CTA values |
| Alex Hormozi "$100M Offers" / "$100M Leads" | 2023 | Hook frameworks, value stack |
| General industry baseline | n/a | All rules tagged with this — collected from widely cited media-buying playbooks |

> **Replace this entire file** in `context/media-buying-playbook.md` once you have real practitioner data. Add the agency or consultant name, the call date, and the specific rule they taught. Cite every rule.

---

## How /meta-strategy uses this file

When you run `/meta-strategy`, the skill reads `context/media-buying-playbook.md` and uses every rule above to ground its recommendations. Every "do X" in the output strategy cites which section of the playbook it came from. That citation is the proof that the strategy is grounded, not invented.

This starter version produces baseline-quality strategy and is labelled as a generic baseline in the strategy's `Inputs used`. To get sharp strategy, replace it with real practitioner notes.
