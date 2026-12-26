# OpenCode Meta Ads System — Project Instructions

## Workspace

This is an OpenCode Meta Ads operating workspace adapted from the `bosar-academy/cc-meta-ads-system` bundle. Full design, contracts, and acceptance criteria are in `docs/IMPLEMENTATION_SPEC.md`.

## Workspace account scope

Each cloned workspace is permanently scoped to one Meta ad account. Run the pre-setup flow from `templates/pre-setup-prompt.md` after cloning. The non-secret setting lives in local gitignored `.env` as `META_ADS_ACCOUNT_ID` (placeholder only in `.env.example`), or in the process environment.

- Resolve it with `node scripts/workspace-account.mjs read`. Never read `.env` directly or print its other values. Only this helper may access `.env` to extract the non-secret account ID. `node scripts/workspace-account.mjs set <numeric-or-act-id>` normalizes to `act_<digits>` and refuses to replace a different configured account.
- Use the resolved account as the default for tracking setup, strategy ID checks, account audits, reporting, performance checks, preflight, paused creation, activation, and retirement.
- Confirm the configured account against the connected read-only Meta backend by name and ID when live tools are available. Stop on a mismatch with `tracking/tracking-config.md`, an active strategy, preflight, or approval records. Never silently switch accounts; use a fresh clone for a different account. If `META_ADS_ACCOUNT_ID` is missing or unverified, report that gap rather than guessing.

## Business context router

Read the relevant files before any strategy, creative, research, reporting, performance-check, or account-audit task:

| Task | Read |
|---|---|
| Workspace/account setup | `templates/pre-setup-prompt.md`, `.env.example`, `scripts/workspace-account.mjs` |
| Business identity / brand facts | `context/identity.md` |
| Audience / ICP | `context/audience.md` |
| Ad copy / voice | `context/voice.md`, `context/positioning.md`, `context/audience.md`, `context/offers.md`, `context/results.md` |
| Strategy / campaign brief | all files in `context/` |
| Competitor research | `context/positioning.md`, `context/offers.md`, `context/audience.md` |
| Funnel / landing page | `context/funnel.md`, `context/offers.md`, `context/audience.md` |
| Proof / case studies | `context/results.md` |
| Offers / pricing | `context/offers.md`, `context/results.md` |
| Image / ad creative | `context/identity.md`, `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/audience.md`, strategy under `strategies/` |
| Video script / storyboard (pre-production) | `context/identity.md`, `context/audience.md`, `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/results.md`, `context/frameworks.md`, target strategy under `strategies/`, approved `copy-handoff.md` when present, `context/media-buying-playbook.md` section 3 when present |
| Account audit / 90-day review | `tracking/tracking-config.md`, active strategy under `strategies/`, `context/identity.md`, `context/offers.md` |
| Performance check / winners and losers | `tracking/tracking-config.md`, active strategy under `strategies/` (currency, conversion, `kill_thresholds`, `scale_thresholds`), latest `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` when present, `context/identity.md`, `context/offers.md` |

Context files may be templates with `UNKNOWN` fields. Ask the user rather than inventing missing facts. Never overwrite existing business facts during scaffolding.

## Workflow phases and commands

1. `/meta-context` — business interview, fills `context/*.md`.
2. `/meta-research` — competitor discovery, outputs under `research/competitors/`.
3. `/meta-funnel` — funnel teardown, outputs under `research/funnels/`.
4. `/meta-strategy` — campaign strategy with YAML handoff under `strategies/`.
5. `/meta-copy` — write/revise, validate, and approve Meta ad copy with the `human-ad-copy` skill; artifact under `strategies/<strategy-id>/copy-handoff.md` (or `marketing/copy/`), then sync approved copy into the strategy creative fields and optional `copy_pool`.
6. `/meta-script` — video pre-production with the `scripting-and-storyboarding` skill (SCENE framework); writes `marketing/scripts/<plan-slug>/production-plan.md`, validated by `scripts/validate-production-plan.mjs` and reviewed by `meta-script-reviewer`; planning only, no assets or publishing.
7. `/meta-creative` — creative plan/assets and manifest under `assets/creatives/`; uses `nano-banana-image-ad` for photoreal/lifestyle Nano Banana work via the `muapi` hosted MCP server and `chatgpt-image-ad` for typography/UI-mimicry gpt-image-2 work through the same server (prompt rewrite, cost/billing gate, single-reference upload, polling, and visual QA) when an approved adapter and credentials are available, otherwise stays planning-only.
8. `/meta-tracking` — tracking readiness and non-secret `tracking/tracking-config.md`.
9. `/meta-preflight` — validate strategy, tracking readiness, approved creative manifest, and preflight; no writes.
10. `/meta-create-paused` — create only explicitly approved objects in `PAUSED` state with read-back verification.
11. `/meta-activate` — separate `scope: "activate"` approval for exact object IDs only.
12. `/meta-retire` — retire/clean up run-owned ads, creatives, and uploaded media after explicit per-ID confirmation; never touches pre-existing account objects.
13. `/meta-report` — read-only reporting under `reports/`.
14. `/meta-performance` — read-only on-demand performance check with goal-judged winners/losers, private report under `reports/meta-performance/`, and 2 to 4 unexecuted recommendations.
15. `/meta-system` — orchestrates the phases and enforces gates. `/meta-ads` is the handoff alias for the strategy YAML marker.

Campaign launch note: `/meta-preflight` -> `/meta-create-paused` -> `/meta-activate` load `meta-campaigns`. The create flow follows adapted `meta-ad-launcher` mechanics: live backend discovery (connected `meta-ads` MCP or official `meta` CLI only; no direct Graph API/token path), destination mode existing/mirror/new with reference values represented in the approved strategy/preflight, verbatim copy approval gate bound to `ad-runs/<run>/copy-pool.txt` sha256, gitignored run ledger `ad-runs/<run>/ledger.json` written before the first mutation, media capability/upload rules (MCP public URLs only, local files via CLI, video ready/cover), one flexible 5/5/3 creative per media asset, read-back assertions, and `/meta-retire` for explicit run-owned cleanup. See `docs/META-AD-LAUNCHER-ADAPTATION.md`.

Copy workflow note: `/meta-copy` enforces a claim ledger, the 15 direct-response frameworks, a hard no-em-dash rule, and a validator (`node scripts/validate-copy.mjs`). An approved 5/5/3 copy pool lives in `strategies/<strategy-id>/copy-handoff.md` and, once explicitly approved, syncs into the paired strategy creative's `primary_text`, `headline`, `description`, and optional `copy_pool`. Never use em dashes in ad copy; any copy edit is a new version requiring new approval and re-validation.

Creative workflow note: `/meta-creative` loads `meta-ad-creative` as the phase owner and routes by concept: `nano-banana-image-ad` for Nano Banana (photoreal, lifestyle, material-rich, product-in-scene; default text-to-image model `nano-banana-2`, single-reference edit model `nano-banana-2-edit`) and `chatgpt-image-ad` for ChatGPT Image 2 / gpt-image-2 (typography-heavy, UI mimicry, comparison tables, chat/UI screenshots, big-type hero statements; model locked to a gpt-image-2 live-schema entry, both comparison columns stated explicitly, GPT Image 2 aspect ratios `auto`/`1:1`/`16:9`/`9:16`/`4:3`/`3:4`). Both use the shared read-only prompt library at `.opencode/skills/nano-banana-image-ad/references/prompt-library.md`, the three always-on safety suffixes, the configured `muapi` hosted MCP server (`muapi_upload_image` raw base64 + filename, then single `image_url` in `muapi_image_edit`, or `muapi_image_generate` for text-only; at most one reference image per call on hosted MCP as exposed), a cost/billing estimate sourced from the user, usage log, MuAPI model-page price with source/date, or unknown-cost calibration with a user cap, and explicit approval before every provider call. Poll jobs with `muapi_predict_result`, optionally read `muapi_account_balance` before/after (USD), perform mandatory visual QA, and cap retries at 2 per variant. Outputs go under `assets/creatives/<strategy-id>/` with the existing manifest schema (`source.adapter: "muapi-mcp"`, exact model slug, `verified`, `status`, `approval_status: "draft"`); non-secret cost/usage evidence is logged to `logs/creative-usage.jsonl`. `meta-creative-reviewer` checks the manifest, prompts, model-specific limits, approval/cost gates, QA notes, and secret/URL hygiene before human approval. MCP config: `muapi` (`https://api.muapi.ai/mcp`, remote Streamable HTTP, `oauth: false`, header `Authorization: Bearer {env:MUAPI_API_KEY}`); `opencode mcp list` can show `connected` while tool calls return `-32001 Missing credentials` until `MUAPI_API_KEY` is set in the environment where OpenCode runs. Without a connected/authenticated approved adapter, stay planning-only.

Script/storyboard workflow note: `/meta-script` loads `scripting-and-storyboarding` (adapted from `social-media-skills/skills`, MIT) to turn a strategy video creative or standalone video idea into a SCENE pre-production plan at `marketing/scripts/<plan-slug>/production-plan.md` from `templates/production-plan.template.md`. The plan is validated by `node scripts/validate-production-plan.mjs <plan>` (frontmatter and six required sections, two-column AV script with `[VO]`/`[Dialogue]`/`[SFX]`/`[Action]`/`[Music]` tags and no consecutive "me talking" visuals, storyboard fidelity or recorded skip reason, numbered shot list regrouped by setup, runtime math at 130–150 wpm plus pause allowance within target, edit-on-paper checklist with honesty pass, and no secret/placeholder tokens) and reviewed by read-only `meta-script-reviewer`. The agent writes the plan; the human shoots/generates and judges every take. The plan is not an approved ad asset: the final video enters the `/meta-creative` manifest with human approval, then `/meta-tracking` -> `/meta-preflight` -> `/meta-create-paused` -> separate `/meta-activate`. No MCP server is required for this skill; existing MCP config is unchanged. Optional previz frame generation requires an approved adapter plus explicit prompt/cost approval under `nano-banana-image-ad` gates and stays under `marketing/scripts/<plan-slug>/previz/`, never in the creative manifest. No WoopSocial/scheduling bridge or auto-publish exists here.

Performance check note: `/meta-performance` (`meta-performance-loop`, adapted from `mrpaidsocial/hermes-ad-agent`) answers on-demand performance questions through the connected `meta-ads` MCP tools or official `meta` CLI only (never direct Graph API/`.env` tokens). It runs the connection/account check before any data read, reconciles window/timezone/currency/attribution and configured conversion, compares returned metrics against a user-stated target or the active strategy's `kill_thresholds`/`scale_thresholds` (respecting `after_spend_major` and currency match), ranks top/bottom creatives, and writes `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` from `templates/performance-check.md` without silent overwrite. Validate with `node scripts/validate-performance-report.mjs <report>` and review with read-only `meta-performance-reviewer`. The report gives 2 to 4 unexecuted recommendations mapped to `/meta-creative`, `/meta-copy`, `/meta-preflight`, `/meta-create-paused`, `meta-campaigns` gated mutations, `/meta-activate`, `/meta-retire`, `/meta-audit`, and `/meta-report`. There is no dedicated pause/budget command: those changes need a separate exact-mutation approval with object IDs; nothing is executed by `/meta-performance`.

### Optional read-only account audit

`/meta-audit` (`meta-account-audit`) is an optional diagnostic, not a numbered phase and not a replacement for `/meta-report`.

- Scope one connected Meta ad account, using the workspace's `META_ADS_ACCOUNT_ID` as the only permitted account. Confirm the account by name and ID; default to the last 90 complete days in the account timezone.
- Use only Meta list/get/insights reads. Never mutate entities, read `.env` directly, print tokens, or write raw payloads or signed media URLs. Only `node scripts/workspace-account.mjs read` may resolve the non-secret account ID from `.env`.
- Measure creative coverage before analyzing copy: `requested = returned + missing + inaccessible`. Run `node scripts/meta-audit-coverage.mjs` when shell is available. Below 90% coverage, prefix findings `partial coverage` and label `audit PARTIAL`; completion is blocked until the user explicitly accepts the gap. Zero or unknown coverage is never completion.
- Write only to gitignored `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` using `templates/account-audit.md`; do not overwrite silently or write account data elsewhere.
- Treat the report as a dated snapshot. It cannot satisfy preflight, approve assets, establish tracking readiness, or authorize any live action.

Use `node scripts/validate-copy.mjs <copy.json>` for copy sets (exit 0 = no hard findings, 1 = hard failure, 2 = input error). Use `node scripts/validate-strategy.mjs <strategy.md>` while drafting a strategy (planned assets may warn until creative approval). Use `--strict-assets` and `node scripts/validate-campaign-preflight.mjs <preflight.json>` after creative approval and before any Meta write. Campaign preflight requires a ready tracking config, an approved creative manifest, strict strategy assets, matching account/strategy/tracking values, aggregate budget within cap, and a matching `approval.plan_digest`; do not bypass these gates. Use `node scripts/validate-performance-report.mjs <report.md>` on performance-check reports (required sections, metadata, 2 to 4 recommendations, unexecuted-action wording, no placeholders or credential-like content). Use `node scripts/validate-opencode.mjs` after editing `.opencode/`. Use `node scripts/workspace-account.mjs read|set|normalize` for the non-secret single-account setting.

## Hard rules

- **Secrets never enter prompts, source, output files, or command arguments.** Only use environment variables or platform secret storage. Never print tokens. Do not put credentials in `tracking/tracking-config.md` or logs.
- **External effects need explicit approval, per scope:**
  - Paid research calls (for example a paid `meta-ads-library` MCP backend) require approval before running.
  - Image/video provider calls require approval, configured credentials or adapter auth, and (when credits/usage apply) a stated cost estimate; never log credentials, signed provider URLs, or temp upload paths.
  - Creating campaigns/ad sets/creatives/ads requires approval for `scope: "create-paused"`.
  - Activation, spend changes, pausing/deleting live objects require a separate explicit approval for `scope: "activate"` or the exact mutation.
- **Paused-first is enforced, not just requested.** Every create path must specify `PAUSED`. Verify returned status by re-reading from Meta. Never activate without separate explicit user confirmation after showing the exact object IDs and summary.
- **Run records stay in gitignored `ad-runs/`.** The launch ledger (`ad-runs/<run>/ledger.json`), canonical copy pool, and reference JSON never go in git or general logs. The ledger is operational evidence only and never replaces the validated preflight approval or `plan_digest`.
- **Meta writes use only the connected `meta-ads` MCP or official `meta` CLI.** No direct Graph API curl/POST or `.env` token path. Local media upload and the one flexible 5/5/3 creative per asset route through the CLI when verified; never split the pool into five ads or silently reduce variants. Retirement requires explicit per-ID confirmation and read-back `DELETED` proof.
- **Destination/mirror values live in the approved plan.** Existing/mirror/new modes are recorded in the preflight `destination` block (validated fail-closed and bound into `plan_digest`); never write reference IDs or mirrored fields that are not in the approved strategy/preflight. Activation approvals live in `ad-runs/<run>/activation-approval.json` with exact object IDs.
- **No invented facts or IDs.** Never fabricate interest IDs, pixel IDs, budget figures, competitor performance, or citations. Resolve Meta IDs from the actual account/provider.
- **Production plans are planning artifacts, not approvals.** `/meta-script` output must pass `node scripts/validate-production-plan.mjs` and `meta-script-reviewer` review. Never claim the agent saw footage, judged a take, operated a camera, published a video, approved an asset, or that a plan satisfies creative manifest/preflight; never stage candid-as-real content or lift another creator's script.
- **No em dashes in ad copy; claims need receipts.** Ad copy must come from the claim ledger and pass `node scripts/validate-copy.mjs`. Show every REVIEW finding to the user. Approved copy is never edited silently; any edit invalidates the copy hash and the preflight `plan_digest`.
- **Competitor longevity is a research signal, not proof of conversions or profitability.**
- **No unreviewed live writes.** Prefer read-only Meta access for reporting and account audits. Use `meta-reviewer` before campaign preflight sign-off.
- **Account audits are read-only and coverage-gated.** `/meta-audit` never creates, updates, pauses, activates, deletes, or changes budgets. It writes account data only under gitignored `reports/meta-account-audit/`, never asserts completion with incomplete creative coverage, and never satisfies preflight or activation approval.
- **Performance checks are read-only and goal-sourced.** `/meta-performance` never pauses, activates, creates, edits, or scales anything. It writes report data only under gitignored `reports/meta-performance/`, uses only Meta tool-returned numbers, treats a missing target as a question (never an invented goal), applies configured conversion semantics, and lists every recommendation as unexecuted with its acting workflow and confirmation gate; it never satisfies preflight or activation approval.
- **Dashboard deployment is blocked.** Do not deploy `meta-ads-dashboard` as-is; its upstream auth and data-integrity issues are documented in `docs/DASHBOARD-READINESS.md`.
- **Tracking scope gap:** browser pixel, events, custom conversions, and UTMs are in scope; server-side CAPI is not configured unless separately implemented and verified.
- **Do not run the upstream master installer or copy its credential-handling prompt.** Use the OpenCode skills/commands in this workspace.
- **Windows-friendly paths:** use workspace-relative paths. Do not require bash-only commands for core checks.

## Subagents

- `meta-researcher` — read-only web research with evidence, no form submission.
- `meta-evidence-reviewer` — read-only review of funnel teardown evidence and citations.
- `meta-strategy-reviewer` — read-only review of strategy quality and handoff validity.
- `meta-copy-reviewer` — read-only review of copy handoffs and synced strategy copy (claims, no em dash, 5/5/3 contract, variant diversity, approval hash).
- `meta-script-reviewer` — read-only review of video production plans from `scripting-and-storyboarding` (SCENE completeness, AV script/tags, storyboard fidelity, shot list/setup batching, runtime math, paper-edit honesty pass, grounded claims, handoff/scope boundaries, no secrets or placeholder leakage).
- `meta-creative-reviewer` — read-only review of creative manifests and Nano Banana / ChatGPT Image 2 (gpt-image-2) production evidence (schema/strategy match, verified files, safety suffixes, model-specific limits, cost/approval gates, QA notes, no secrets or signed URLs).
- `meta-performance-reviewer` — read-only review of performance-check reports (evidence grounding, auth-before-data, zero-vs-UNAVAILABLE honesty, conversion semantics, goal sourcing/threshold math, unexecuted confirmation-gated recommendations, no secret leakage).
- `meta-reviewer` — read-only review of preflight safety, approval scope, and launcher execution plan (backend evidence, copy gate, reference/mirror values, ledger/verify plan, media route).

Subagents have fresh context: give them file paths and relevant evidence. The parent integrates and resolves conflicts.

## Validation

```bash
npm test
node scripts/validate-copy.mjs --help
node scripts/validate-production-plan.mjs templates/production-plan-example.md
node scripts/validate-strategy.mjs templates/strategy-example.md
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-performance-report.mjs templates/performance-check.example.md
node scripts/validate-opencode.mjs
node scripts/workspace-account.mjs --help
node scripts/meta-audit-coverage.mjs --requested 10 --returned 9 --missing 0 --inaccessible 1
```
