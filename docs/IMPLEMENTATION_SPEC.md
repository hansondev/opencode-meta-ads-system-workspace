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
marketing/strategies/                      Strategy docs and YAML handoff blocks
assets/creatives/                          Generated and approved creative assets
tracking/                                  Non-secret tracking configuration and readiness
reports/                                   Weekly and ad hoc reports
logs/                                      Non-secret workflow and change logs
templates/                                 Shared templates and example contracts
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

**Acceptance:** `AGENTS.md` exists; upstream revisions are pinned; no secrets are present; existing MCP config is unchanged.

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

### Phase 5 — Creative production

Use Nano Banana or an approved alternative adapter. Produce an asset manifest linking asset path, concept, dimension, status, source strategy, and approval. Generated assets remain `draft` until human review.

**Acceptance:** creative manifest fixture exists under `assets/creatives/<strategy-id>/manifest.json`; provider calls require credentials and approval; no claim that an image was generated without an actual file check; preflight rejects draft/rejected/planned/missing manifest assets.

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
- status intent is `PAUSED`, `activate` is false, unknown top-level keys are rejected, and approval timestamps are not in the future.

Write actions are permitted only after explicit `scope: "create-paused"` approval and must be re-read to verify actual status. Activation requires a separate explicit `scope: "activate"` approval with matching object IDs through `/meta-activate`. No raw credentials in commands or logs.

**Acceptance:** unit tests cover valid preflight, stale/missing approval or digest, missing/unapproved asset/manifest, tracking readiness failure, currency/pixel/landing URL mismatch, aggregate over-budget, escaping asset paths, placeholder IDs/strategy values, UTM coverage, unknown activation keys, and activation-without-approval failures.

### Phase 8 — Reporting and dashboard

Do not deploy the upstream dashboard as-is. Use `meta-report` for local read-only reporting first and require:
- server-side auth on every dashboard route if deployed;
- protection for refresh/cron/AI endpoints;
- pagination and error handling (no silent zero substitution);
- conversion semantics validation and currency/timezone alignment.

**Acceptance:** report template and readiness checklist exist; dashboard deployment remains blocked until security review evidence exists.

### Phase 9 — OpenCode workflow surface

Provide skills for each functional phase, commands that invoke them, and read-only research/review subagents.

**Acceptance:** all `.opencode/skills/*/SKILL.md`, `.opencode/commands/*.md`, and `.opencode/agents/*.md` have valid frontmatter and required fields; skill/command mapping includes orchestrator and gated campaign commands (`meta-preflight`, `meta-create-paused`, `meta-activate`, plus `meta-ads` handoff alias); agent deny rules include read-only actions, subagent denial, external-directory denial, and `.env`/credential read denies; `scripts/validate-opencode.mjs` passes.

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

Notes: `minor` fields are positive safe integers in subunits of `currency` (cents for USD, as defined by the platform); amounts are checked against business approval, not assumed universal across currencies. Campaign/ad-set/creative names must be unique. Global `kill_thresholds` and `scale_thresholds` apply explicitly to every campaign and ad set; thresholds require `metric`, numeric values, and `action` on scale thresholds. `asset_path` must be workspace-relative inside `assets/creatives/<strategy_id>/` with no absolute path, `..`, or link escape. `required_utms` must include `source`, `campaign`, and `content`; every creative `link_url` must contain every required UTM. Promoted custom conversion IDs must match `tracking.custom_conversion_id`. Unresolved placeholders (`[...]`, `UNKNOWN`, `TO_RESOLVE_AT_LAUNCH`, `YOUR_*`, `TODO`) are rejected by the validator.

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

### 6.4 Approval records

Approval to create paused objects includes `scope: "create-paused"` and `plan_digest`, a SHA-256 digest of canonical preflight data excluding `approval` plus strategy, tracking config, creative manifest, and asset file contents. Any change to those inputs or asset bytes invalidates the approval. Activation requires a separate approval with `scope: "activate"` and matching object IDs. The OpenCode operator must present the exact object summary and obtain confirmation before every live mutation. Optional `--max-approval-age-hours <n>` enforces a freshness window.

## 7. OpenCode compatibility

- Skills: `.opencode/skills/<id>/SKILL.md` with `name` and `description`; supporting files live beside each skill relative to its directory.
- Commands: `.opencode/commands/<name>.md` with frontmatter `description`; use `$ARGUMENTS` only; commands are prompt templates, not automatic execution proof. `/meta-preflight` performs no writes, `/meta-create-paused` performs only approved paused creation, `/meta-activate` requires a separate activation approval, and `/meta-ads` is the handoff alias matching the YAML block heading.
- Agents: `.opencode/agents/<name>.md` with `mode: subagent` and OpenCode V2 `permissions` list; all agents effectively deny `edit`, `shell`, `subagent`, `external_directory`, `glob`, and `grep`, plus reads of `*.env`, `*.env.*`, credentials, `*.pem`, `*.key`; web-capable research allows fetch/search while reviewers deny web access.
- Context: `AGENTS.md` is the router; `CLAUDE.md` is not relied upon when `AGENTS.md` exists.
- Permissions: external mutations require explicit approval from the user; shell permissions remain user-controlled.

## 8. Non-goals and explicit gaps

- No server-side Conversions API implementation.
- No automatic campaign activation or spend scaling.
- No deployment of the upstream dashboard until its auth and data-integrity findings are fixed.
- No live Meta, MCP provider, Anthropic, Gemini, or Vercel calls in the default test suite.
- No guarantee that upstream API-v25 quirks remain current; verify against Meta before live writes.
- Higgsfield video generation remains outside the included system.

## 9. Verification commands

```bash
npm test
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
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
| 4, 5 | strategy/creative agent | validator reviewer |
| 6, 7 | campaign safety agent | security reviewer |
| 8 | reporting agent | security/data reviewer |
| 10 | integration checker | all reviewers |
