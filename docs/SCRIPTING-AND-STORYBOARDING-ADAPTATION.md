# Scripting and Storyboarding Adaptation (Social Media Skills to OpenCode)

**Date:** 2026-12-25
**Source skill:** `skills/scripting-and-storyboarding` from `https://github.com/social-media-skills/skills.git` (commit `f28cef2b7067ec64e79c9d85421c022c06659e03`, MIT, Frank Heijdenrijk)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `templates/`, `scripts/`, `tests/`, `docs/`, `AGENTS.md`, `README.md`)

## 1. What the upstream skill provides

- A pre-production system for video using the **SCENE** framework: **S**tart from the spine,
  **C**olumns audio + visual (the two-column AV script), **E**nvision every beat (storyboard as a
  decision document), **N**umber the shots (numbered shot list regrouped by setup for batch
  shooting), **E**dit on paper first (table read, logic pass, honesty pass, cut on paper).
- Four truths: a words-only script plans half the video; a storyboard is a decision document, not
  art; shot lists regrouped by setup unlock batching; runtime math (~130–150 wpm; ~75 words ≈ 30s)
  does not negotiate.
- A 2026 AI layer: script-to-board pipelines, explicit camera intent, locked palette/tone, a 3–5
  line character bible + one reference image, directional boards, and previz-before-credits for
  AI video sequences (each panel becomes a generation shot brief).
- Honest scope: the agent writes every planning artifact; the human shoots/generates and judges;
  no staged-as-candid content, no lifted scripts, honest runtime/feasibility.
- Four reference files (`scope-and-connections`, `the-scene-framework`,
  `scripting-and-storyboarding-2026-reality`, `templates-and-examples`) and
  `evals/evals.json`.

## 2. Current system before this adaptation

The workspace was already a phase-gated OpenCode Meta Ads operating system:

- Business context in `context/*.md`, competitor research and funnel teardowns under `research/`,
  strategies under `strategies/<strategy-id>/strategy.md` with a validated
  `# READY FOR /meta-ads HANDOFF` YAML block, approved 5/5/3 ad copy in `copy-handoff.md`.
- `/meta-copy` (`human-ad-copy` + `scripts/validate-copy.mjs` + `meta-copy-reviewer`).
- `/meta-creative` (`meta-ad-creative` + `nano-banana-image-ad` + `meta-creative-reviewer`) for
  static creatives and `assets/creatives/<strategy-id>/manifest.json`.
- `/meta-tracking`, `/meta-preflight`, `/meta-create-paused`, `/meta-activate` (paused-first,
  separate approval), `/meta-report`, `/meta-audit`.
- `meta-system` orchestrator, `.opencode` validator with expected skills/commands/agents, Node
  test suite (107 passing tests before this adaptation).
- `opencode.json` MCP config: `meta-ads` and `meta-ads-library`; no video/image MCP provider was
  configured or required.

Gaps before this adaptation:

| Gap | Before |
|---|---|
| No video pre-production skill | Strategy creative naming allowed `VID-UGC` / `VID-AI`, but no skill turned a video idea/creative into a shootable plan |
| No two-column AV script / storyboard / shot-list / batch-plan contract | Creative phase covered static images and the manifest only; video planning was left to ad-hoc prompting |
| No deterministic plan check | Nothing checked runtime math, AV audio/visual columns, "me talking" rule, setup batching, or honesty checklist |
| No script/storyboard reviewer | Reviewers covered research, funnel evidence, strategy, copy, creative, preflight only |
| No plan artifact path | No `marketing/scripts/` convention or template/example fixture |
| Upstream-only assumptions | Upstream referenced `BRAND.md`/brand-profile, sibling skills (`idea-generation-and-ideation`, `short-form-video-script`, `luma`, `capcut`, …), `WoopSocial`, and organic scheduling |

## 3. Mapping: upstream concept to current OpenCode system

| Upstream | Workspace adaptation |
|---|---|
| `brand-profile` / `BRAND.md` / `design-and-templates` | `context/identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `frameworks.md`; `UNKNOWN` is a gap, never invented |
| `idea-generation-and-ideation` + `short-form-video-script`/long-form | Target strategy creative plan/YAML (`strategies/<strategy-id>/strategy.md`), approved `copy-handoff.md` when present, or the user's brief in standalone mode (`strategy_id: none`) |
| `human-ad-copy` / claims | Existing `/meta-copy` (`human-ad-copy`); approved copy is the source of truth for hooks, on-screen text, and claims |
| Static creative skill siblings | `meta-ad-creative` remains the static asset/manifest owner; video pre-production routes here first, then final video enters `/meta-creative` manifest + human approval |
| `flux` / `image-prompt` / image previz | Optional AI previz requires an approved image adapter and explicit prompt/cost approval under existing `nano-banana-image-ad` gates; directional previz stays under `marketing/scripts/<plan-slug>/previz/` and never in the creative manifest |
| `luma` / `ai-video` / `capcut` / `descript` | Not bundled in this workspace; AI-video panel briefs and edit footage maps are produced as text; no video-generation adapter or video MCP is assumed |
| `scheduling-and-queue` → `WoopSocial` publishing | No WoopSocial/scheduling bridge exists here. Final video → `/meta-creative` manifest with human approval → `/meta-tracking` → `/meta-preflight` → `/meta-create-paused` (`PAUSED` only) → separate `/meta-activate`. Never auto-publish |
| `analytics-and-reporting` / native platforms | `meta-report` / `meta-account-audit` read-only reporting with observed data only; never fabricated |
| Standalone skill invocation | `/meta-script` command triggers `scripting-and-storyboarding`; direct skill triggers also cover "shoot is chaotic", "videos feel static", "storyboard without drawing", "batch film", "AI video storyboard", "scripts run long" |
| Skill output in chat / upstream docs | `marketing/scripts/<plan-slug>/production-plan.md` from `templates/production-plan.template.md`, gated by `scripts/validate-production-plan.mjs` and `meta-script-reviewer` |
| Upstream reference files | Copied/adapted under `.opencode/skills/scripting-and-storyboarding/references/` + `evals/evals.json` + `LICENSE.md` |

## 4. Workflow integration

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional, approved 5/5/3)
    -> /meta-script (optional video pre-production)
         scripting-and-storyboarding: SCENE plan under marketing/scripts/<plan-slug>/
             -> validate-production-plan.mjs -> meta-script-reviewer -> fix BLOCKs
    -> /meta-creative (static assets + manifest; final video asset enters here with human approval)
    -> /meta-tracking -> /meta-preflight
    -> /meta-create-paused (PAUSED only) -> /meta-activate (separate approval) -> /meta-report
```

Rules preserved from the existing system:

1. **Strategy gate.** When a strategy is paired, `node scripts/validate-strategy.mjs <strategy>` must
   pass; no invented `strategy_id`, creative name, claims, or copy. Standalone mode is explicit
   (`strategy_id: none`, `creative_name: none`).
2. **No invented facts.** `context/` `UNKNOWN` values are gaps; approved copy handoff wording is
   not altered; no new proof/numbers/guarantees.
3. **Write scope.** Only `marketing/scripts/<plan-slug>/`. No strategy/context/copy/tracking/
   manifest/AGENTS/opencode/script edits. No secrets, credentials, signed URLs, or customer data.
4. **Approval gate.** No image/video provider or Meta call without explicit approval and, for
   images, an approved adapter under `nano-banana-image-ad` credit/reference/QA/secret gates.
5. **No false production claims.** The agent writes plans only; the human shoots/generates and
   judges every take. Never claim footage was seen, a take was judged, an asset was approved, or a
   video was published/created/activated.
6. **Plan is not approval.** A passing plan does not satisfy the creative manifest, preflight, or
   activation gates; `meta-ad-creative` / `meta-campaigns` rules remain intact.

## 5. MCP servers: assessment and connection inspection

- **No MCP server is required by the upstream `scripting-and-storyboarding` skill** (it is a
  craft skill with no tool file; no MCP references in its files). No MCP server is added to
  `opencode.json` by this adaptation.
- **Existing connection inspection** (`opencode mcp list` in this workspace, 2026-12-25): all
  configured servers are connected — `browse`, `engram`, `gsd`, `jev`, `jev-use`, `meta-ads`,
  `meta-ads-library`, `tinyfish`, `vercel`.
- **Upstream WoopSocial MCP** (`https://api.woopsocial.com/mcp`, OAuth/API key, paid plans) is
  referenced by the upstream repo as the publishing bridge but is **not required** here and was
  **not installed or configured**; this workspace publishes only through the gated Meta campaign
  commands.
- **Optional previz image generation** uses any already-approved image adapter exposed in the live
  session under `nano-banana-image-ad` gates; if none is exposed, the skill stays text-only
  (planning) and no provider setup is required to use `/meta-script`.

## 6. Contracts added or updated

- **Skill surface:** `.opencode/skills/scripting-and-storyboarding/SKILL.md` with `name`,
  `description`, SCENE workflow, output contract, honest scope, sibling routing, and references.
- **Command:** `.opencode/commands/meta-script.md` (`/meta-script`) enforces strategy validation,
  grounded inputs, template structure, validator, reviewer, write scope, and no-provider/no-publish
  rules.
- **Reviewer:** `.opencode/agents/meta-script-reviewer.md` with OpenCode V2 permission list,
  `mode: subagent`, denying edit/shell/web/subagent/external directory/glob/grep and secret reads.
- **Template and fixture:** `templates/production-plan.template.md` and
  `templates/production-plan-example.md` (standalone fixture with 56 words, 140 wpm, 24.0s +
  4s pause = 28.0s within 30s target, 6 AV rows, 6 shots of 4s each, 3 setups, 3 batch rows).
- **Validator:** `scripts/validate-production-plan.mjs` (`--json` supported; exit 0 pass, 1
  validation failure, 2 input/usage error). Checks:
  - YAML frontmatter keys/values, `plan_id` slug, `strategy_id`/`creative_name` pairing rule;
  - runtime math: `spoken_word_count / wpm_assumption * 60` vs `estimated_runtime_seconds` (±0.6s),
    `estimated + pause_allowance` vs `total_estimated_runtime_seconds` (±0.2s), total ≤ target,
    wpm in 130–150;
  - six required sections; spine fields; two-column AV table (`AUDIO`/`VISUAL`), ≥2 rows,
    non-empty cells, production tag per row, no two consecutive "me talking" visuals; storyboard
    fidelity/why-skipped rule; numbered sequential shot list; batch regroup coverage of every setup
    and shot #; `vid<#>-shot<#>` footage labeling; checked edit-on-paper checklist (table read,
    logic, feasibility, honesty, cut on paper) with honesty keywords; handoff fields;
    placeholder-token and credential-like secret rejection (including signed-URL query
    signatures, API keys/tokens, and private-key blocks via shared `containsSecret`, never
    echoed).
- **Wiring:** `scripts/validate-opencode.mjs` expects the new skill, command, and reviewer (with
  web/search denies); `meta-system`, `meta-ad-strategy`, `meta-ad-creative`, `/meta-creative`,
  `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `docs/UPSTREAM-REVISIONS.json`,
  `package.json` updated.

## 7. Files added or changed

| Path | Purpose |
|---|---|
| `.opencode/skills/scripting-and-storyboarding/SKILL.md` | Adapted skill instructions |
| `.opencode/skills/scripting-and-storyboarding/references/*.md` | SCENE framework, scope/connections, 2026 reality, templates/examples |
| `.opencode/skills/scripting-and-storyboarding/evals/evals.json` | Adapted evaluation cases |
| `.opencode/skills/scripting-and-storyboarding/LICENSE.md` | MIT license and adaptation note |
| `.opencode/commands/meta-script.md` | `/meta-script` workflow command |
| `.opencode/agents/meta-script-reviewer.md` | Read-only production-plan reviewer |
| `templates/production-plan.template.md` | Production plan skeleton |
| `templates/production-plan-example.md` | Valid fixture used by validator tests and reviewer |
| `scripts/validate-production-plan.mjs` | Deterministic SCENE plan validator |
| `tests/validate-production-plan.test.mjs` | Validator and CLI tests |
| `tests/scripting-and-storyboarding-skill.test.mjs` | Skill/command/reviewer/template adaptation guards |
| `tests/validate-opencode.test.mjs` | Missing new skill/command/reviewer test |
| `scripts/validate-opencode.mjs` | Expected surface + reviewer deny rules |
| `package.json` | `validate:plan` script |
| `.opencode/skills/meta-system/SKILL.md` | Phase 4c status, rule, delegation, next-phase routing |
| `.opencode/skills/meta-ad-strategy/SKILL.md` | Paths, not-use routing, quick reference for `/meta-script` |
| `.opencode/skills/meta-ad-creative/SKILL.md`, `.opencode/commands/meta-creative.md` | Video pre-production route to `/meta-script`; manifest gates unchanged |
| `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `docs/UPSTREAM-REVISIONS.json` | Router, command docs, spec (Phase 4c, §6.6), pinned upstream commit |

## 8. Verification

```bash
npm test
node scripts/validate-opencode.mjs
node scripts/validate-production-plan.mjs templates/production-plan-example.md
node scripts/validate-copy.mjs --help
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
opencode mcp list
```

Results are recorded in the implementation report (all Node tests pass; validator passes on the
example fixture; `validate-opencode` expects 13 skills, 15 commands, 7 agents; `opencode mcp list`
shows all existing servers connected).

## 9. Known limits

- **No video provider or video asset pipeline.** The step after the plan is human shooting/generation
  and editing; a final video file still enters `/meta-creative` manifest with human approval, and
  `meta-ad-creative` remains static-first. No video-generation adapter, editor integration, or
  WoopSocial/scheduling bridge is bundled or configured.
- **Validator is structural.** `validate-production-plan.mjs` checks structure, runtime arithmetic,
  tags, setup batching, and checklist/honesty keywords; it does not judge creative quality, count
  spoken words from the AV column, inspect footage, or verify a shoot happened. `meta-script-reviewer`
  is a prompt-level review, matching the existing workspace reviewer pattern.
- **AI previz is optional and gated.** Without an approved image adapter and explicit prompt/cost
  approval, the skill writes text AI-previz panel briefs only; no provider call is made by tests or
  defaults.
- **Standalone plans are not strategy approvals.** `strategy_id: none` plans do not satisfy
  `/meta-creative`, `/meta-preflight`, or campaign gates, and no plan ever authorizes spend or
  activation.
- **External tool landscape changes.** The upstream 2026 tool names/pricing/benchmarks stay
  attributed and verify-quarterly; they are not configured integrations in this workspace.
