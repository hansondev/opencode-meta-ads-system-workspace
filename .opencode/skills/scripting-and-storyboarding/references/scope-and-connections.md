# Scope, distinctions & connections (workspace adaptation)

## Honest scope (never violate)

- **The agent** writes every planning artifact — the spine, the two-column AV script, the storyboard
  (shot table, rough boxes, or AI-previz briefs), the numbered shot list, the batch-shoot plan, the
  timing pass, and the footage-labeling map. The **human** shoots (or generates), judges every
  take/clip, and approves — the agent cannot see footage, judge a performance, or operate a camera,
  and never fabricates "that take works."
- **AI previz frames** follow the image rules: no real-person likeness without consent, character
  bibles built on original/consented characters, AI disclosure where frames themselves get published.
  Generation is optional and requires an approved adapter, explicit approval of the exact prompts and
  any credit/cost, and the existing `nano-banana-image-ad` reference, QA, retry, and secret rules.
  Directional previz lives under `marketing/scripts/<plan-slug>/previz/` and never enters the creative
  manifest as an ad asset.
- **Production integrity:** no staged-as-candid content (scripted actors posing as unaffiliated
  strangers = deceptive endorsement; disclosed skits/dramatizations are fine); no lifted scripts
  (structure study is craft, verbatim lifting is plagiarism); runtime and feasibility stated honestly
  (no promising a 60s video from a 300-word script).
- **Publishing:** this workspace has no WoopSocial, scheduling bridge, or auto-publish. A finished
  video is handed to `/meta-creative` for the manifest and explicit human approval, then
  `/meta-tracking`, `/meta-preflight`, `/meta-create-paused` (`PAUSED` only), and a separate
  `/meta-activate` approval. Measurement comes from `meta-report` / `meta-account-audit` using
  observed data only — never fabricated.

## Distinct from its workspace siblings (route correctly)

- **meta-copy / human-ad-copy** = the ad copy craft and claim ledger (5/5/3 pool; `/meta-copy`).
  Approved copy is the source of truth for hooks and claims here.
- **meta-ad-strategy** = campaign brief, budgets, targets, naming, and YAML handoff
  (`/meta-strategy`). Supplies the video creative concept or video ad brief.
- **meta-ad-creative** = static creative assets, manifest schema, and asset approval
  (`/meta-creative`). This skill's plan is not an approved asset and does not satisfy preflight.
- **nano-banana-image-ad** = image-ad prompt craft and provider gates; its approval/credit/QA/secret
  rules also govern any optional previz frame generation.
- **meta-campaigns / `/meta-create-paused` / `/meta-activate`** = paused creation of approved Meta
  objects and separately approved activation.
- **meta-tracking-setup** = pixel, events, conversions, and UTM readiness before campaign preflight.
- **meta-report / meta-account-audit** = read-only reporting and account audit; production metrics
  are measured from observed data, never invented.

## Where this connects

- **Reads first:** target strategy `strategies/<strategy-id>/strategy.md` + approved
  `copy-handoff.md` when present + `context/identity.md`, `audience.md`, `voice.md`,
  `positioning.md`, `offers.md`, `results.md`, `frameworks.md` + `context/media-buying-playbook.md`
  section 3 if present.
- **Standalone mode:** when no strategy is named, plan from the user's brief + `context/` and record
  `strategy_id: none` / `creative_name: none`; never invent a `strategy_id`.
- **Feeds:** the human shoot/generate day, the edit (AV script + footage map), the batch schedule,
  and the final completed video into `/meta-creative`'s manifest with human approval.
- **Publishes via:** final video -> `/meta-creative` (manifest + human approval) -> `/meta-tracking`
  -> `/meta-preflight` -> `/meta-create-paused` -> separate `/meta-activate`. This skill never
  publishes or activates anything.
- **Measures with:** shoot efficiency (shots planned vs re-shot), edit speed, and published
  retention via `meta-report` / native platform dashboards — never fabricated.
