# OpenCode Meta Ads Workspace

## Purpose

This workspace is an OpenCode-compatible Meta advertising operating system adapted from the upstream `bosar-academy` nine-component Meta Ads bundle. It runs the workflow in gates:

```text
Clone -> Pre-setup (one Meta ad account) -> Business context -> Competitor research -> Funnel teardown -> Strategy
        -> Ad copy (human-ad-copy, optional) -> Video pre-production (scripting-and-storyboarding, optional)
        -> Creative assets (meta-ad-creative + nano-banana-image-ad / chatgpt-image-ad) + Tracking readiness
        -> Paused campaign preflight -> Separate activation approval -> Measurement and reporting
```

## First-run setup after cloning

Each cloned workspace is permanently scoped to **one Meta ad account**. Copy `.env.example` to a local, gitignored `.env` when you need local credentials, then open OpenCode in the cloned workspace root and paste the prompt from `templates/pre-setup-prompt.md`. Answer its question gates; it will:

- normalize and save the confirmed account ID as `META_ADS_ACCOUNT_ID` through `node scripts/workspace-account.mjs set <id>`;
- create only missing workspace scaffold and preserve existing files and business facts;
- optionally draft `tracking/tracking-config.md` and route to `/meta-context`;
- verify the account read-only only if a Meta MCP/CLI connection is already available. Otherwise it reports `unverified` and makes no live calls.

The helper resolves the non-secret account ID from the process environment or `.env` without exposing other values; never read `.env` directly in agent workflows:

```bash
node scripts/workspace-account.mjs read
node scripts/workspace-account.mjs normalize 123456789
node scripts/workspace-account.mjs set 123456789
```

It refuses to replace a different configured account. To work with another Meta ad account, clone a fresh workspace. A missing or conflicting account is a stop condition for tracking, strategy, audit, reporting, performance, preflight, creation, activation, and retirement.

## Read first

- `docs/IMPLEMENTATION_SPEC.md` — complete implementation specification and acceptance criteria.
- `docs/HUMAN-AD-COPY-ADAPTATION.md` — how the upstream `human-ad-copy` skill maps to this OpenCode workspace.
- `docs/SCRIPTING-AND-STORYBOARDING-ADAPTATION.md` — how the upstream `scripting-and-storyboarding` skill maps to this OpenCode workspace.
- `docs/NANO-BANANA-IMAGE-AD-ADAPTATION.md` — how the upstream `nano-banana-image-ad` skill and prompt library map to this OpenCode workspace.
- `docs/CHATGPT-IMAGE-AD-ADAPTATION.md` — how the upstream `chatgpt-image-ad` (gpt-image-2) skill maps to this OpenCode workspace, the source-repo finding, and the MuAPI hosted MCP migration/connection status.
- `docs/META-AD-LAUNCHER-ADAPTATION.md` — how the upstream `meta-ad-launcher` skill maps to `meta-campaigns`, the create/activate/retire commands, the run ledger, and the rebuild-fields reference.
- `docs/META-PERFORMANCE-LOOP-ADAPTATION.md` — how the upstream `meta-performance-loop` skill maps to `/meta-performance`, the private report template, the report validator, and `meta-performance-reviewer`.
- `docs/DASHBOARD-READINESS.md` — why the upstream dashboard is blocked from deployment until secured.
- `docs/UPSTREAM-REVISIONS.json` — pinned upstream commits.

## Commands

| Command | Skill | Purpose |
|---|---|---|
| `/meta-system` | `meta-system` | Run the phase-gated workflow from start to finish |
| `/meta-context` | `meta-business-context` | Interview the business and fill `context/*.md` |
| `/meta-research` | `meta-competitor-discovery` | Discover and rank Meta Ad Library competitors |
| `/meta-funnel` | `meta-funnel-spy` | Produce a sourced seven-section funnel teardown |
| `/meta-strategy` | `meta-ad-strategy` | Build a campaign brief and YAML handoff |
| `/meta-copy` | `human-ad-copy` | Write/revise, validate, and approve a 5/5/3 Meta copy pool; sync into the strategy handoff |
| `/meta-script` | `scripting-and-storyboarding` | Script and storyboard a video idea or strategy video creative into a validated SCENE pre-production plan under `marketing/scripts/<plan-slug>/` |
| `/meta-creative` | `meta-ad-creative` + `nano-banana-image-ad` / `chatgpt-image-ad` | Plan and produce static creative assets; Nano Banana (photoreal/lifestyle) and ChatGPT Image 2 / gpt-image-2 (typography/UI) prompt rewrite, cost/billing gate, reference upload, polling, visual QA, and manifest |
| `/meta-tracking` | `meta-tracking-setup` | Configure pixel, events, conversions, and UTMs |
| `/meta-preflight` | `meta-campaigns` | Validate strategy, tracking, manifest, and preflight; present paused-creation preview with no writes |
| `/meta-ads` | `meta-campaigns` | Compatibility handoff alias for the `# READY FOR /meta-ads HANDOFF` block; routes to preflight and gated write commands |
| `/meta-create-paused` | `meta-campaigns` | Create approved objects in `PAUSED` state only after validated approval and preview, copy approval gate, backend capability check, and run ledger |
| `/meta-activate` | `meta-campaigns` | Activate only exact approved object IDs with a separate `scope: "activate"` approval and read-back verification |
| `/meta-retire` | `meta-campaigns` | Retire/clean up run-owned ads, creatives, and uploaded media after explicit per-ID confirmation; never touches pre-existing objects |
| `/meta-report` | `meta-report` | Read-only performance report and recommendations |
| `/meta-performance` | `meta-performance-loop` | Read-only on-demand performance check: auth-first pull, goal-judged winners/losers, private report under `reports/meta-performance/`, validator, reviewer, and 2 to 4 unexecuted recommendations |
| `/meta-audit` | `meta-account-audit` | Optional read-only 90-day account audit with creative coverage and data gaps; private report under `reports/meta-account-audit/` |

## Local checks

```bash
npm test
node scripts/validate-copy.mjs --help
node scripts/validate-production-plan.mjs templates/production-plan-example.md
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-performance-report.mjs templates/performance-check.example.md
node scripts/validate-opencode.mjs
node scripts/workspace-account.mjs --help
node scripts/meta-audit-coverage.mjs --requested 10 --returned 9 --missing 0 --inaccessible 1
node scripts/competitor-discovery.mjs --help
```

The copy skill is adapted from `human-ad-copy` in `mrpaidsocial/hermes-ad-agent` (MIT); its references and license live under `.opencode/skills/human-ad-copy/`.

Both the Nano Banana image-ad skill (with its shared prompt library) and the typography/UI sibling `chatgpt-image-ad` are adapted from `mrpaidsocial/hermes-ad-agent` (MIT). They live under `.opencode/skills/nano-banana-image-ad/` and `.opencode/skills/chatgpt-image-ad/` with the read-only creative reviewer at `.opencode/agents/meta-creative-reviewer.md`. Both run on the **MuAPI hosted MCP server** (`muapi`, `https://api.muapi.ai/mcp`, tools `muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`, `search_models`). `opencode.json` configures it with `oauth: false` and header `Authorization: Bearer {env:MUAPI_API_KEY}`; no local CLI or package installation is required for the hosted HTTP server. `opencode mcp list` can show `muapi connected` while tool calls return `-32001 Missing credentials` until `MUAPI_API_KEY` is set in the environment where OpenCode runs. Nano Banana defaults to `nano-banana-2` for text-to-image and `nano-banana-2-edit` for a single-reference edit; hosted `muapi_image_edit` exposes one `image_url` reference per call for both skills. Without a connected/authenticated approved adapter in the live session, `/meta-creative` stays planning-only.

The scripting-and-storyboarding skill is adapted from `scripting-and-storyboarding` in `social-media-skills/skills` (MIT); it lives under `.opencode/skills/scripting-and-storyboarding/` with the read-only reviewer at `.opencode/agents/meta-script-reviewer.md`, the command `/meta-script`, and the deterministic plan validator `scripts/validate-production-plan.mjs`. No new MCP server is required for this skill; the existing MCP configuration is unchanged. The plan is pre-production only: the human shoots/generates and judges; final video assets still go through `/meta-creative` manifest + human approval, `/meta-tracking`, `/meta-preflight`, `/meta-create-paused`, and separate `/meta-activate`. No WoopSocial/scheduling bridge exists here.

The campaign launch workflow (`meta-campaigns`, `/meta-create-paused`, `/meta-activate`, `/meta-retire`, the validated preflight `destination` block, and the launcher checks in `meta-reviewer`) is adapted from `meta-ad-launcher` and its `references/rebuild-fields.md` in `mrpaidsocial/hermes-ad-agent` (MIT). It adds live backend capability discovery (connected `meta-ads` MCP or official `meta` CLI only), existing/mirror/new destination handling bound into `plan_digest` with a verified reference contract, a verbatim copy approval gate hashed in a gitignored `ad-runs/<run>/copy-pool.txt`, a durable run ledger `ad-runs/<run>/ledger.json`, media/video cover rules, one flexible 5/5/3 creative per asset, read-back assertions, and run-owned retirement. The existing strategy/preflight validators, `plan_digest` approval, and no-direct-Graph-API rule remain the source of truth. See `docs/META-AD-LAUNCHER-ADAPTATION.md`.

The on-demand performance check (`meta-performance-loop`, `/meta-performance`, `templates/performance-check.md`, `scripts/validate-performance-report.mjs`, and the read-only `meta-performance-reviewer` subagent) is adapted from `meta-performance-loop` in `mrpaidsocial/hermes-ad-agent` (MIT). It reads only through the connected `meta-ads` MCP or official `meta` CLI, runs the auth/account check before data, judges tool-returned metrics against a user-stated target or the active strategy's `kill_thresholds`/`scale_thresholds`, writes private reports under gitignored `reports/meta-performance/`, and keeps every recommendation unexecuted and mapped to existing workspace workflows. Weekly reporting remains `meta-report` / `/meta-report`; the 90-day baseline remains `meta-account-audit` / `/meta-audit`. See `docs/META-PERFORMANCE-LOOP-ADAPTATION.md`.

## Environment

Copy `.env.example` only as a template for local credentials; never commit real secrets. It lists `META_ADS_ACCOUNT_ID` (non-secret single-account selector; placeholder only in the example), `META_ADS_ACCESS_TOKEN` (Meta MCP/tracking), `MUAPI_API_KEY` (MuAPI MCP bearer header for both image skills; create it at muapi.ai/dashboard or muapi.ai/access-keys and set it in the environment where OpenCode runs), optional `GEMINI_API_KEY` (direct Gemini adapter), and Meta app values as needed. Competitor discovery uses the `meta-ads-library` MCP server configured in `opencode.json`; it compiles collected MCP evidence offline and needs no Apify token. The existing Meta MCP configuration is preserved. MuAPI is the only remote image-generation MCP server configured; it uses the env bearer header above and needs no OAuth sign-in. Live provider access is not required for local validation and is never exercised by tests.

## Dashboard

The upstream `meta-ads-dashboard` is not included or deployed here. Its auth/data issues remain a deployment blocker documented in `docs/DASHBOARD-READINESS.md`; use `/meta-report` locally until those gates are fixed.
