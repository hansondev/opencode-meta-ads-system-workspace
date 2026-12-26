# Human Ad Copy Adaptation (Hermes to OpenCode)

**Date:** 2026-12-25
**Source skill:** `human-ad-copy` from `https://github.com/mrpaidsocial/hermes-ad-agent` (MIT, Kruse Media LLC)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `context/`, `marketing/`, `assets/`, `scripts/`, `templates/`)

## 1. What the upstream skill provides

- A claim ledger built before drafting, so every material claim traces to a receipt.
- 15 direct-response frameworks and an angle-diversity rule for variant sets.
- A hard no-em-dash rule (U+2014) and an editorial AI-tell checklist.
- A standard 5 primary texts / 5 headlines / 3 descriptions pool intended for ONE flexible ad unit per media asset (`asset_feed_spec`), never five separate ads.
- A deterministic validator with HARD vs REVIEW findings.
- Verbatim copy approval bound to a content hash; any edit requires a new version and approval.

## 2. Gaps in the OpenCode workspace before this adaptation

| Gap | Before |
|---|---|
| No dedicated copy skill/command | Copy was embedded in `meta-ad-strategy` prose and strategy YAML |
| Single-variant contract | Each creative allowed one `primary_text`, one `headline`, optional `description` |
| No copy validator | No mechanical em-dash, duplicate, near-duplicate, AI-tell, or length checks |
| No claim ledger or copy approval artifact | Copy approval lived only in the strategy/preflight flow |
| No flexible 5/5/3 pool | Launcher had no `copy_pool` contract to build one flexible ad unit |
| No dedicated copy reviewer | Existing reviewers covered strategy, evidence, and preflight only |
| Platform mismatch | Upstream referenced Hermes `BRAND.md`, setup-state, `~/.hermes` paths, Python `validate_copy.py` |

## 3. Mapping: upstream Hermes concept to current OpenCode system

| Upstream | Workspace adaptation |
|---|---|
| Workspace root from `$HERMES_HOME/.../setup-state.json` | Current OpenCode workspace root; workspace-relative paths only |
| `BRAND.md` | `context/*.md` (`voice.md`, `positioning.md`, `audience.md`, `offers.md`, `results.md`, `frameworks.md`); `UNKNOWN` fields are gaps, never claims |
| `memory/accounts/act_<ACCOUNT_ID>.md` | Optional private `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` (gitignored); used for style/angle only, never as a claim source |
| `meta-ad-launcher` handoff + Copy approval gate | `meta-campaigns` + `/meta-preflight` preview and `plan_digest`; copy handoff artifact in `strategies/<strategy-id>/copy-handoff.md` |
| `human-ad-copy/scripts/validate_copy.py` | Zero-dependency Node port at `scripts/validate-copy.mjs` (Windows-first, Node >= 20); no Python dependency |
| Approval content hash | `stats.copy_hash` (`sha256:` of canonical copy fields) in the handoff block; strategy `plan_digest` additionally binds the full strategy/manifest/tracking/preflight bundle |
| Copy block | `templates/copy-handoff.template.md`; `SKILL.md` defines the verbatim approval block |
| Slash invocation | `/meta-copy` command (`.opencode/commands/meta-copy.md`) |
| Skill folder | `.opencode/skills/human-ad-copy/SKILL.md` with `references/frameworks.md`, `references/ai-tells.md`, `LICENSE.md` |
| No dedicated reviewer | Read-only `.opencode/agents/meta-copy-reviewer.md` |

## 4. Workflow integration

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional copy write/revise + validate + explicit approval)
    -> /meta-creative -> /meta-tracking -> /meta-preflight
    -> /meta-create-paused (PAUSED only) -> /meta-activate (separate approval)
```

1. `/meta-copy` reads `context/`, the target strategy, optional playbook section 3, and optional account audit memory.
2. It builds the claim ledger, drafts 5/5/3, runs `node scripts/validate-copy.mjs logs/copy-validation.json --output json`, requires `hard_count: 0`, records every REVIEW finding with disposition, and runs `meta-copy-reviewer`.
3. It presents the full handoff block verbatim with `Content hash (sha256)` and asks for explicit approval of that exact version.
4. After approval, it writes `copy-handoff.md` and syncs the paired strategy creative(s): `primary_text` = body 1, `headline` = headline 1, `description` = description 1, plus optional `copy_pool` with the full 5/5/3 arrays. No other strategy field changes. The strategy validator is re-run.
5. Downstream: `meta-ad-creative` uses the approved copy as source of truth; `meta-campaigns` builds ONE flexible ad unit per media asset with all 5/5/3 variants (`asset_feed_spec`), blocks or asks the user if the interface cannot, and never splits into five ads. Any copy edit changes the copy hash and invalidates the preflight `plan_digest`.

## 5. Contracts added

- **Copy handoff block:** offer/destination, CTA type, media pairing, ad structure, content hash, 5 primary texts, 5 headlines, 3 descriptions, Validation with hard/review findings and dispositions, optional claims to verify, version/approval wording.
- **Strategy YAML optional `copy_pool`:** exactly 5 `bodies`, 5 `titles`, 3 `descriptions`; scalar `primary_text`/`headline`/`description` must equal the first item of each array; no em dashes in creative copy or `copy_pool`.
- **Preflight digest:** unchanged mechanism (`computePreflightDigest` already hashes strategy content), so synced copy is automatically bound; a copy edit invalidates approval.

## 6. Files added or changed

| Path | Purpose |
|---|---|
| `.opencode/skills/human-ad-copy/SKILL.md` | Adapted skill instructions |
| `.opencode/skills/human-ad-copy/references/frameworks.md` | 15 reusable frameworks (upstream) |
| `.opencode/skills/human-ad-copy/references/ai-tells.md` | AI-tell rules adapted to workspace paths |
| `.opencode/skills/human-ad-copy/LICENSE.md` | MIT license and adaptation note |
| `.opencode/commands/meta-copy.md` | `/meta-copy` workflow command |
| `.opencode/agents/meta-copy-reviewer.md` | Read-only copy reviewer subagent |
| `scripts/validate-copy.mjs` | Node copy validator (HARD/REVIEW, exit codes, copy hash) |
| `scripts/validate-strategy.mjs` | Optional `copy_pool` validation, scalar consistency, no em dash |
| `scripts/validate-opencode.mjs` | Enforces new skill, command, agent permissions |
| `templates/copy-handoff.template.md` | Handoff artifact template (kept apart from the per-strategy `copy-handoff.md` artifact) |
| `tests/validate-copy.test.mjs` | Copy validator tests |
| `tests/validate-strategy.test.mjs` | `copy_pool` and em-dash tests |
| `tests/validate-opencode.test.mjs` | Missing copy skill/command/agent test |
| `tests/validate-campaign-preflight.test.mjs` | End-to-end `copy_pool` preflight and stale-digest test |
| `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md` | Router, command docs, specification |
| `meta-system`, `meta-ad-strategy`, `meta-ad-creative`, `meta-campaigns`, `meta-reviewer` | Workflow integration references |

## 7. Verification

```bash
npm test
node scripts/validate-opencode.mjs
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-copy.mjs --help
```

## 8. Known limits

- No live Meta, provider, or paid calls were made or are made by these scripts.
- Actual brand copy requires filled `context/` facts; template `UNKNOWN` fields are surfaced, not guessed.
- `meta-campaigns` flexible-unit creation is enforced as an agent workflow contract, not by an executable Meta writer; the workspace has no live Meta writer code.
- The Node validator ports Python `difflib.SequenceMatcher.ratio()` matching-block logic for the editorial near-duplicate heuristic; covered by parity tests for known ratios and false-positive boundaries.
- Reviewer subagents are prompt-level checks, matching the existing workspace pattern.
