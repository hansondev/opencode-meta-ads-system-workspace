# OpenCode Meta Ads Workspace

## Purpose

This workspace is an OpenCode-compatible Meta advertising operating system adapted from the upstream `bosar-academy` nine-component Meta Ads bundle. It runs the workflow in gates:

```text
Business context -> Competitor research -> Funnel teardown -> Strategy
        -> Creative assets + Tracking readiness -> Paused campaign preflight
        -> Separate activation approval -> Measurement and reporting
```

## Read first

- `docs/IMPLEMENTATION_SPEC.md` — complete implementation specification and acceptance criteria.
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
| `/meta-creative` | `meta-ad-creative` | Plan and produce static creative assets |
| `/meta-tracking` | `meta-tracking-setup` | Configure pixel, events, conversions, and UTMs |
| `/meta-preflight` | `meta-campaigns` | Validate strategy, tracking, manifest, and preflight; present paused-creation preview with no writes |
| `/meta-ads` | `meta-campaigns` | Compatibility handoff alias for the `# READY FOR /meta-ads HANDOFF` block; routes to preflight and gated write commands |
| `/meta-create-paused` | `meta-campaigns` | Create approved objects in `PAUSED` state only after validated approval and preview |
| `/meta-activate` | `meta-campaigns` | Activate only exact approved object IDs with a separate `scope: "activate"` approval |
| `/meta-report` | `meta-report` | Read-only performance report and recommendations |
| `/meta-audit` | `meta-account-audit` | Optional read-only 90-day account audit with creative coverage and data gaps; private report under `reports/meta-account-audit/` |

## Local checks

```bash
npm test
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
node scripts/validate-opencode.mjs
node scripts/meta-audit-coverage.mjs --requested 10 --returned 9 --missing 0 --inaccessible 1
node scripts/competitor-discovery.mjs --help
```

## Environment

Copy `.env.example` only as a template for local credentials; never commit real secrets. It lists `META_ADS_ACCESS_TOKEN` (Meta MCP/tracking), optional `GEMINI_API_KEY` (creative provider), and Meta app values as needed. Competitor discovery uses the `meta-ads-library` MCP server configured in `opencode.json`; it compiles collected MCP evidence offline and needs no Apify token. The existing Meta MCP configuration is preserved. Live provider access is not required for local validation and is never exercised by tests.

## Dashboard

The upstream `meta-ads-dashboard` is not included or deployed here. Its auth/data issues remain a deployment blocker documented in `docs/DASHBOARD-READINESS.md`; use `/meta-report` locally until those gates are fixed.
