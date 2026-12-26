# Meta Ad Launcher Adaptation (Hermes to OpenCode)

**Date:** 2026-12-26
**Source skill:** `meta-ad-launcher` and `references/rebuild-fields.md` from `https://github.com/mrpaidsocial/hermes-ad-agent` (commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`, MIT, Kruse Media LLC)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `templates/`, `scripts/`, `tests/`, `docs/`, `AGENTS.md`, `README.md`)

## 1. What the upstream skill provides

- Backend detection over either Meta's official Ads MCP server (`ads_*` tools) or the official Meta Ads CLI (`meta`), with capability-based readiness and guidance for known MCP interop (`-32602 "meta"`) and "gradually rolled out" upload failures.
- Three destination paths: reuse existing structure, mirror an existing campaign/ad set/ad (settings only, never status/budget/activation), or build new broad structure.
- A copy approval gate that shows the verbatim 5/5/3 pool, writes a canonical `copy-pool.txt`, hashes it, and requires explicit approval bound to that hash; any edit invalidates approval.
- A durable per-run ledger `ad-runs/<run>/ledger.json` written before the first mutation, with immediate ID appends, resume/dedupe rules, and final count assertions.
- A media capability gate: MCP uploads public URLs only, local files go through the CLI; video processing must be polled to ready; the video cover must be the video's own frame and verified.
- One flexible creative per media asset carrying the entire 5/5/3 copy pool (`asset_feed_spec` / repeated plural CLI flags), never five separate ads; MCP scalar-only limitations and explicit stop-and-offer choices.
- Verify-after-create: read-back PAUSED status, flexible copy assertion, expected ad/creative counts, and field-by-field mirror delta table with harmless deltas and tier-limited `unverifiable` labels.
- Partial-failure recovery, a separate activation gate restating entities/budget, and run-owned retirement/cleanup deleted bottom-up with read-back `DELETED` proof.

## 2. Current system before this adaptation

The workspace already had `.opencode/skills/meta-campaigns/SKILL.md` with strong local gates:

- required inputs bound to the workspace artifacts (`context/`, strategy YAML handoff, `tracking/tracking-config.md`, approved `assets/creatives/<strategy-id>/manifest.json`, optional `copy-handoff.md`);
- `scripts/validate-strategy.mjs --strict-assets` and `scripts/validate-campaign-preflight.mjs` (strict schema, `plan_digest`, aggregate budget cap, UTM checks, no `activate: true`);
- commands `/meta-preflight`, `/meta-create-paused`, `/meta-activate`, `/meta-ads`;
- read-only `meta-reviewer` and existing copy/creative/script review agents;
- explicit `PAUSED`-first and separate activation approval rules.

Gaps compared to `meta-ad-launcher`:

| Gap | Before |
|---|---|
| Backend detection | Mentioned connected Meta tools or CLI generically; no capability mapping, no interop/rollout error handling, no `meta-ads` OpenCode namespace guidance |
| Destination modes | No existing / mirror / new-structure decision, no reference capture tiers, no cloning rules or mirror delta verification |
| Copy gate in create flow | Approved copy handoff existed, but no verbatim copy-pool gate + canonical `copy-pool.txt` hash immediately before creates |
| Durable run record | No `ad-runs/<run>/ledger.json`; IDs and verification existed only in conversation |
| Media/video upload rules | No per-asset backend capability gate, public-URL-only MCP rule, video-ready polling, or cover verification rule |
| Flexible creative routing | One-flexible-creative contract was stated, but no MCP scalar limitation / CLI routing / stop-and-offer choices |
| Verify details | Read-back required, but no 5/5/3 flexible assertion, expected count assertion, or mirror delta table contract |
| Retirement/cleanup | Only partial failure and activation gates existed; no `/meta-retire` command or run-owned cleanup contract |

## 3. Mapping: upstream Hermes concept to current OpenCode system

| Upstream `meta-ad-launcher` | Workspace adaptation |
|---|---|
| Workspace root from `$HERMES_HOME/.../setup-state.json` | Workspace root of this repository; all paths workspace-relative; no Hermes setup-state |
| `BRAND.md` gates/overrides | `context/*.md` + `tracking/tracking-config.md` + strategy YAML + preflight JSON; `UNKNOWN` is a gap, never a guessed override |
| `memory/accounts/act_<ID>/specs/` snapshots | Not used. Live read-only reference reads via connected `meta-ads` MCP or CLI; raw reference JSON kept only in gitignored `ad-runs/<run>/reference/`. Dated `reports/meta-account-audit/` reports remain hints only |
| Setup's `meta_backend` state file | Live detection per session: `meta-ads` MCP tools in the live tool list and/or `meta auth status` + `meta ads adaccount list --output json`; primary MCP, CLI carries local upload/flexible creative when verified |
| MCP tool names `ads_*` / `meta mcp__meta_ads__*` | OpenCode exposes the configured `meta-ads` MCP tools; discover the live callable names rather than hard-coding prefixes |
| Direct Graph API Tier A reads with `ACCESS_TOKEN` from `.env` | Deliberately excluded, matching the workspace's existing `meta-account-audit` decision. No `curl` against Graph, no `.env` token read, no direct HTTP token path; unreadable fields are gaps / `unverifiable on this tier` |
| Freeform plan approval in run ledger | Workspace preflight JSON + `approval.scope: "create-paused"` + `plan_digest` remains the source of truth; ledger records the digest and operational facts, never replaces preflight |
| Mirror/destination values not bound by approval | Preflight schema extended with an optional validated `destination` block (`mode`, `reference` IDs, `mirrored_fields` allowlist) that `validate-campaign-preflight.mjs` checks fail-closed and `plan_digest` binds; destination changes invalidate approval |
| `ad-runs/<YYYY-MM-DD>-<slug>/ledger.json` | Adopted, gitignored via `.gitignore`, template at `templates/launch-ledger.example.json` |
| `copy-pool.txt` + sha256 copy approval | Adopted in run folder, additional to the existing approved `copy-handoff.md` / strategy copy hash and preflight digest binding |
| Mirror mode cloning rules and verify diff | Adopted in `.opencode/skills/meta-campaigns/references/rebuild-fields.md`, limited to MCP/CLI read capabilities; every mirrored value must be in the approved strategy/preflight before write |
| `ads_*` / `meta ads` commands in skill text | Kept as capability-oriented examples; live tool list, CLI `--help`, and API responses override; CLI version differences marked UNVERIFIED |
| Separate skill invocation | `meta-campaigns` owns the launch phase; `/meta-create-paused`, `/meta-activate`, and new `/meta-retire` invoke its sections; `/meta-preflight` remains read-only |
| Upstream pitfalls and safety rails | Adopted in the workspace skill and kept subordinate to `AGENTS.md`, validators, and read-only `meta-reviewer` |

## 4. Workflow integration

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional; approved 5/5/3 handoff)
    -> /meta-creative (approved manifest) + /meta-tracking
    -> /meta-preflight (read-only: validate strategy/preflight, backend capability, destination plan, preview)
    -> explicit scope "create-paused" approval + matching plan_digest
    -> /meta-create-paused (meta-campaigns):
         copy approval gate (verbatim pool + copy-pool hash)
         -> write ad-runs/<run>/ledger.json
         -> media capability gate/upload (MCP URL or CLI local; video ready/cover)
         -> one flexible creative per asset (CLI if MCP cannot carry asset_feed_spec)
         -> campaign -> ad set -> creative -> ad, all PAUSED
         -> read-back verify (PAUSED, parents, 5/5/3 assertion, count assertion, mirror diff)
         -> launch report + review in Ads Manager
    -> /meta-activate (separate scope "activate" approval with exact IDs)
    -> /meta-retire (explicit per-ID cleanup of run-owned objects only)
```

Rules preserved from the existing system:

1. **Preflight is still mandatory.** Strategy validation, tracking readiness, approved creative manifest, strict asset paths, budget cap, UTM checks, and `plan_digest` are unchanged.
2. **No write without explicit approval.** Backend discovery and reference reads are read-only; creates happen only after the exact preview and approval record; activation and retirement are separate confirmations.
3. **No direct Graph path.** Only the connected `meta-ads` MCP tools or the official `meta` CLI are used; no `.env` reads, no direct token headers, no Graph POSTs.
4. **Local artifacts stay canonical.** Plan, copy, manifest, tracking, and `plan_digest` remain the source of truth; the run ledger is an operational record under `ad-runs/`.
5. **No live calls in tests.** All validators and tests remain offline; no Meta, provider, or paid calls are made.

## 5. Contracts added or updated

- **Skill:** `.opencode/skills/meta-campaigns/SKILL.md` extended with backend discovery, destination modes, copy gate, run ledger, media/video rules, flexible creative routing, verify-after-create assertions, retirement, guardrails, and pitfalls.
- **Preflight schema:** `scripts/validate-campaign-preflight.mjs` adds optional `destination` (`mode: new|existing|mirror`, `reference` IDs, `mirrored_fields` allowlist only for mirror) validated fail-closed and bound into `plan_digest`; `templates/campaign-preflight.example.json` shows `"destination": {"mode": "new"}`. Active activation approval record shape is `ad-runs/<run>/activation-approval.json` (`scope: "activate"`, exact `object_ids`, approver/timestamp, `plan_digest`).
- **Reference:** `.opencode/skills/meta-campaigns/references/rebuild-fields.md` adapted read tiers (CLI Tier B / MCP Tier C only), field lists, normalization, cloning rules, and verify diff.
- **Template:** `templates/launch-ledger.example.json` defines the durable run ledger shape.
- **Commands:** `/meta-create-paused` updated with copy gate/ledger/backend/creative routing/verification; `/meta-activate` updated with ledger/read-back; `/meta-preflight` and `/meta-ads` updated with backend/destination/ledger context; new `/meta-retire` command added and registered in `scripts/validate-opencode.mjs` (`EXPECTED_COMMANDS`).
- **Reviewer:** `.opencode/agents/meta-reviewer.md` gains a launcher execution plan check (backend evidence, destination/reference values, ledger/verification plan, media route, copy gate) while staying read-only.
- **Orchestrator:** `.opencode/skills/meta-system/SKILL.md` mentions the copy gate, ledger, verification, and `/meta-retire`.
- **Ignore:** `.gitignore` adds `ad-runs/`.
- **Docs:** this adaptation doc, `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `docs/UPSTREAM-REVISIONS.json`.

## 6. Files added or changed

| Path | Purpose |
|---|---|
| `.opencode/skills/meta-campaigns/SKILL.md` | Rewritten launcher-aligned campaign skill |
| `.opencode/skills/meta-campaigns/references/rebuild-fields.md` | Adapted mirror/verify field reference |
| `templates/launch-ledger.example.json` | Run ledger template |
| `.opencode/commands/meta-retire.md` | New retirement command |
| `.opencode/commands/meta-create-paused.md` | Updated create-paused command |
| `.opencode/commands/meta-activate.md` | Updated activation command |
| `.opencode/commands/meta-preflight.md` | Updated preflight command |
| `.opencode/commands/meta-ads.md` | Updated handoff alias |
| `.opencode/agents/meta-reviewer.md` | Added launcher execution plan checks |
| `.opencode/skills/meta-system/SKILL.md` | Updated gated write summary |
| `scripts/validate-opencode.mjs` | Expects `meta-retire` command |
| `scripts/validate-campaign-preflight.mjs` | Optional validated `destination` block bound into `plan_digest` |
| `templates/campaign-preflight.example.json` | Shows `destination.mode: "new"` and refreshed digest |
| `tests/validate-campaign-preflight.test.mjs` | Destination mode validation and digest-binding tests |
| `tests/meta-ad-launcher-adaptation.test.mjs` | Adaptation guards and ledger template checks |
| `docs/META-AD-LAUNCHER-ADAPTATION.md` | This document |
| `docs/IMPLEMENTATION_SPEC.md` | Phase 7 / Phase 9 notes |
| `docs/UPSTREAM-REVISIONS.json` | Records `meta-ad-launcher` adaptation |
| `AGENTS.md`, `README.md` | Command/workflow docs |
| `tests/meta-ad-launcher-adaptation.test.mjs` | Adaptation guards and ledger template checks |
| `tests/validate-opencode.test.mjs` | Missing `meta-retire` command test |

## 7. Verification

```bash
npm test
node scripts/validate-opencode.mjs
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
```

Results are reported in the final implementation summary. Tests are offline and make no Meta or provider calls.

## 8. Known limits

- **No live Meta writer or CLI is bundled.** `meta-campaigns` is an agent workflow contract plus validators; actual writes depend on a connected `meta-ads` MCP or an installed/authenticated `meta` CLI in the live session. No live call was made.
- **Destination/mirror binding is schema-validated, not API-tested.** `destination` IDs and `mirrored_fields` are validated fail-closed and bound into `plan_digest`; which fields actually land through a real Meta backend still depends on live capability/read-back, and unreadable fields stay gaps.
- **CLI flags and MCP schemas drift.** Example flags and field names reflect the upstream September 2026 verification; live `--help`, live tool schemas, and API responses win. Unverified items stay marked in `references/rebuild-fields.md`.
- **No direct Graph API / Tier A reads.** Fields not readable through the connected MCP or CLI are reported as gaps or `unverifiable on this tier`; no direct HTTP token path was added (consistent with `meta-account-audit`).
- **No Hermes memory snapshots or setup-state.** Reference data lives only in gitignored `ad-runs/<run>/`; no `memory/accounts` store was introduced.
- **No new subagent.** `meta-reviewer` was extended instead of adding an overlapping launch reviewer; runtime read-back assertions remain agent workflow checks, matching the existing workspace pattern.
- **Retirement media delete depends on backend capability.** If the connected backend has no media delete, uploaded media is reported `retained` rather than claiming cleanup complete.
