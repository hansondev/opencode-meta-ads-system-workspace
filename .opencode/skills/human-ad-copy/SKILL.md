---
name: human-ad-copy
description: Write, revise, and validate specific, natural direct-response Meta ad copy for this OpenCode Meta Ads workspace, then hand the approved copy pool to the strategy, creative, and campaign workflow. It builds a claim ledger before drafting, selects from 15 direct-response frameworks, enforces a hard no-em-dash rule, screens for known AI tells using scripts/validate-copy.mjs, and produces the standard Meta set of 5 primary texts, 5 headlines, and 3 descriptions for one flexible ad unit per media asset. Use for /meta-copy and every request to write Meta primary text, body copy, hooks, headlines, titles, descriptions, or copy variants, and whenever the user says "humanize this", "this sounds like AI", "make it not sound like a robot", "de-slop this", "check this copy for AI tells", or "write this with one of the frameworks". Also run it as the final copy pass before /meta-creative, /meta-preflight, or /meta-create-paused.
---

# Human ad copy

Write copy that earns attention through a real observation, useful detail, or
checkable claim. Do not try to "beat" AI detectors. Authorship detectors are
unreliable, and no wording pattern proves who or what wrote a passage. This
skill is an editorial system for removing generic patterns that readers often
associate with low-effort generated copy.

**Hard requirement (operator mandate): never use em dashes (U+2014) in ad copy.**
This applies to every primary text, headline, description, hook, and draft,
with no exceptions. Rewrite with a period, comma, colon, or a split sentence.
`node scripts/validate-copy.mjs` treats any em dash as a HARD failure that
blocks handoff.

This skill is adapted from `human-ad-copy` in
`mrpaidsocial/hermes-ad-agent` (MIT, see `LICENSE.md`) for this OpenCode Meta
Ads workspace. It reads the workspace's `context/`, strategy, and account-audit
artifacts instead of `BRAND.md` and a Hermes setup-state file.

## When to use

- Any request for Meta ad copy: primary texts, headlines, descriptions, hooks,
  variants, or a full launch-ready set.
- Revising copy that "sounds like AI", needs humanizing, or needs a de-slop pass.
- The final copy pass before `/meta-creative`, `/meta-preflight`, or
  `/meta-create-paused` creates or binds copy.

## Required inputs

Read these workspace files before drafting; use workspace-relative paths only:

1. **Business truth (`context/`)** — `context/voice.md`, `context/positioning.md`,
   `context/audience.md`, `context/offers.md`, `context/results.md`, and
   `context/frameworks.md` when present. `context/README.md` explains status
   values. Treat `UNKNOWN` as a gap to ask about; never turn an assumption into
   a claim. If `context/` is still template-only, say so and mark every
   brand-dependent fact as unverified rather than inventing it.
2. **Strategy (`strategies/<strategy-id>/strategy.md`)** — when one
   exists, read it and run `node scripts/validate-strategy.mjs <strategy.md>`.
   It carries the offer, destination URL, CTA, creative names, media assets,
   and (when present) the existing approved copy pool. If no strategy exists,
   run in copy-only mode using the available `context/` files.
3. **Practitioner playbook** — `context/media-buying-playbook.md` §3 Creative
   Principles when present. Do not invent a missing rule.
4. **Account memory (optional, private)** — if an approved account audit report
   exists at `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md`, read its
   `## Top Performers`, `## Creative and Copy Inventory`, and
   `## Learnings for New Ads` sections for proven angles, hooks, and phrasing
   patterns. The memory informs style and angle only. Claims still come only
   from the claim ledger built from `context/`, the strategy, and the user: a
   line of winning copy is not a receipt. Never copy account IDs, performance
   numbers, or account data into ad copy or the handoff artifact, and respect
   any `audit PARTIAL` coverage caveat in the report.
5. **Existing creative manifest (optional)** — `assets/creatives/<strategy-id>/manifest.json`
   for media pairing (`creative name` ↔ asset file). Do not require files to
   exist yet; pairing can name planned assets.
6. **User request** — offer, price or terms, mechanism, destination, audience,
   creative meaning, voice references, verifiable receipts, and the one action
   the reader should take.

Ask only for missing facts that materially change the copy. If a draft can
proceed, keep explicit placeholder notes such as `[verify: result]` outside the
final copy and never present them as approved copy. Only report metrics that
came from the user, `context/`, the strategy, or a Meta tool result (MCP or
CLI). Never fabricate a performance number, testimonial, deadline, or scarcity
condition.

## Workflow

### 1. Build a claim ledger

List each material claim and its source before writing. A receipt can be a
measured result, product specification, named source, customer quote, screenshot,
demo, policy, price, or dated event.

- Keep verified claims, with the exact workspace path or user statement as source.
- Mark claims that still need evidence.
- Cut claims that cannot be checked.
- Preserve testimonials verbatim apart from approved typo fixes. Never invent a
  customer, quote, statistic, deadline, scarcity condition, or endorsement.

Specificity is not decoration. A precise unsupported number is still false.
Include the claim ledger in the handoff artifact as supporting evidence.

### 2. Choose genuinely different angles

Read [the 15 direct-response frameworks](references/frameworks.md), then match
frameworks to the available receipts and the creative. One framework is enough
for one ad. A variant set should test different bets, not synonyms.

Change at least two of these between primary-text variants:

- reader problem or awareness level
- opening mechanism
- proof or receipt
- objection
- framework
- call to action

Do not label five paraphrases as five concepts.

### 3. Draft in plain language

Apply these defaults:

1. Lead with the pain, result, observation, or receipt. Skip scene-setting.
2. Prefer plain verbs such as `is`, `has`, `uses`, `built`, `tested`, and `saved`.
3. Give every material benefit a mechanism or proof point.
4. State the positive claim directly. Avoid negative rhetorical seesaws.
5. Never use em dashes. This is a permanent operator mandate, not a style
   preference.
6. Vary sentence and paragraph length naturally. Fragments are allowed when
   they fit the brand voice.
7. Avoid mechanically balanced triads, identical bullet shapes, and repeated
   CTA syntax.
8. Repeat the natural product name instead of inventing elegant synonyms.
9. Admit real constraints when relevant. Do not manufacture flaws to sound human.
10. Replace generic adjectives with facts, not different generic adjectives.

Read [the AI-tell editorial rules](references/ai-tells.md) before the final pass.
These are heuristics and house rules, not evidence of AI authorship.

### 4. Fit the Meta fields

These are creative guidelines, not universal platform limits. Placements and
rendering can vary.

- **Primary text**: put the hook or proof in the opening line. Roughly 125
  characters often appear before expansion, but long primary text is valid.
- **Headline**: aim for about 40 characters or fewer. Make it concrete enough
  to work with any primary text in the set.
- **Description**: aim for roughly 30 to 50 characters. Use a supporting fact,
  term, or mechanism rather than a second headline.
- **Liquidity set**: default to 5 primary texts, 5 headlines, and 3 descriptions
  when preparing a launch-ready set. The whole pool goes into one flexible ad
  unit per media asset; it is never split into five ads.

All headlines and descriptions should pair truthfully with all primary texts
because Meta may mix them. Do not rely on a description to carry required
context.

### 5. Validate mechanically

Always run the workspace validator when a terminal is available. It is plain
Node.js (`node >= 20`) with no packages, no network, and no keys. The script
lives at `scripts/validate-copy.mjs` in the workspace root.

The validator accepts plain text for a single draft, or JSON for a full set.
For the full-set check, write the set to a temporary `copy.json` in exactly
this shape (for example under gitignored `logs/copy-validation.json` or the
system temp folder):

```json
{
  "bodies": ["primary text 1", "primary text 2", "primary text 3", "primary text 4", "primary text 5"],
  "titles": ["headline 1", "headline 2", "headline 3", "headline 4", "headline 5"],
  "descriptions": ["supporting line 1", "supporting line 2", "supporting line 3"]
}
```

`bodies` holds the primary texts, `titles` the headlines. Titles and
descriptions may also use the supported `{"text": "..."}` form, while bodies
must be strings. For a launch set, use 5/5/3. This JSON file is a validation
artifact only; the user-facing deliverable is the markdown handoff block below,
unless the user explicitly asks for JSON.

Run from the workspace root:

```bash
node scripts/validate-copy.mjs logs/copy-validation.json
node scripts/validate-copy.mjs logs/copy-validation.json --output json
node scripts/validate-copy.mjs draft.txt --field body
```

`--output json` includes `stats.copy_hash` (a `sha256:` digest of the canonical
JSON of the trimmed `bodies`, `titles`, and `descriptions` arrays in fixed
order, so multi-line copy cannot collide). Use it as the content hash that
binds approval to this exact copy set; the full product bundle (CTA,
destination, media, budget) is additionally bound by the strategy/preflight
`plan_digest` downstream.

Finding levels:

- `HARD`: deterministic contract failure, including an em dash, invalid JSON
  shape, empty value, or exact duplicate variant. Fix before handoff.
- `REVIEW`: heuristic editorial cue, lexical near-duplicate, unsupported-claim
  cue, or count/length guidance. Inspect in context.

Exit code `1` means hard findings exist. Review-only findings return `0`.
CLI or unreadable-input errors return `2`. A clean scan does not certify human
authorship or guarantee performance.

**Show every REVIEW finding to the user, never swallow it.** An exit code of
`0` is not a clean bill: the validator still prints review findings (near
duplicates, unsupported-claim cues, length guidance), and a set was once
handed off with those warnings hidden behind "validator passed". Copy each
review finding, verbatim or in a one-line paraphrase that keeps the flagged
text, into the Validation section of the handoff block together with what you
did about it (fixed, kept on purpose with a reason, or left for the user to
decide). The user approves the copy with those warnings in view.

**If no terminal is available in your session**, apply the full checklist in
[references/ai-tells.md](references/ai-tells.md) manually: scan every variant
for em dashes, exact duplicates, canned phrases, generic vocabulary, negative
parallelism, unsupported-claim cues, and length guidance. Then state plainly in
your handoff that the mechanical validator was not run and the checklist was
applied by hand.

### 6. Make the judgment pass

The scanner cannot reliably judge truth, voice, rhythm, semantic paraphrase, or
strategic fit. Read the set aloud and ask:

- Does the first line earn the second?
- Could this sentence describe ten unrelated offers?
- Is each claim traceable to a receipt?
- Would a real customer or operator use these exact words?
- Does each variant test a different reason to act?
- Does the CTA match the destination and creative?

## Output contract: handoff to the workspace workflow

The deliverable of this skill is a structured markdown block that `/meta-copy`
records in the strategy folder and that the OpenCode workflow consumes:

- `/meta-creative` uses the approved headline/primary text and never invents
  unapproved claims.
- `/meta-preflight` presents the exact copy and the existing `plan_digest`
  binds approval to the strategy, manifest, tracking config, and preflight.
- `/meta-create-paused` builds one flexible ad unit per media asset using
  `asset_feed_spec` (or repeated CLI body/title/description flags) with the
  full pool. It never splits the pool into five separate ads and never silently
  reduces it to one variant.

Three rules govern the block:

1. **One ad unit, not five ads.** The 5 primary texts, 5 headlines, and 3
   descriptions live inside ONE ad unit: one flexible creative per media asset,
   built with `asset_feed_spec`, so Meta rotates the variants within that
   single ad. Never five separate ads, one per primary text. If the connected
   Meta interface cannot build the flexible unit, the launcher blocks before
   creating anything and gives the user the choice; it does not quietly build
   a smaller set.
2. **Present the block verbatim and get explicit approval.** Show the user the
   complete handoff block exactly as written: every primary text, headline,
   description, the CTA type, the destination, and which media asset each
   pairs with. Do not summarize it, and do not treat "looks good", "get these
   built", or a timed-out approval form as approval of copy the user never saw
   in full. Ask a direct question ("Approve this copy set as shown?") and wait
   for a yes that refers to this exact block and version.
3. **Approval is bound to a content hash.** Compute and show the sha256 from
   the validator (`stats.copy_hash`). Any edit to any field afterwards, even
   fixing one word, produces a new version with a new hash that needs its own
   approval. When the copy is synced into `strategy.md`, any edit also changes
   the strategy text covered by the existing preflight `plan_digest`, so
   preflight approval is invalidated too. Finish all edits before asking, and
   after approval hand the block over unchanged.

Produce the block in exactly this shape:

```markdown
## Ad copy handoff

**Offer / destination:** [product and landing URL or destination]
**Call to action type:** [for example LEARN_MORE, SHOP_NOW, SIGN_UP]
**Media pairing:** [creative name(s) and image or video file(s) this pool attaches to]
**Ad structure:** one flexible ad unit per media asset carrying all 5 primary texts, 5 headlines, and 3 descriptions (asset_feed_spec), not separate ads
**Content hash (sha256):** [stats.copy_hash from the validator, or "not computed"]

### Primary texts
1. [primary text 1]
2. [primary text 2]
3. [primary text 3]
4. [primary text 4]
5. [primary text 5]

### Headlines
1. [headline 1]
2. [headline 2]
3. [headline 3]
4. [headline 4]
5. [headline 5]

### Descriptions
1. [description 1]
2. [description 2]
3. [description 3]

### Validation
Validator: [PASS / FAIL / not run, checklist applied manually]
Hard findings: [count, must be 0 at handoff]
Review findings: [count]
- [each review finding, with the flagged text and your disposition]

### Claims to verify
- [only when unverified claims remain; otherwise omit this section]

### Approval
Version: [1, 2, ... incremented on every edit]
Approved as shown: [pending / yes, with the user's words]
```

Keep unverified notes outside the copy itself. Only produce a `copy.json` file
as the deliverable when the user asks for JSON; otherwise JSON exists only as
the temporary validator input. When no strategy exists and the user just wants
copy, use the same labeled structure without the integration framing and save
the artifact under `marketing/copy/<slug>/copy-handoff.md`.

### Where the approved copy goes

- **Artifact:** write the approved block plus the claim ledger and validation
  output to `strategies/<strategy-id>/copy-handoff.md` when a
  strategy exists (otherwise `marketing/copy/<slug>/copy-handoff.md`).
- **Strategy sync (when a strategy exists):** after explicit approval, update
  the paired strategy creative(s) in the YAML handoff so the launch path uses
  this exact copy: `primary_text` = body 1, `headline` = headline 1,
  `description` = description 1, and add the optional `copy_pool` object with
  the full `bodies` (5), `titles` (5), and `descriptions` (3) arrays. Change no
  other strategy field. Re-run `node scripts/validate-strategy.mjs <strategy.md>`
  and report the result. The validator deterministically requires the sibling
  `copy-handoff.md` block to match the strategy `copy_pool` word-for-word, recomputes
  its content hash, and requires approval wording starting with `yes`; the
  preflight digest also includes `copy-handoff.md` when present. Any later edit
  increments the version, requires new approval, and invalidates any existing
  preflight approval/digest.
- **Downstream:** point to `/meta-creative` (assets), `/meta-tracking`, then
  `/meta-preflight`. Copy approval is not `scope: "create-paused"` approval and
  is never activation approval.

## Pitfalls

- Do not hand off a set with any HARD finding outstanding.
- Do not hide REVIEW findings behind "validator passed"; list them in the block.
- Do not hand off copy the user has not seen in full, and do not take a
  general "go ahead" as approval of a block that was never shown verbatim.
- Do not edit approved copy on the way to the strategy or launcher; any change
  is a new version that needs a new approval.
- Do not describe the set as five ads. It is one flexible ad unit per media
  asset with the whole pool inside it.
- Do not "fix" a flagged generic word by swapping in a synonym; add a receipt.
- Do not invent testimonials, statistics, deadlines, or scarcity.
- Do not report or imply performance numbers that no MCP tool or user provided.
- Do not let five variants make the same argument in different words.
- Do not read `.env` files, print tokens, or copy private account data into the
  copy or handoff artifact.

## Rewrite examples

Illustrative facts below are placeholders, not claims to reuse.

Generic:

> Unlock a seamless way to transform your workflow and achieve powerful results.

Specific:

> Thursday's report took 47 minutes because three CSV exports broke. This tool
> pulls the same fields into one sheet, then flags the rows that failed.

Paraphrase set:

> Build reports faster.
>
> Create reports in less time.
>
> Speed up every report.

Angle set:

> The 47-minute export failure, told as an operator story.
>
> A side-by-side count of the old and new steps.
>
> The security reviewer's objection, answered with the actual data flow.
