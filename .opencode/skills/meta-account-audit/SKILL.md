---
name: meta-account-audit
description: Read-only 90-day Meta Ads account audit covering structure, settings, creative and copy coverage, performance, and data gaps. Use when the user asks to audit an ad account, study its past ads, review account structure, or build or refresh account memory. Never changes Meta entities or satisfies campaign preflight or activation approval.
---

# Meta Account Audit (Read-Only)

Inspect one connected Meta ad account over a bounded window and write one private,
source-backed audit report. This is an optional diagnostic, not a mandatory phase
in `/meta-system` and not a replacement for `/meta-report`.

Adapted for this workspace from `mrpaidsocial/hermes-ad-agent`
`skills/account-audit` at commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`
(MIT). The upstream commit is recorded in `docs/UPSTREAM-REVISIONS.json`. This
version deliberately omits Hermes setup, agent memory, direct Graph API tokens,
and rebuild/mirror snapshots. Do not run the upstream installer or copy its
credential-handling instructions.

## Hard rules

- **Read-only without exception.** Use only list, get, account-metadata, and
  insights reads. Never create, update, pause, activate, archive, delete, or
  change budgets, bids, targeting, or audiences. If the user asks for a change,
  record it as an unexecuted recommendation and hand it to the existing
  `/meta-preflight` or separately approved write workflow. This skill has no
  write path.
- **No secrets or signed URLs.** Use the connected Meta integration. Resolve the non-secret `META_ADS_ACCOUNT_ID` only through `node scripts/workspace-account.mjs read`; never read `.env` directly, request a token in chat, print a credential, or write a signed media URL to the report. Record a media ID or hash instead. Do not call direct Graph API URLs or add a direct HTTP credential path in this version.
- **Never invent a value.** Every metric, name, ID, copy line, and setting comes
  from a result returned in this session. Use `UNAVAILABLE — <reason>` for a
  failed or unsupported read and `N/A` only for an undefined rate. A real `0` is
  valid only when the source explicitly returned zero. Missing metadata is
  `UNKNOWN`, not a default.
- **Coverage before creative conclusions.** Count distinct requested creative IDs
  and apply the coverage gate below before reading or summarizing any copy. Zero
  requested or zero returned means no creative analysis. Below the 90% policy
  threshold, every creative finding is prefixed `partial coverage`, the audit is
  labeled `audit PARTIAL`, and completion is blocked until the user explicitly
  accepts the gap in this conversation.
- **No completion by assertion.** Say `audit complete` only when the coverage
  gate passes, every required section is backed by returned data, and no material
  section is a data gap. Otherwise say `audit PARTIAL` and name the gap. Never
  call a partial audit complete because a tool call succeeded.
- **Snapshot, not approval.** The report is a dated observation. It cannot
  satisfy campaign preflight, approve creative assets, establish tracking
  readiness, or authorize any live action. Missing settings remain gaps, never
  inferred defaults or automatic rebuild inputs.
- **Report data stays private.** Write account details only under
  `reports/meta-account-audit/`, which is gitignored. Never write account IDs,
  names, targeting, copy, or metrics into skills, templates, README, logs, or
  global agent memory. Never silently overwrite an existing report.
- **No live account, no audit.** In demo/template-only mode or when no
  read-only Meta tool is connected, stop with the missing prerequisite. Do not
  create a fabricated account report.

## Inputs to load

Read `AGENTS.md` first. Resolve the workspace's single account with
`node scripts/workspace-account.mjs read`; if missing or invalid, stop and route
to `templates/pre-setup-prompt.md`. Never read `.env` directly. Then read only
what exists for this account:

1. `context/identity.md` and `context/offers.md` to name the business and offer.
   Template `UNKNOWN` values are gaps, not facts.
2. `tracking/tracking-config.md` for the configured account ID, timezone,
   currency, pixel, conversion event/ID, and attribution window.
3. The active strategy under `strategies/<id>/strategy.md` for a
   confirmed conversion target, thresholds, budget context, and campaign names.

Do not read `.env` directly or any credential file. Missing context files limit the
affected checks but do not block an account-only audit.

## Backend and scope

1. **Discover live read-only tools.** Use the connected `meta-ads` integration
   configured in `opencode.json` (in OpenCode it is available through the
   `meta-ads` MCP namespace). Tool names can be prefixed or vary by server
   version; discover the live tools instead of assuming a name from an upstream
   document. Use the closest read-only equivalent for accounts, entities,
   creatives, insights, errors, and metadata. If only write tools or no Meta
   tools are available, stop and say Meta is not connected for a read-only audit.
   Never ask the user to paste a token.
2. **Follow required read-only follow-ups.** If a Meta tool returns
   `next_actions.actions`, process the queue in ascending step order. Call only
   actions marked `read_only=true` and `requires_user_confirmation=false`.
   Never execute a confirmation-required action; record it as not executed.
3. **Confirm configured account scope.** Resolve `META_ADS_ACCOUNT_ID` with the
   helper. List accounts read-only and require that exact ID to appear; read its
   metadata to confirm the name. Do not select by display name alone. If the
   configured ID is absent, or the user or an existing tracking/strategy record
   points to a different account, stop and report the single-account mismatch;
   use a fresh clone for another account.
4. **Set the window.** Default to the last 90 complete days in the ad account
   timezone once account metadata provides it. If the user gave dates, use those
   and record the timezone basis. If timezone cannot be established, record
   `UNKNOWN` and do not assume UTC or silently shift date boundaries.
5. **Bound the collection.** Cover all ACTIVE ads first, then remaining ads
   ranked by observed window spend. If more than roughly 200 ads are in scope,
   cover the top spenders individually and record the cap/exclusions in Data
   Gaps. Account and campaign totals may still come from complete rollups; do not
   imply capped ad-level rows represent every ad. Paginate lists and insights
   until paging is exhausted. If any query cannot exhaust paging, mark the
   affected section `PARTIAL` and do not present it as complete.

## Workflow

### 1. Reconcile source identity

Read account metadata: ID, name, timezone, currency, account status. Record the
reconciliation table in the report: account ID, timezone, currency, requested
window, attribution setting/window, and configured conversion. Label each
`MATCH`, `MISMATCH`, or `UNKNOWN` with the source. Mark the collection timestamp
in UTC. Record only the adapter/tool name and credential type; never a secret.

### 2. Map structure and settings

Pull campaigns, then ad sets, then ads in scope. Record:

- Campaign: name, ID, objective, buying type, status/effective status, budget
  mode (CBO if campaign carries a budget, otherwise ABO), budget amount in the
  account currency, bid strategy, schedule, special ad categories.
- Ad set: name, ID, parent, status, optimization goal, billing event, budget,
  bid strategy/amount, schedule, promoted pixel and conversion event, attribution
  if returned, placements and effective placement echoes if returned, targeting
  spec (geos, age, gender, custom audiences, exclusions, detailed targeting),
  learning-stage information.
- Ad: name, ID, parent, status/effective status, creative ID, destination or
  conversion domain, tracking specs if returned, schedule.

Keep money values as returned by the live adapter. Do not guess minor-unit
conversion: where an adapter returns formatted currency and the underlying
minor-unit integer is unavailable, record the formatted value and `UNITS
UNKNOWN` rather than inventing a number. Distinguish absent fields from
returned defaults/echoes. Record observed naming conventions.

Write `## Structure Map` and `## Settings Inventory` from returned records only.
Put targeting patterns in `## Targeting Playbook` without recommending changes
that the evidence does not support.

### 3. Measure creative coverage before analysis

Use the exact procedure below before reading copy or forming a creative finding:

1. From each in-scope ad, resolve its creative ID. De-duplicate the IDs; this
   count is `requested`.
2. Pull creatives in bounded batches, following pagination. Inspect each
   response's actual key shape and normalize stringified JSON. Never assume a
   key from another server version; a key mismatch that returns no records is a
   collection failure, not zero creatives.
3. Retry only a failed batch once after a short pause. If it still fails, count
   its IDs as `inaccessible`; do not restart already successful batches.
4. Count distinct requested IDs actually received with a matching ID as
   `returned`. Count absent successful IDs as `missing`. Count IDs returned
   more than once as `duplicate`, but count them once in `returned`.
5. Check `requested = returned + missing + inaccessible`. If it does not
   reconcile, stop creative analysis and fix collection; never guess what was
   lost.

Run the deterministic gate when Node is available:

```bash
node scripts/meta-audit-coverage.mjs --requested <n> --returned <n> --missing <n> --inaccessible <n> --duplicate <n>
```

Add `--accepted-by-user` only after the user explicitly accepts a coverage gap
in this conversation. Record `accepted-by-user: yes` and the date in Audit
Metadata. If shell is unavailable, compute and record the same fields yourself;
never skip the gate. The helper's `completionLabel` is a ceiling, not a
substitute for checking the rest of the report: a coverage pass alone never
proves the whole audit is complete.

Coverage policy:

| Gate status | Creative analysis | Required label / action |
|---|---|---|
| `INVALID_COUNTS` | None | Fix the collector; completion blocked regardless of acceptance |
| `NO_CREATIVES_IN_SCOPE` | None | Section `NOT EVALUABLE — no creatives in scope`; `audit PARTIAL` unless the user accepts the gap |
| `NO_COVERAGE` | None | Section `UNAVAILABLE — 0 of N creatives returned`; no copy claims; `audit PARTIAL` unless the user accepts the gap |
| `PARTIAL_COVERAGE` (`returned / requested < threshold`) | Returned records only | Prefix every finding `partial coverage`; `audit PARTIAL`; completion blocked until explicit acceptance |
| `COVERAGE_OK` (`>= threshold`) | Returned records only | Continue; still list missing/inaccessible IDs in Data Gaps |

The default threshold is 90% of requested. Any other threshold is a user
override recorded in Audit Metadata. For every status, record the counts, gate
status, threshold, `canAnalyzeCreative`, and acceptance. Do not write "audit
complete" for a partial coverage gate even after acceptance; acceptance only
allows the partial report to be finalized.

### 4. Inventory creative and copy

Only when `canAnalyzeCreative` is true, record for returned creatives: creative
ID, linked ad IDs, format (image, video, carousel, dynamic/flexible), every
primary-text variant, headline, description, CTA, and destination URL verbatim,
typos included. A multi-variant creative is one creative with all variants under
it. Record media IDs or hashes, never signed media URLs. Attribute every pattern
claim to specific returned creative IDs; remove a claim that has no traceable
record. If copy is absent from returned records, write `UNAVAILABLE`.

### 5. Pull performance

Pull the explicit window (default last 90 days):

- Account-level totals and trend: spend, impressions, clicks, CTR, CPC, CPM,
  reach, frequency, conversions, cost per conversion, purchase ROAS where
  available.
- Per-campaign totals and status.
- Per-ad rows for in-scope ads, ranked by spend and by the goal metric.
- Breakdowns by age/gender, placement, device platform, and country when the
  live tool supports them. Record unsupported breakdowns in Data Gaps.

Apply the same conversion semantics as `meta-report`: only the configured
conversion action counts as the configured conversion; if absent from
`actions[]`, report it `UNAVAILABLE`, keep any fallback action separately
labeled, and flag `SEMANTIC MISMATCH`. Never merge fallback actions into the
target conversion.

Choose the goal metric honestly: use the metric tied to a confirmed strategy or
tracking target when one exists; otherwise infer from the dominant objective by
spend and label it `inferred, not user-confirmed`. Do not invent thresholds.
State the rule used.

Write `## Performance`, `## Top Performers`, `## Underperformers and Fatigue`,
and `## Breakdown Analysis` only from returned rows. Never name a winner from
insufficient spend, sample, or incomplete coverage. Treat rising frequency,
falling CTR, rising CPM, or rising cost as signals for review, not proof of
cause or future performance.

### 6. Distill findings and write the report

Use `templates/account-audit.md` and write to:

```text
reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md
```

Create the private directory if needed. If that exact file exists, do not
overwrite it silently: use a `-2`, `-3`, ... suffix or ask before replacing. The
entire `reports/meta-account-audit/` tree is gitignored. Never write raw Meta
payloads, access tokens, signed URLs, or audit data anywhere else.

Write incrementally from the returned evidence so a large account does not
lose data. Fill every template section or mark it `UNAVAILABLE — <reason>` or
`NOT EVALUABLE — <reason>`. Include a severity, evidence/source, coverage or
data status, limitation, recommendation, and approval requirement for each
finding:

- **Critical** — likely immediate data/revenue risk; review now.
- **High** — material performance or tracking risk; review within 7 days.
- **Medium** — optimization opportunity; review within 30 days.
- **Low** — best-practice or minor improvement.

Do not claim a cause from correlation. Separate **recommendations** from
**approval-needed next actions**; every live action is unexecuted.

### 7. Self-check and summarize

Before finishing, verify:

- Account ID/name, window, timezone, currency, adapter, and collection time
  are recorded; any mismatch is flagged.
- Every KPI has a source, window, and `COMPLETE`, `PARTIAL`, or `UNAVAILABLE`
  status; no failed read is shown as zero.
- Conversion action is explicit; fallback actions are separate.
- Creative coverage counts reconcile and the gate's `completionLabel` is
  respected; zero/partial coverage has no invented copy claims.
- Missing fields, pagination failures, caps, and unsupported breakdowns are in
  Data Gaps.
- No token, secret, signed URL, or account data appears outside the private
  audit tree.
- Recommendations are unexecuted and do not claim to grant approval.

Give a short plain-language summary: account name and ID, window, backend,
90-day spend, what is running, the coverage line, top 2–3 performers with
numbers, biggest learnings, data gaps, and the private report path. Do not paste
the whole report or raw payloads. End with `audit complete` or `audit PARTIAL`
plus the material gap.

## Downstream use

Only the report's coverage gate and data gaps are safe to consult before
strategy or creative work. A future `/meta-strategy`, `/meta-creative`, or
`/meta-report` run may read the latest audit as a dated hint, but must verify
live state and user-confirmed facts first. An audit never bypasses the existing
tracking, approved-asset, preflight, or separate activation requirements.

## Adapting upstream later

When refreshing this skill from upstream, review its current `account-audit`
`SKILL.md`, `references/memory-template.md`, and `references/rebuild-fields.md`
against this workspace's hard rules. Keep exact-rebuild/mirror behavior out
unless a separate approved plan adds safe snapshot storage and a verified writer;
the upstream CLI/Graph write path and Hermes memory steps are not compatible
with this workspace's gates.
