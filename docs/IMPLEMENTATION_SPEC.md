# OpenCode Meta Ads System — Implementation Specification

**Version:** 1.0  
**Date:** 2026-12-24  
**Upstream source:** `https://github.com/bosar-academy/cc-meta-ads-system`  
**Status:** Implemented in this workspace; live-provider operations require credentials and explicit approval.

## 1. Goal

Build a business-safe, phase-gated Meta advertising operating system for OpenCode. It preserves the research-to-strategy-to-creative-to-campaign-to-reporting workflow of the nine upstream components while adapting them to OpenCode and Windows, replacing prompt-only safeguards with testable local checks.

## 2. Upstream baseline

The upstream "9 components" comprise eight functional components plus the master installer:

| # | Component | Upstream repository | OpenCode implementation |
|---|---|---|---|
| 1 | Business Context Setup | `bosar-academy/cc-business-context` | `context/*.md` + `meta-business-context` skill |
| 2 | Competitor Discovery | `bosar-academy/cc-competitor-discovery` | `scripts/competitor-discovery.mjs` + `meta-competitor-discovery` skill |
| 3 | Funnel Spy | `bosar-academy/cc-funnel-spy` | `meta-funnel-spy` skill + teardown template |
| 4 | Ad Strategy | `bosar-academy/cc-ad-strategy` | `meta-ad-strategy` skill + strategy validator |
| 5 | Nano Banana | `bosar-academy/cc-nano-banana` | `meta-ad-creative` skill + creative manifest |
| 6 | Tracking Setup | `bosar-academy/cc-meta-tracking-setup` | `meta-tracking-setup` skill + tracking template |
| 7 | Meta Ads | `bosar-academy/cc-meta-ads` | `meta-campaigns` skill + campaign preflight gate |
| 8 | Analytics Dashboard | `bosar-academy/meta-ads-dashboard` | `meta-report` skill + reporting contract |
| 9 | Master Install | `bosar-academy/cc-meta-ads-system` | `.opencode/commands/meta-system.md` + these docs |

Pinned upstream revisions are recorded in `docs/UPSTREAM-REVISIONS.json`.

An additional copy capability is adapted from `mrpaidsocial/hermes-ad-agent` (`skills/human-ad-copy`, MIT): it replaces the upstream Hermes `BRAND.md`/Python-setup assumptions with this workspace's `context/`, strategy artifacts, OpenCode command `/meta-copy`, Node validator `scripts/validate-copy.mjs`, and read-only subagent `meta-copy-reviewer`.

An additional image-generation capability is adapted from the same repo (`skills/nano-banana-image-ad` plus `skills/image-ad-clone/references/prompt-library.md`, MIT): `.opencode/skills/nano-banana-image-ad/` supplies Nano Banana prompt craft, the three always-on safety suffixes, single-reference upload flow, cost/billing gating, polling, visual QA, and retry discipline; it is invoked by `meta-ad-creative` / `/meta-creative`, writes the existing creative manifest under `assets/creatives/<strategy-id>/`, logs non-secret cost/usage evidence to `logs/creative-usage.jsonl`, and is reviewed by read-only `meta-creative-reviewer`. It runs on the optional MuAPI hosted MCP server (`muapi`, `https://api.muapi.ai/mcp`, `oauth: false`, header `Authorization: Bearer {env:MUAPI_API_KEY}`), using `muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`, and `search_models`, with defaults `nano-banana-2` (text-to-image) and `nano-banana-2-edit` (single-reference edit). Without a connected/authenticated adapter and an approved call list the workflow stays planning-only. See `docs/NANO-BANANA-IMAGE-AD-ADAPTATION.md`.

A second image-generation capability is adapted from `skills/chatgpt-image-ad` in the same `mrpaidsocial/hermes-ad-agent` repo (MIT, commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`): `.opencode/skills/chatgpt-image-ad/` supplies gpt-image-2 (ChatGPT Image 2) prompt craft for typography-heavy and UI-mimicry ads, the same three always-on safety suffixes, reference-image upload via MuAPI hosted MCP (`muapi_upload_image` + single `image_url` in `muapi_image_edit`), cost/billing gating, `muapi_predict_result` polling, visual QA, and retry discipline; it is invoked by `meta-ad-creative` / `/meta-creative` for typography/UI concepts (sharing the read-only prompt library in `nano-banana-image-ad`), writes the same manifest under `assets/creatives/<strategy-id>/`, logs non-secret cost/usage data to `logs/creative-usage.jsonl`, and is reviewed by read-only `meta-creative-reviewer` with gpt-image-2 model checks. The skill's provider/tooling is migrated to the MuAPI hosted MCP server (`muapi`, `https://api.muapi.ai/mcp`, `oauth: false`, header `Authorization: Bearer {env:MUAPI_API_KEY}`); `opencode mcp list` shows `muapi connected` (initialize/tools-list work unauthenticated) while tool calls return `-32001 Missing credentials` until `MUAPI_API_KEY` is set in the OpenCode environment. Without that credential and an approved adapter the workflow stays planning-only. See `docs/CHATGPT-IMAGE-AD-ADAPTATION.md`.

An additional video pre-production capability is adapted from `skills/scripting-and-storyboarding` in `https://github.com/social-media-skills/skills` (MIT): `.opencode/skills/scripting-and-storyboarding/` supplies the SCENE framework (spine, two-column AV script, storyboard as decision document, numbered shot list regrouped by setup, paper edit), invoked by `/meta-script`; it writes `marketing/scripts/<plan-slug>/production-plan.md` using `templates/production-plan.template.md`, is validated by `scripts/validate-production-plan.mjs`, and is reviewed by read-only `meta-script-reviewer`. The plan is pre-production only: the human shoots/generates and judges; final video assets still enter `/meta-creative` manifest + human approval -> `/meta-tracking` -> `/meta-preflight` -> `/meta-create-paused` -> separate `/meta-activate`. No MCP server is added or required for this skill; the upstream WoopSocial/scheduling publishing bridge is not used. See `docs/SCRIPTING-AND-STORYBOARDING-ADAPTATION.md`.

An additional campaign-launch contract is adapted from `skills/meta-ad-launcher` and its `references/rebuild-fields.md` in the same `mrpaidsocial/hermes-ad-agent` repository (MIT): `.opencode/skills/meta-campaigns/` gains live backend capability discovery (connected `meta-ads` MCP or official `meta` CLI only; no direct Graph API token path), existing/mirror/new destination handling with a read-only reference contract, a verbatim copy approval gate hashed in the gitignored `ad-runs/<run>/copy-pool.txt`, a durable run ledger `ad-runs/<run>/ledger.json` (`templates/launch-ledger.example.json`), media/video cover rules, one flexible 5/5/3 creative per media asset, verify-after-create assertions, separate activation, and run-owned retirement via `/meta-retire`. The existing strategy/preflight validators, `plan_digest` approval, and copy handoff remain the source of truth; Hermes setup-state, `BRAND.md`, `memory/accounts` snapshots, and direct Graph curl reads/writes are not imported. See `docs/META-AD-LAUNCHER-ADAPTATION.md`.

An additional on-demand performance-check capability is adapted from `skills/meta-performance-loop` in the same `mrpaidsocial/hermes-ad-agent` repository (MIT): `.opencode/skills/meta-performance-loop/` answers performance questions from the connected `meta-ads` MCP or official `meta` CLI only, runs the connection/account check before any data read, judges tool-returned metrics against a user-stated target or the active strategy's `kill_thresholds`/`scale_thresholds`, applies configured conversion semantics, and writes a private gitignored report `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` from `templates/performance-check.md`. The report is validated by `scripts/validate-performance-report.mjs` and reviewed by read-only `meta-performance-reviewer`; `/meta-performance` returns 2 to 4 unexecuted recommendations mapped to existing workspace workflows. Hermes cron, setup-state, `BRAND.md`, `memory/accounts` snapshots, direct Graph API paths, and provider credit rates are not imported. See `docs/META-PERFORMANCE-LOOP-ADAPTATION.md`.

## 3. Design principles

1. **Preserve the end-to-end operating loop.** Context → research → funnel → strategy → creative/readiness → paused campaign creation → activation → measurement.
2. **Human approval at external effects.** Paid API calls, tracked account changes, ad activation, and deployment each require separate explicit approval.
3. **Fail closed.** Validate strategy, tracking readiness, budget, assets, account identity, and approval before creating or activating anything.
4. **Secrets never enter prompts, source, logs, or chat.** Use local environment variables or platform secret storage.
5. **Keep evidence attached to claims.** Research and funnel outputs carry source URLs, observation dates, confidence, and unknown fields.
6. **No invented performance claims.** Long-running competitor ads are a research signal, not proof of profitability or conversions.
7. **OpenCode-native.** Skills live in `.opencode/skills/`, commands in `.opencode/commands/`, agents in `.opencode/agents/`, and persistent context is routed through `AGENTS.md`.
8. **Windows-first and portable.** Node.js scripts run with built-in `fetch`; shell examples use cross-platform syntax.
9. **Do not deploy insecure upstream code unchanged.** The upstream dashboard's client-side password gate and unauthenticated API routes are a release blocker.
10. **Separate provider adapters from workflow contracts.** Existing connected Meta tools are adapters, not assumed equivalents of upstream CLI/SDK calls.

## 4. Workspace architecture

```text
AGENTS.md                                  Project router, business context, safety rules
opencode.json                              Existing OpenCode MCP configuration (preserved)
docs/IMPLEMENTATION_SPEC.md                This specification
docs/UPSTREAM-REVISIONS.json               Pinned upstream commits
context/                                   Business truth files (eight upstream categories)
research/competitors/                      Discovery outputs by label/date
research/funnels/                          Funnel teardown reports
strategies/                      Strategy docs, YAML handoff blocks, and approved copy-handoff artifacts
marketing/copy/                            Copy-only handoff artifacts when no strategy exists
marketing/scripts/                         Video pre-production plans (production-plan.md) and optional directional previz
assets/creatives/                          Generated and approved creative assets
tracking/                                  Non-secret tracking configuration and readiness
reports/                                   Weekly and ad hoc reports; private gitignored meta-account-audit/ and meta-performance/ subfolders
ad-runs/                                   Gitignored launch run folders (ledger, copy-pool, reference JSON)
logs/                                      Non-secret workflow and change logs
templates/                                 Shared templates, example contracts, and `pre-setup-prompt.md`
scripts/                                   Executable gates and adapter helpers
tests/                                     Node built-in test suite
.opencode/skills/                          OpenCode workflow skills
.opencode/commands/                        Slash command entry points
.opencode/agents/                          Read-only research and review subagents
```

## 5. Phase model and acceptance criteria

### Phase 0 — Foundation and safety contract

- Preserve existing workspace files and `opencode.json`.
- Pin upstream revisions and avoid running upstream installers verbatim.
- Define permission boundaries: research/read-only, paid calls, paused writes, live mutations, deployment.
- Provide a secret policy excluding `.env` and credential files from commits/logs.
- Scope each cloned workspace permanently to one Meta ad account through `META_ADS_ACCOUNT_ID`, the question-gated `templates/pre-setup-prompt.md`, and the non-secret resolver `scripts/workspace-account.mjs`; stop on account conflicts instead of switching accounts.

**Acceptance:** `AGENTS.md` exists; upstream revisions are pinned; no secrets are present; existing MCP config is unchanged; the pre-setup prompt and account helper pass tests.

### Phase 1 — Business context

Create the eight context files: `identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md`.

**Acceptance:** each file exists with a template status; missing facts are marked `UNKNOWN`; downstream skills read the relevant files.

### Phase 2 — Competitor discovery

Adapt the upstream seed, keyword, and page-direct modes to the `meta-ads-library` MCP server, with an offline Node compiler that:
- calls `list_advertisers`, `search_ads`, `get_ad`, and `view_ad_creative` for active and historic ads, with explicit approval before any paid MCP backend call;
- records advertiser Page IDs, any explicitly returned ad account IDs, copy, headlines, CTA, destination links, public image URLs, and coverage signals (`count`, `total_available`, `has_more`);
- sanitizes output paths inside `research/competitors/`;
- writes outputs: `report.md`, `competitors.json`, `top-10-handoff.json`, `raw-ads.json`, `run-manifest.json`;
- provides pure functions for normalization, aggregation, and scoring that are tested without MCP or network calls;
- makes no Apify calls and requires no provider token; the agent writes `mcp-collected.json` evidence before compiling.

**Acceptance:** fixture tests validate normalization, scoring, outputs, sanitization, coverage reporting, and no-network safety. The default suite makes no MCP or live provider calls.

### Phase 3 — Funnel investigation

Produce a seven-section teardown using public sources only: architecture, offer ladder, positioning, tech stack inference, sales mechanics, founder/brand, and MODEL / DIFFERENTIATE / AVOID. Each claim is tagged `high`, `medium`, or `low` confidence with a citation; unknown steps stay unknown; never submit forms or enter sales pipelines.

**Acceptance:** teardown template includes all seven sections and a sourcing/confidence block; `meta-evidence-reviewer` checks claims and citations before handoff.

### Phase 4 — Strategy and YAML handoff

Require four inputs: business context, competitor research, funnel teardown (or explicit documented skip), and practitioner playbook. Strategy output includes targets before launch, budget in major units and API minor units, naming conventions, creative plan, tracking requirements, and the YAML handoff.

**Acceptance:** `validate-strategy.mjs` rejects malformed input, approves valid strategy docs, verifies integer minor-unit budgets and required kill thresholds; sample fixture passes.

### Phase 4b — Ad copy (optional, `human-ad-copy`)

Write, revise, validate, and approve a 5/5/3 Meta copy pool (5 primary texts, 5 headlines, 3 descriptions) with a claim ledger, 15 direct-response frameworks, a hard no-em-dash rule, and AI-tell screening via `scripts/validate-copy.mjs` (Node, zero dependencies). The handoff block is shown verbatim with every REVIEW finding and a sha256 content hash before explicit approval. Approved copy is saved to `strategies/<strategy-id>/copy-handoff.md` (or `marketing/copy/<slug>/copy-handoff.md`) and may be synced into the paired strategy creative's `primary_text`, `headline`, `description`, plus optional `copy_pool`; any edit changes the hash and the preflight `plan_digest`. Downstream, `meta-campaigns` builds one flexible ad unit per media asset with the full pool and never splits it into five ads.

**Acceptance:** validator tests cover HARD/REVIEW findings, exact duplicates, near-duplicates, shape/count checks, CLI exit codes, and deterministic copy hashing; strategy validator accepts valid 5/5/3 `copy_pool` and rejects wrong counts, unknown keys, scalar mismatch, and em dashes; `validate-opencode.mjs` enforces skill, command, and reviewer agent presence and permissions.

### Phase 4c — Video scripting and storyboarding (optional, `scripting-and-storyboarding`)

Turn a strategy video creative (or a standalone video idea) into a shootable, editable SCENE pre-production plan under `marketing/scripts/<plan-slug>/production-plan.md` using `templates/production-plan.template.md`: spine (one job, audience, format target, beat outline); two-column AV script with `[VO]`/`[Dialogue]`/`[SFX]`/`[Action]`/`[Music]` tags, written visuals, and no consecutive "me talking" visuals; cheapest sufficient storyboard fidelity (or recorded skip reason; AI-previz panel briefs stay directional); numbered shot list regrouped by setup with buffer takes and `vid<#>-shot<#>` footage labels; runtime math at 130–150 wpm plus pause allowance within target; and the table-read/stopwatch, logic, feasibility, honesty, and cut-on-paper checklist. The agent writes the plan; the human shoots/generates and judges every take. The plan is not an approved asset and does not satisfy creative preflight: the final video enters `/meta-creative` manifest + human approval -> `/meta-tracking` -> `/meta-preflight` -> `/meta-create-paused` -> separate `/meta-activate`. `/meta-script` invokes the skill, runs `scripts/validate-production-plan.mjs`, and dispatches read-only `meta-script-reviewer`. Optional previz frame generation requires an approved adapter and explicit prompt/cost approval under `nano-banana-image-ad` gates and stays under `marketing/scripts/<plan-slug>/previz/`, never in the creative manifest. No MCP server is required for this skill.

**Acceptance:** `templates/production-plan-example.md` passes `scripts/validate-production-plan.mjs`; tests cover runtime math, AV tags and consecutive "me talking" rule, storyboard skip reason, shot numbering and setup batch cross-checks, checklist honesty requirements, placeholder/secret rejection, CLI exit codes, and skill/reviewer adaptation guards; `validate-opencode.mjs` enforces the skill, command, and reviewer presence/permissions; no live provider calls run in tests; existing MCP config is unchanged.

### Phase 5 — Creative production

Use Nano Banana or an approved alternative adapter. Produce an asset manifest linking asset path, concept, dimension, status, source strategy, and approval. Generated assets remain `draft` until human review.

For Nano Banana, `meta-ad-creative` loads `nano-banana-image-ad` (adapted from `mrpaidsocial/hermes-ad-agent`, MIT; prompt library adapted from its `image-ad-clone` skill) to:
- check the 37-template prompt library and its per-model notes, then rewrite the prompt from `context/` + strategy facts without inventing claims;
- append the three always-on safety suffixes (no platform chrome, edge-safe central 84%, glyph/text fidelity);
- show the rewritten prompts for use/edit/start-over approval, then discover an approved adapter in the live session (the configured MuAPI MCP server exposing `muapi_image_generate` / `muapi_image_edit` / `muapi_upload_image` / `muapi_predict_result`, another image tool, or a named local adapter) and stay planning-only when none is available, authenticated, or approved;
- use `muapi_image_generate` for text-only generation (`nano-banana-2` default) or upload one workspace reference via `muapi_upload_image` (raw base64 without a `data:` prefix + filename) and pass the single hosted `image_url` to `muapi_image_edit` (`nano-banana-2-edit` default), since hosted `muapi_image_edit` exposes only one `image_url` string (never claim multi-reference), poll each `request_id` with `muapi_predict_result`, verify each downloaded file on disk, and visually QA every image;
- apply the cost/billing gate (user plan price → matching `logs/creative-usage.jsonl` actual cost/balance delta → current MuAPI model-page estimate with source/date → unknown-cost calibration of 1 with a user-stated USD exposure cap; retry allowance named up front), log any returned billing/cost/usage fields and any observed read-only `muapi_account_balance` delta to non-secret `logs/creative-usage.jsonl`, cap regenerations at 2 per variant, never resend the identical prompt, and keep `approval_status: "draft"` until the user reviews;
- dispatch read-only `meta-creative-reviewer` before human approval or preflight.

For typography-heavy or UI-mimicry concepts (dense small text, comparison tables, chat/comment threads, fake search results, iOS/Slack/ChatGPT-style UI, magazine mastheads, big-type hero statements), `meta-ad-creative` loads `chatgpt-image-ad` (adapted from `mrpaidsocial/hermes-ad-agent`, MIT) to:
- check the shared 37-template prompt library in `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` and its Model notes (proceed when gpt-image-2 is marked clean, strong, preferred, or acceptable, keeping any qualified caveat; route to `nano-banana-image-ad` when nano-banana is marked strong/preferred), compose from `references/prompting-guide.md`, and append the three always-on safety suffixes;
- use the MuAPI hosted MCP tools (`muapi_image_generate` for text-to-image, `muapi_image_edit` with a single `image_url` from `muapi_upload_image` for reference edits, `muapi_predict_result` for polling), lock the model to a live-schema gpt-image-2 entry (`gpt-image-2` / `gpt-image-2-text-to-image` / `gpt-image-2-image-to-image`), cap references at one on the hosted `muapi_image_edit` schema (raw REST GPT Image 2 accepts `images_list` up to 16 but the hosted MCP tool does not expose it), state BOTH columns' values explicitly for comparison-table/two-column prompts, and use GPT Image 2 ratios `auto`/`1:1`/`16:9`/`9:16`/`4:3`/`3:4` (no `4:5`/`2:3`; crop downstream);
- follow the same approval, cost/billing gate (report any returned billing/cost fields or balance delta, or documented model-page estimate with source/date; unknown-cost calibration of 1 with user cap), `muapi_upload_image` base64 upload (no `data:` prefix), `muapi_predict_result` polling, on-disk file verification, visual QA (garbled small text, wordmark drift, wrong element count, UI proportion drift, duplicated comparison columns), retry cap (2 per variant, revised prompt), non-secret usage log, manifest (`source.adapter: "muapi-mcp"`, exact gpt-image-2 model slug), draft approval, and `meta-creative-reviewer` gates as Nano Banana.

**Acceptance:** creative manifest fixture exists under `assets/creatives/<strategy-id>/manifest.json`; provider calls require credentials/adapter auth, a cost estimate when credits apply, and explicit approval; no claim that an image was generated without an actual file check; preflight rejects draft/rejected/planned/missing manifest assets; `.opencode/skills/nano-banana-image-ad/` (SKILL, prompting guide, prompt library, license), `.opencode/skills/chatgpt-image-ad/` (SKILL, prompting guide, license), and `.opencode/agents/meta-creative-reviewer.md` exist and are enforced by `validate-opencode.mjs`; `tests/nano-banana-skill.test.mjs` and `tests/chatgpt-image-ad-skill.test.mjs` check workspace adaptation, MuAPI tool wiring and limits, opencode.json MuAPI entry, routing, and safety suffixes. No live provider calls run in tests.

### Phase 6 — Tracking and readiness

Guide pixel, standard events, optional custom conversion, UTM scheme, and verification. Write `tracking/tracking-config.md` without secrets. CAPI is explicitly out of scope unless separately implemented.

**Acceptance:** tracking config records verification status, event names, conversion semantics, timezone/currency, attribution window, exact handoff keys, and "CAPI: not configured (out of scope)". Preflight validator rejects missing/unready/unverified tracking configs or values that disagree with the account/strategy.

### Phase 7 — Safe campaign creation and activation

Preflight validates:
- approved strategy YAML, explicit approval record, and SHA-256 plan digest binding the preflight, strategy, tracking config, and manifest;
- account, Page, pixel, landing URL, and currency consistent between account, strategy, and tracking config;
- strategy creative asset paths and approved creative manifest files exist, match each other and the preflight assets, and are workspace-contained;
- budgets are positive safe integers in minor units, and the sum of campaign daily budgets is within the aggregate daily cap;
- global kill/scale thresholds exist with metric and scale action fields and are copied into every normalized campaign plan;
- creative URLs include every required UTM and share the account landing URL base;
- status intent is `PAUSED`, `activate` is false, unknown top-level keys are rejected, and approval timestamps are not in the future;
- optional `destination` block is valid and bound into `plan_digest`: `mode` is `new` (no reference IDs or mirrored fields), `existing` (numeric `reference.campaign_id` + `reference.adset_id`, no mirrored fields), or `mirror` (numeric `reference.campaign_id` + `adset_id` + `ad_id`, optional non-empty `mirrored_fields` restricted to the allowlisted writable mirror fields; status/identity/budget keys rejected); unknown destination keys fail closed. Omitted `destination` means `new`.

Write actions are permitted only after explicit `scope: "create-paused"` approval and must be re-read to verify actual status. Activation requires a separate explicit `scope: "activate"` approval with matching object IDs through `/meta-activate`. No raw credentials in commands or logs.

The creation flow also follows the adapted launcher contract: live backend capability discovery (`meta-ads` MCP tools or official `meta` CLI only; no direct Graph API reads/writes), destination mode (existing/mirror/new) captured in the validated preflight `destination` block and/or approved strategy (bound into `plan_digest`; unreadable reference fields recorded as gaps), verbatim copy approval bound to a canonical `copy-pool.txt` sha256 in the gitignored run folder (one canonical pool per run), durable run ledger `ad-runs/<run>/ledger.json` written before the first mutation with immediate ID appends, media capability/upload rules (MCP public URLs only, local files via CLI, video ready/cover verification), one flexible 5/5/3 creative per media asset (stop-and-offer if the backend cannot build it), read-back verification (PAUSED, parents, flexible copy assertion, expected counts, mirror delta table), partial-failure reconciliation without blind retries, and explicit per-ID run-owned cleanup through `/meta-retire`.

**Acceptance:** unit tests cover valid preflight, stale/missing approval or digest, missing/unapproved asset/manifest, tracking readiness failure, currency/pixel/landing URL mismatch, aggregate over-budget, escaping asset paths, placeholder IDs/strategy values, UTM coverage, unknown activation keys, activation-without-approval failures, and destination block validation/digest binding. Adaptation tests cover launcher skill/reference presence, workspace-path/no-Hermes/no-direct-Graph guards, ledger template shape, `/meta-retire` wiring, and reviewer launcher checks.

### Phase 8 — Reporting and dashboard

Do not deploy the upstream dashboard as-is. Use `meta-report` for local read-only reporting and `meta-performance-loop` / `/meta-performance` for on-demand tagged performance questions (auth-before-data, goal-sourced winners/losers/watch/insufficient data, conversion semantics, private report under `reports/meta-performance/`, validator, and read-only reviewer). Require:
- server-side auth on every dashboard route if deployed;
- protection for refresh/cron/AI endpoints;
- pagination and error handling (no silent zero substitution);
- conversion semantics validation and currency/timezone alignment.

**Acceptance:** report template and readiness checklist exist; the performance-check template, example, validator, command, skill, and `meta-performance-reviewer` exist and pass tests; recommendations remain unexecuted with approval scope; dashboard deployment remains blocked until security review evidence exists.

### Phase 9 — OpenCode workflow surface

Provide skills for each functional phase, commands that invoke them, and read-only research/review subagents.

**Acceptance:** all `.opencode/skills/*/SKILL.md`, `.opencode/commands/*.md`, and `.opencode/agents/*.md` have valid frontmatter and required fields; skill/command mapping includes orchestrator and gated campaign commands (`meta-preflight`, `meta-create-paused`, `meta-activate`, `meta-retire`, plus `meta-ads` handoff alias); agent deny rules include read-only actions, subagent denial, external-directory denial, and `.env`/credential read denies; `scripts/validate-opencode.mjs` passes.

### Phase 10 — End-to-end validation

Run `npm test`, `node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets`, `node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json`, and `node scripts/validate-opencode.mjs`. Record results and gaps. Live Meta operations are explicitly out-of-scope until credentials and written approval are supplied.

## 6. Contracts

### 6.1 Competitor discovery manifest

`research/competitors/<label>/<date>-<mode>/run-manifest.json` records mode, country, timestamp, query terms/page IDs, provider actor, and output filenames. `top-10-handoff.json` is an array of ranked advertiser summaries with `page_id`, `page_name`, `max_days_active`, `ad_count`, `countries`, `link_domains`, and top hooks.

### 6.2 Strategy YAML handoff

The fenced YAML block after `# READY FOR /meta-ads HANDOFF` contains:

```yaml
strategy_id: 2026-12-24-example
currency: USD
campaigns:
  - name: LEADS_EXAMPLE-US_2026-12-24
    objective: OUTCOME_LEADS
    daily_budget_minor: 5000
    duration_days: 14
    optimization_goal: OFFSITE_CONVERSIONS
    promoted_object:
      custom_conversion_id: "123456789"
    ad_sets:
      - name: LEADS-EXAMPLE_..._TEST
        targeting:
          geo_locations: {countries: [US]}
          age_min: 25
          age_max: 55
        creatives:
          - name: EXAMPLE_STAT_V01
            format: static
            asset_path: ./assets/creatives/2026-12-24-example/example.png
            primary_text: "..."
            headline: "..."
            cta: LEARN_MORE
            link_url: "https://example.com/?utm_source=meta&utm_campaign=example&utm_content=example_stat_v01"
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

Notes: `minor` fields are positive safe integers in subunits of `currency` (cents for USD, as defined by the platform); amounts are checked against business approval, not assumed universal across currencies. Campaign/ad-set/creative names must be unique. Global `kill_thresholds` and `scale_thresholds` apply explicitly to every campaign and ad set; thresholds require `metric`, numeric values, and `action` on scale thresholds. `asset_path` must be workspace-relative inside `assets/creatives/<strategy_id>/` with no absolute path, `..`, or link escape. `required_utms` must include `source`, `campaign`, and `content`; every creative `link_url` must contain every required UTM. Promoted custom conversion IDs must match `tracking.custom_conversion_id`. Unresolved placeholders (`[...]`, `UNKNOWN`, `TO_RESOLVE_AT_LAUNCH`, `YOUR_*`, `TODO`) are rejected by the validator. A creative may optionally include `copy_pool` with exactly 5 `bodies`, 5 `titles`, and 3 `descriptions` (all non-empty strings, no em dashes); its scalar `primary_text`, `headline`, and `description` must equal the first item of each matching array. Scalar copy fields also reject em dashes.

### 6.3 Campaign preflight

Input JSON must include:

```json
{
  "approval": {
    "approved": true,
    "approved_by": "user",
    "approved_at": "2026-12-24T15:00:00Z",
    "scope": "create-paused",
    "plan_digest": "<sha256 expected digest>"
  },
  "account": {
    "ad_account_id": "act_123456789",
    "currency": "USD",
    "page_id": "123456789",
    "pixel_id": "1234567890",
    "landing_url": "https://example.com/",
    "timezone": "America/New_York"
  },
  "strategy_path": "templates/strategy-example.md",
  "tracking_config_path": "templates/tracking-config-example.md",
  "creative_manifest_path": "assets/creatives/2026-12-24-example/manifest.json",
  "max_daily_budget_minor": 10000,
  "assets": [
    {"name": "EXAMPLE_STAT_V01", "path": "assets/creatives/2026-12-24-example/example.png", "exists": true}
  ],
  "create_status": "PAUSED",
  "activate": false
}
```

Paths are workspace-relative; absolute paths and escapes are rejected. `max_daily_budget_minor` is the aggregate daily cap across all campaigns. Preflight validates the strategy (strict assets), validates the tracking config (`Status: ready`, verified, CAPI not configured statement, handoff values matching account/strategy including attribution window and conversion ID), validates the creative manifest (all strategy creatives `approved`, `exists: true`, verified file, matching paths), enforces exact asset name/path correspondence, checks currency/pixel/landing URL consistency, requires every required UTM on creative URLs, checks approval digest binding and non-future timestamp, whitelists keys, rejects credential-like secret patterns without echoing them, and returns a machine-readable plan with `allowed`, `errors`, `warnings`, normalized campaigns (including copied thresholds), and `plan_digest`. It does not call Meta.

### 6.4 Copy handoff

`human-ad-copy` / `/meta-copy` produces a markdown handoff block with: offer/destination, CTA type, media pairing (creative name + asset path), ad structure (one flexible ad unit per media asset via `asset_feed_spec`), content hash (`sha256:` from `validate-copy.mjs`), 5 primary texts, 5 headlines, 3 descriptions, validation status with every REVIEW finding and disposition, optional claims-to-verify, and approval version/wording. Approval must be explicit and tied to the exact block/hash; any edit creates a new version. The approved artifact path is `strategies/<strategy-id>/copy-handoff.md` (or `marketing/copy/<slug>/copy-handoff.md` in copy-only mode) using `templates/copy-handoff.template.md`. After approval, `/meta-copy` may sync the copy into paired strategy creative fields and `copy_pool`. When any creative carries `copy_pool`, the strategy validator requires the sibling `copy-handoff.md` to contain the matching 5/5/3 block, recomputed hash, and `Approved as shown: yes...` wording, and prevents drift between the artifact and strategy copy. The preflight digest also includes the sibling `copy-handoff.md` when present, so any handoff or strategy edit invalidates the digest until `/meta-preflight` is re-run and re-approved.

### 6.5 Approval records

Approval to create paused objects includes `scope: "create-paused"` and `plan_digest`, a SHA-256 digest of canonical preflight data excluding `approval` (including any `destination` block) plus strategy, tracking config, creative manifest, asset file contents, and sibling `copy-handoff.md` when present. Any change to those inputs, destination/mirror values, or asset bytes invalidates the approval. Activation requires a separate approval record `ad-runs/<run>/activation-approval.json` with `scope: "activate"`, exact matching `object_ids`, approver, timestamp, `run_key`, and `plan_digest`. The OpenCode operator must present the exact object summary and obtain confirmation before every live mutation. Optional `--max-approval-age-hours <n>` enforces a freshness window.

### 6.6 Video production plan

`marketing/scripts/<plan-slug>/production-plan.md` contains YAML frontmatter with `plan_id` (lowercase kebab-case slug), `title`, `strategy_id` (strategy slug or `none`), `creative_name` (strategy video creative name or `none`; must be `none` when `strategy_id` is `none`), `format_target`, `runtime_target_seconds` (positive integer), `spoken_word_count` (positive integer), `wpm_assumption` (130–150), `pause_allowance_seconds` (non-negative), `estimated_runtime_seconds`, and `total_estimated_runtime_seconds`; unknown keys fail closed. Six required sections follow:

1. **Spine (S):** non-empty `One job`, `Audience`, `Format target`, `Beat outline`.
2. **Two-Column AV Script (C):** table with AUDIO and VISUAL columns, at least 2 rows, non-empty cells, at least one production tag (`[VO]`, `[Dialogue]`, `[SFX]`, `[Action]`, `[Music]`) per row, and no two consecutive VISUAL cells that read "me talking".
3. **Storyboard (E):** `Fidelity` is shot table, stick figures, rough boxes, AI previz briefs, or skipped; a skipped board requires a `Why skipped` reason; otherwise at least 2 table rows or `Panel N` blocks.
4. **Shot List & Batch Plan (N):** table with Shot #, Beat, On screen, Camera, Setup, Audio pairing columns; sequential unique shot numbers 1..N; at least 2 shots; a `### Batch-shoot regroup (by setup)` table listing every setup and every shot # from the shot list (no unknown setups/shots); and `vid<#>-shot<#>` footage labeling.
5. **Edit on Paper (E):** checked checklist items Table read / stopwatch pass, Logic pass, Feasibility pass, Honesty pass, and Cut on paper, each with real details after `:`; Honesty pass states no staged-as-candid, no lifted scripts, and honest feasibility.
6. **Handoff & Scope:** non-empty `Agent writes`, `Human owns`, `Publishes via`, and `Next handoff` fields.

The validator checks runtime math (`spoken_word_count / wpm_assumption * 60` matches `estimated_runtime_seconds` within 0.6s; `estimated_runtime_seconds + pause_allowance_seconds` matches `total_estimated_runtime_seconds` within 0.2s; the total does not exceed `runtime_target_seconds`), rejects placeholder tokens (`UNKNOWN`, `TODO`, `TBD`, `PLACEHOLDER`, `TO_RESOLVE_AT_LAUNCH`, `YOUR_*`, bracketed field placeholders), and rejects credential-like secret material without echoing it. Output via CLI is exit 0 pass, 1 validation failure, 2 input/usage error, with optional `--json`. The validator checks structure and math only; `meta-script-reviewer` reviews craft, grounding, production integrity, and scope. The plan is not an approved ad asset, not campaign preflight, and not activation approval; the agent never claims to have shot, judged, edited, published, or generated anything without verification.

### 6.7 Launcher run ledger and copy-pool hash

Every paused-creation run owns a gitignored folder `ad-runs/<YYYY-MM-DD>-<slug>/`. Before the first upload or create mutation, the agent writes `ledger.json` from `templates/launch-ledger.example.json` with `schema_version`, `run_key`, `workspace_root`, `backend`, `creative_backend`, `ad_account`, `preflight_path`, `plan_digest`, `plan` (destination path, campaign/ad set, media assets, `variants_per_creative`, `expected_creatives`, `expected_ads`, reference IDs), `plan_approval`, `copy_handoff_path`, `copy_handoff_version`, `copy_pool_hash`, `copy_approval`, `objects`, and `events`. Every returned Meta ID is appended immediately and marked `verified` only after read-back; the final assertion records non-deleted ads and run-owned creatives; completion writes `completed_at`; retirement writes `retired_at` and updated assertion. The canonical verbatim copy pool is written to `copy-pool.txt` in the same run folder and hashed (`sha256`) for the copy approval gate; any edit invalidates approval and the preflight digest. A duplicate identical request scans existing ledgers by account, copy hash, media labels, and destination to resume rather than duplicate. The ledger never replaces preflight approval or `plan_digest`.

### 6.8 Performance check report and validator

`meta-performance-loop` / `/meta-performance` writes a private report to `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` using `templates/performance-check.md` (fixture `templates/performance-check.example.md`). The report records: account name and ID, backend (`MCP` | `CLI`), tools/commands used, window with inclusive dates and account timezone, currency, attribution window, configured conversion with exact action type, goal source (user-stated target with wording or active strategy path plus `kill_thresholds`/`scale_thresholds`), optional dated baseline, collection timestamp (UTC), and report path; an Auth and Source Reconciliation section (connection check PASS before data, account match by name and ID, page exhaustion, failures); Totals with verdict vs goals; Top and Bottom creatives tables with the numbers that earned the ranking; Notable; Data Quality and Caveats; 2 to 4 numbered Recommendations (Unexecuted Proposals) mapped to workspace workflows; Approval-Needed Next Actions stating "No action below has been executed" with target IDs when known and required scope; and Appendix — Queries and Evidence without secrets or raw payloads.

`scripts/validate-performance-report.mjs <report.md> [--json]` deterministically checks required sections, metadata labels, `Verdict vs goals` and `Spend` in Totals, connection-check presence in Auth, 2 to 4 numbered recommendations, the unexecuted-action statement, unresolved placeholders (`{{`, TODO, TBD, PLACEHOLDER, TO_RESOLVE_AT_LAUNCH, YOUR_*`), and credential-like content (access-token query values, Authorization Bearer values, Meta token literals, env secret assignments). Exit 0 = pass, 1 = validation failure, 2 = input/usage error. It cannot prove numbers came from Meta; `meta-performance-reviewer` reviews grounding from supplied query evidence and flags unsourced targets, zero-for-missing, conversion mismatches, threshold math errors, or approval-bypass wording.

Recommended-action mapping: winner iteration -> `/meta-creative` -> `/meta-copy` -> `/meta-preflight` -> `/meta-create-paused`; pause loser or shift budget -> separate exact-mutation approval with object IDs through the `meta-campaigns` gated mutation wording (no dedicated pause/budget command exists); delivery error fix -> `/meta-creative` / `/meta-copy` then `/meta-preflight` -> `/meta-create-paused`; baseline refresh -> `/meta-audit`; fuller weekly report -> `/meta-report`. Nothing is executed by `/meta-performance`.

## 7. OpenCode compatibility

- Skills: `.opencode/skills/<id>/SKILL.md` with `name` and `description`; supporting files live beside each skill relative to its directory.
- Commands: `.opencode/commands/<name>.md` with frontmatter `description`; use `$ARGUMENTS` only; commands are prompt templates, not automatic execution proof. `/meta-copy` runs the `human-ad-copy` skill and syncs only explicitly approved copy; `/meta-script` runs `scripting-and-storyboarding` and validates/reviews the production plan without approving assets or publishing; `/meta-creative` plus `nano-banana-image-ad` (Nano Banana execution via MuAPI hosted MCP, cost/billing gate, QA) and `chatgpt-image-ad` (gpt-image-2 typography/UI execution via MuAPI hosted MCP, cost/billing gate, QA) never generate without approval and an approved authenticated adapter; `/meta-preflight` performs no writes, `/meta-create-paused` performs only approved paused creation, `/meta-activate` requires a separate activation approval, `/meta-retire` requires explicit per-ID confirmation and cleans only run-owned objects, `/meta-performance` runs `meta-performance-loop` read-only and saves a private validated report under `reports/meta-performance/`, and `/meta-ads` is the handoff alias matching the YAML block heading.
- Agents: `.opencode/agents/<name>.md` with `mode: subagent` and OpenCode V2 `permissions` list; all agents effectively deny `edit`, `shell`, `subagent`, `external_directory`, `glob`, and `grep`, plus reads of `*.env`, `*.env.*`, credentials, `*.pem`, `*.key`; web-capable research allows fetch/search while reviewers (including `meta-copy-reviewer`, `meta-script-reviewer`, `meta-creative-reviewer`, and `meta-performance-reviewer`) deny web access.
- Context: `AGENTS.md` is the router; `CLAUDE.md` is not relied upon when `AGENTS.md` exists.
- Permissions: external mutations require explicit approval from the user; shell permissions remain user-controlled.

## 8. Non-goals and explicit gaps

- No server-side Conversions API implementation.
- No automatic campaign activation or spend scaling.
- No deployment of the upstream dashboard until its auth and data-integrity findings are fixed.
- No live Meta, MCP provider, Anthropic, Gemini, or Vercel calls in the default test suite.
- Live image providers are not required to use the workspace: `muapi` (`https://api.muapi.ai/mcp`, `oauth: false`, header `Authorization: Bearer {env:MUAPI_API_KEY}`, used by both image skills) can show `connected` while tool calls return `-32001 Missing credentials` until `MUAPI_API_KEY` is set in the OpenCode environment. Without a connected/authenticated approved adapter the image skills stay planning-only. Upstream `image-ad-clone` and video-generation skills remain outside this workspace; `chatgpt-image-ad` is adapted alongside `nano-banana-image-ad` with MuAPI hosted MCP tooling.
- No video-generation provider, video publishing bridge, WoopSocial integration, or scheduling bridge is added by the `scripting-and-storyboarding` adaptation; no new MCP server is configured or required. Production plans are planning artifacts only; final video assets still need a real human-supplied/generated file, manifest draft/approval, and preflight. Optional previz frames are directional and require an approved image adapter.
- No guarantee that upstream API-v25 quirks remain current; verify against Meta before live writes.
- The `meta-campaigns` launcher adaptation does not add a direct Graph API read/write/token path, Hermes setup-state or `BRAND.md`, or `memory/accounts` snapshots; those upstream pieces are intentionally omitted in favor of the workspace validators, MCP/CLI-only access, and gitignored `ad-runs/` run artifacts.
- The `meta-performance-loop` adaptation adds no Hermes cron/scheduler, setup-state, `BRAND.md`, `memory/accounts` file, direct Graph API read path, or provider credit rates. `/meta-performance` is on-demand and read-only; recurring reporting remains external scheduling plus `/meta-report`.
- No dedicated pause or budget-change command is added; pause/budget recommendations remain unexecuted and require separate exact-mutation approval with object IDs through the `meta-campaigns` gated mutation wording.
- `reports/meta-performance/` is gitignored/private by design, like `reports/meta-account-audit/`; versioned report sharing requires a separate privacy decision.
- Higgsfield video generation remains outside the included system.

## 9. Verification commands

```bash
npm test
node scripts/validate-copy.mjs --help
node scripts/validate-production-plan.mjs templates/production-plan-example.md
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-performance-report.mjs templates/performance-check.example.md
node scripts/validate-opencode.mjs
node scripts/competitor-discovery.mjs --help
```

## 10. Phase ownership and review

| Phase | Implementation owner | Independent review |
|---|---|---|
| 0, 9 | OpenCode orchestrator | compatibility reviewer |
| 1 | context agent | compatibility reviewer |
| 2 | research agent | data-quality reviewer |
| 3 | research agent | evidence reviewer |
| 4 | strategy agent | `meta-strategy-reviewer` |
| 4b | copy agent | `meta-copy-reviewer` |
| 4c | production-plan agent | `meta-script-reviewer` |
| 5 | creative agent | `meta-creative-reviewer` for creative manifest/prompt/cost gates; validator reviewer |
| 6, 7 | campaign safety agent | security reviewer |
| 8 | reporting agent (`meta-report` / `meta-performance-loop`) | security/data reviewer; `meta-performance-reviewer` for performance-check reports |
| 10 | integration checker | all reviewers |
