# Meta Performance Loop Adaptation (Hermes to OpenCode)

**Date:** 2026-12-26
**Source skill:** `meta-performance-loop` from `https://github.com/mrpaidsocial/hermes-ad-agent` (commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`, MIT, Kruse Media LLC)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `templates/`, `scripts/`, `tests/`, `docs/`, `AGENTS.md`, `README.md`, `.gitignore`)

## 1. What the upstream skill provides

- On-demand answers to performance questions ("how did my ads do last 30 days?", "which ads are winning?", "what's my CPA this week?", "should I kill any ads?") through either the Meta Ads MCP insights tools or the official Meta Ads CLI (`meta ads insights get --output json`).
- Auth-before-data discipline: account listing confirms the account by ID before any insights read, and a zero-row result is not a quiet window until that check passed.
- Goal-sourced judging: targets come from `BRAND.md` performance targets or the user's stated thresholds; classification into winner/loser/watch/insufficient data with a minimum-spend rule; no invented goals.
- Conversion semantics: only the configured conversion counts; a fallback action is reported separately with a `SEMANTIC MISMATCH` flag.
- A readable report with totals, verdict vs goals, top and bottom creatives, notable anomalies/errors, and 2 to 4 recommendations mapped to other skills.
- Read-only behavior: it never pauses, activates, edits, or creates anything itself; any action is a proposal requiring explicit confirmation and the acting skill.

## 2. Current system before this adaptation

The workspace already had:

- `meta-report` / `/meta-report` for read-only weekly/ad hoc reporting under `reports/<YYYY-MM-DD>-weekly-report.md`, reconciled against strategy thresholds and tracking config.
- `meta-account-audit` / `/meta-audit` for a read-only, coverage-gated 90-day audit written to private gitignored `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md`.
- `meta-campaigns` / `/meta-preflight` / `/meta-create-paused` / `/meta-activate` / `/meta-retire` with explicit approval gates, and `meta-ad-creative` / `human-ad-copy` / `nano-banana-image-ad` / `meta-tracking-setup` for upstream phases.

Gaps compared to `meta-performance-loop`:

| Gap | Before |
|---|---|
| On-demand performance Q&A | No dedicated entry point for quick winner/loser/CPA questions; `/meta-report` is the fuller weekly report |
| Auth-before-data gate | Reporting instructions required an adapter, but there was no explicit "connection check before any data / zero rows are not healthy" contract |
| Goal-sourced classification | No winner/loser/watch/insufficient-data classification against `kill_thresholds`/`scale_thresholds` with `after_spend_major` handling |
| Report shape | Weekly report template is long and reconciliation-heavy; no concise performance-check report template or private output path |
| Action mapping | Recommendations were listed, but not mapped in one place to the exact workspace commands/skills and confirmation gates |
| Structural check | No deterministic validator for the report's required sections, metadata labels, recommendation count, or secret/placeholder leakage |
| Independent review | No reviewer subagent dedicated to evidence grounding and zero-vs-UNAVAILABLE honesty for a performance check |
| `meta-report` backend wording | `meta-report` still allowed a direct Graph SDK/HTTP read-only credential path, which conflicted with the workspace hard rule and the new skill's MCP/CLI-only rule |

## 3. Mapping: upstream Hermes concept to current OpenCode system

| Upstream `meta-performance-loop` | Workspace adaptation |
|---|---|
| Workspace root from `$HERMES_HOME/.../setup-state.json` | This repository's workspace root; workspace-relative paths only; no setup-state file |
| Meta MCP insight tools (`ads_insights_*`) / `meta ads insights get` | Same, detected live from the configured `meta-ads` MCP tool list or the official `meta` CLI; live tool names and `--help` override documented names |
| `BRAND.md` `## Performance Targets` / `## Meta Assets` / `## Budget Guardrails` | `tracking/tracking-config.md` (account, timezone, currency, configured conversion, attribution, UTMs) + active strategy `strategies/<strategy-id>/strategy.md` (`kill_thresholds`, `scale_thresholds`, `currency`, `promoted_object`); there is no standalone `BRAND.md` |
| `BRAND.md` "Meta token expires" line and `onboarding_doctor.py --meta-token-check` | Not imported; no `.env` reads and no token-expiry source. Auth failures are reported with exact error and stop |
| `memory/accounts/act_<ACCOUNT_ID>.md` account memory | Optional readable hint only: `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` (private, gitignored) using its Audit Metadata, Account Snapshot, Performance, Top Performers, Creative and Copy Inventory, and Learnings for New Ads sections; dated context, never a target |
| Hermes cron / scheduled check-ins | Not imported; this skill is on-demand only. Recurring reporting stays with external scheduler + `/meta-report`; no scheduler is configured |
| Provider credit/usage details | Recommendation routes to `/meta-creative` (`meta-ad-creative`, optional `nano-banana-image-ad` or `chatgpt-image-ad` adapters and their prompt/cost approval gates); no fixed credit rates or provider config imported |
| Acting skills (`meta-ad-launcher`, image-generation skills, `human-ad-copy`) | Workspace workflows: `/meta-creative`, `/meta-copy`, `/meta-preflight`, `/meta-create-paused`, `meta-campaigns` gated mutation, `/meta-activate`, `/meta-retire`, `/meta-audit`, `/meta-report` |
| Direct Graph API/token alternatives | Excluded; reads use the connected `meta-ads` MCP or official `meta` CLI only, never `.env` reads or Graph HTTP calls |
| Freeform report under `reports/` | Private gitignored `reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md` from `templates/performance-check.md`, validated by `scripts/validate-performance-report.mjs` and reviewed by read-only `meta-performance-reviewer` |

## 4. Workflow integration

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional) -> /meta-script (optional) -> /meta-creative
    -> /meta-tracking -> /meta-preflight -> /meta-create-paused
    -> /meta-activate (separate approval)
    -> /meta-performance (on-demand read-only check; saves private report)
    -> /meta-report (fuller weekly/ad hoc report)
    -> /meta-audit (optional 90-day baseline refresh)
    -> /meta-retire (explicit run-owned cleanup)
```

Rules preserved:

1. **Read-only.** `/meta-performance` never pauses, activates, edits, creates, or scales anything; all recommendations are unexecuted proposals with exact acting workflows and confirmation gates.
2. **No direct Graph path or secrets.** Only the connected `meta-ads` MCP tools or official `meta` CLI; never read `.env`, print tokens, or write signed URLs/raw payloads.
3. **Goals are sourced.** A user-stated target first, else the active strategy's `kill_thresholds`/`scale_thresholds`; if neither exists, present raw numbers and ask. Currency mismatch marks thresholds not evaluable.
4. **Auth before data.** Account listing confirms the account by name and ID before any insights read; failed/missing reads are `UNAVAILABLE — <reason>`, never `0`.
5. **Private report output.** Reports live under gitignored `reports/meta-performance/`, are never silently overwritten, and are validated by `scripts/validate-performance-report.mjs`.
6. **No new provider or scheduler.** Existing `opencode.json` MCP config is unchanged; no Hermes installer or cron is required.

## 5. Contracts added or updated

- **Skill:** `.opencode/skills/meta-performance-loop/SKILL.md` defines the read-only loop, backend reference, goal classification, report shape, action mapping, and pitfalls.
- **Command:** `.opencode/commands/meta-performance.md` invokes the skill, runs the connection check and report validation, dispatches the reviewer, and requires separate approval for any live action.
- **Template:** `templates/performance-check.md` (placeholders) and `templates/performance-check.example.md` (fixture used by tests and validator).
- **Validator:** `scripts/validate-performance-report.mjs` checks required sections, required metadata labels, 2 to 4 numbered recommendations, "No action below has been executed" wording, unresolved placeholders, and credential-like content; exit 0 pass, 1 findings, 2 input error.
- **Reviewer:** `.opencode/agents/meta-performance-reviewer.md` is read-only (`mode: subagent`, denies edit/shell/web/subagent/external_directory/glob/grep and secret reads) and reviews evidence grounding, auth-before-data, zero-vs-UNAVAILABLE, conversion semantics, threshold math, and approval safety.
- **Existing reporting alignment:** `.opencode/skills/meta-report/SKILL.md` and `.opencode/commands/meta-report.md` now use the same MCP/CLI-only read route (no Graph SDK/HTTP credential path) and cross-link `/meta-performance` for quick on-demand questions.
- **Orchestrator:** `.opencode/skills/meta-system/SKILL.md` adds the 8b performance-check status, rule 3d, delegation, and next-phase routing.
- **Validator registration:** `scripts/validate-opencode.mjs` now expects `meta-performance-loop` skill, `meta-performance` command, and `meta-performance-reviewer` agent with web denies.
- **Privacy:** `.gitignore` adds `reports/meta-performance/`.
- **Docs:** `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, and `docs/UPSTREAM-REVISIONS.json` updated.

## 6. Files added or changed

| Path | Purpose |
|---|---|
| `.opencode/skills/meta-performance-loop/SKILL.md` | Adapted read-only on-demand performance loop |
| `.opencode/commands/meta-performance.md` | New command entry point |
| `.opencode/agents/meta-performance-reviewer.md` | Read-only report reviewer subagent |
| `templates/performance-check.md` | Report template |
| `templates/performance-check.example.md` | Fixture example |
| `scripts/validate-performance-report.mjs` | Deterministic report validator |
| `scripts/validate-opencode.mjs` | Registers new skill/command/agent and denies |
| `tests/meta-performance-loop.test.mjs` | Adaptation, validator, wiring, and safety guard tests |
| `.opencode/skills/meta-report/SKILL.md`, `.opencode/commands/meta-report.md` | Align backend rules and cross-link `/meta-performance` |
| `.opencode/skills/meta-system/SKILL.md` | Orchestrator phase, rule, delegation, next phase |
| `.gitignore` | Ignore private `reports/meta-performance/` |
| `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `docs/UPSTREAM-REVISIONS.json` | Router, docs, spec, pinned upstream record |
| `docs/META-PERFORMANCE-LOOP-ADAPTATION.md` | This document |

## 7. Known limits and deliberate gaps

- **No dedicated pause or budget command.** The workspace has gated activation (`/meta-activate`) and retirement (`/meta-retire`) commands, but no standalone `/meta-pause` or `/meta-budget` command. Recommendations for pausing a loser or shifting budget are explicitly unexecuted and require separate exact-mutation approval with object IDs through the `meta-campaigns` gated mutation wording only.
- **No scheduler/cron.** Recurring reports are not implemented by this adaptation; `/meta-performance` is on-demand only.
- **Validator is structural.** `validate-performance-report.mjs` checks structure, metadata labels, recommendation count, unexecuted wording, placeholders, and secret-like patterns; it cannot prove a number came from Meta. That is the reviewer's job with supplied query evidence.
- **No live calls in tests.** All tests and fixtures are offline; no Meta, MCP, provider, or cron calls run.
- **Optional baseline is dated context.** A `reports/meta-account-audit/` report may inform comparison only; it never replaces a target or satisfies preflight.
- **`reports/meta-performance/` is private/gitignored.** If the team needs versioned reports, that requires a deliberate change to the privacy contract.

## 8. Verification

```bash
node scripts/validate-performance-report.mjs templates/performance-check.example.md
node scripts/validate-opencode.mjs
npm test
```

Results observed on 2026-12-26 (offline, no live Meta/provider calls):

- `node scripts/validate-performance-report.mjs templates/performance-check.example.md` -> `OK: performance report passes structural/safety checks` (exit 0). The placeholder template `templates/performance-check.md` is intentionally rejected until filled.
- `node scripts/validate-opencode.mjs` -> `OK: 14 skill(s), 17 command(s), 8 agent(s)` (exit 0).
- `node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets` -> `OK: templates/strategy-example.md (0 warnings)`.
- `node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json` -> `OK: templates/campaign-preflight.example.json (allowed=true, 1 campaign(s))`.
- `node scripts/validate-production-plan.mjs templates/production-plan-example.md` -> exit 0.
- `npm test` -> 143 tests, 143 pass, 0 fail (includes 7 new `tests/meta-performance-loop.test.mjs` tests).
- `npm run validate:performance` -> exit 0.
