# OpenCode Meta Ads System — Project Instructions

## Workspace

This is an OpenCode Meta Ads operating workspace adapted from the `bosar-academy/cc-meta-ads-system` bundle. Full design, contracts, and acceptance criteria are in `docs/IMPLEMENTATION_SPEC.md`.

## Business context router

Read the relevant files before any strategy, creative, research, reporting, or account-audit task:

| Task | Read |
|---|---|
| Business identity / brand facts | `context/identity.md` |
| Audience / ICP | `context/audience.md` |
| Ad copy / voice | `context/voice.md`, `context/positioning.md`, `context/audience.md` |
| Strategy / campaign brief | all files in `context/` |
| Competitor research | `context/positioning.md`, `context/offers.md`, `context/audience.md` |
| Funnel / landing page | `context/funnel.md`, `context/offers.md`, `context/audience.md` |
| Proof / case studies | `context/results.md` |
| Offers / pricing | `context/offers.md`, `context/results.md` |
| Account audit / 90-day review | `tracking/tracking-config.md`, active strategy under `marketing/strategies/`, `context/identity.md`, `context/offers.md` |

Context files may be templates with `UNKNOWN` fields. Ask the user rather than inventing missing facts. Never overwrite existing business facts during scaffolding.

## Workflow phases and commands

1. `/meta-context` — business interview, fills `context/*.md`.
2. `/meta-research` — competitor discovery, outputs under `research/competitors/`.
3. `/meta-funnel` — funnel teardown, outputs under `research/funnels/`.
4. `/meta-strategy` — campaign strategy with YAML handoff under `marketing/strategies/`.
5. `/meta-creative` — creative plan/assets and manifest under `assets/creatives/`.
6. `/meta-tracking` — tracking readiness and non-secret `tracking/tracking-config.md`.
7. `/meta-preflight` — validate strategy, tracking readiness, approved creative manifest, and preflight; no writes.
8. `/meta-create-paused` — create only explicitly approved objects in `PAUSED` state with read-back verification.
9. `/meta-activate` — separate `scope: "activate"` approval for exact object IDs only.
10. `/meta-report` — read-only reporting under `reports/`.
11. `/meta-system` — orchestrates the phases and enforces gates. `/meta-ads` is the handoff alias for the strategy YAML marker.

### Optional read-only account audit

`/meta-audit` (`meta-account-audit`) is an optional diagnostic, not a numbered phase and not a replacement for `/meta-report`.

- Scope one connected Meta ad account. Confirm the account by name and ID when ambiguous; default to the last 90 complete days in the account timezone.
- Use only Meta list/get/insights reads. Never mutate entities, read `.env`, print tokens, or write raw payloads or signed media URLs.
- Measure creative coverage before analyzing copy: `requested = returned + missing + inaccessible`. Run `node scripts/meta-audit-coverage.mjs` when shell is available. Below 90% coverage, prefix findings `partial coverage` and label `audit PARTIAL`; completion is blocked until the user explicitly accepts the gap. Zero or unknown coverage is never completion.
- Write only to gitignored `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` using `templates/account-audit.md`; do not overwrite silently or write account data elsewhere.
- Treat the report as a dated snapshot. It cannot satisfy preflight, approve assets, establish tracking readiness, or authorize any live action.

Use `node scripts/validate-strategy.mjs <strategy.md>` while drafting a strategy (planned assets may warn until Phase 5). Use `--strict-assets` and `node scripts/validate-campaign-preflight.mjs <preflight.json>` after creative approval and before any Meta write. Campaign preflight requires a ready tracking config, an approved creative manifest, strict strategy assets, matching account/strategy/tracking values, aggregate budget within cap, and a matching `approval.plan_digest`; do not bypass these gates. Use `node scripts/validate-opencode.mjs` after editing `.opencode/`.

## Hard rules

- **Secrets never enter prompts, source, output files, or command arguments.** Only use environment variables or platform secret storage. Never print tokens. Do not put credentials in `tracking/tracking-config.md` or logs.
- **External effects need explicit approval, per scope:**
  - Paid research calls (for example a paid `meta-ads-library` MCP backend) require approval before running.
  - Image/video provider calls require approval and configured credentials.
  - Creating campaigns/ad sets/creatives/ads requires approval for `scope: "create-paused"`.
  - Activation, spend changes, pausing/deleting live objects require a separate explicit approval for `scope: "activate"` or the exact mutation.
- **Paused-first is enforced, not just requested.** Every create path must specify `PAUSED`. Verify returned status by re-reading from Meta. Never activate without separate explicit user confirmation after showing the exact object IDs and summary.
- **No invented facts or IDs.** Never fabricate interest IDs, pixel IDs, budget figures, competitor performance, or citations. Resolve Meta IDs from the actual account/provider.
- **Competitor longevity is a research signal, not proof of conversions or profitability.**
- **No unreviewed live writes.** Prefer read-only Meta access for reporting and account audits. Use `meta-reviewer` before campaign preflight sign-off.
- **Account audits are read-only and coverage-gated.** `/meta-audit` never creates, updates, pauses, activates, deletes, or changes budgets. It writes account data only under gitignored `reports/meta-account-audit/`, never asserts completion with incomplete creative coverage, and never satisfies preflight or activation approval.
- **Dashboard deployment is blocked.** Do not deploy `meta-ads-dashboard` as-is; its upstream auth and data-integrity issues are documented in `docs/DASHBOARD-READINESS.md`.
- **Tracking scope gap:** browser pixel, events, custom conversions, and UTMs are in scope; server-side CAPI is not configured unless separately implemented and verified.
- **Do not run the upstream master installer or copy its credential-handling prompt.** Use the OpenCode skills/commands in this workspace.
- **Windows-friendly paths:** use workspace-relative paths. Do not require bash-only commands for core checks.

## Subagents

- `meta-researcher` — read-only web research with evidence, no form submission.
- `meta-evidence-reviewer` — read-only review of funnel teardown evidence and citations.
- `meta-strategy-reviewer` — read-only review of strategy quality and handoff validity.
- `meta-reviewer` — read-only review of preflight safety and approval scope.

Subagents have fresh context: give them file paths and relevant evidence. The parent integrates and resolves conflicts.

## Validation

```bash
npm test
node scripts/validate-strategy.mjs templates/strategy-example.md
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-opencode.mjs
node scripts/meta-audit-coverage.mjs --requested 10 --returned 9 --missing 0 --inaccessible 1
```
