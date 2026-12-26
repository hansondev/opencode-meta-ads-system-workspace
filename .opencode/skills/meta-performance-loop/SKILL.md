---
name: meta-performance-loop
description: >-
  Answers on-demand Meta ads performance questions through whichever Meta
  backend is connected (the `meta-ads` MCP insights tools or the official
  Meta Ads CLI `meta ads insights get`): pulls spend, results, CPA, ROAS, and
  trend data for a chosen window, compares the numbers against the user's own
  strategy thresholds or stated goals, ranks top and bottom creatives, and
  returns a readable report with 2 to 4 concrete recommendations mapped to
  other workspace skills and commands. Read-only: it never pauses, activates,
  edits, or creates anything itself. Use when the user asks "how did my ads do
  last 30 days?", "check my ad performance", "which ads are winning?", "what's
  my CPA this week?", "are my ads profitable?", "give me a performance
  report", or "should I kill any ads?".
---

# Meta performance loop

Answer performance questions with numbers the Meta tools (the `meta-ads` MCP
server or the official Meta Ads CLI) actually returned, judged against the
user's own goals, and finish with recommendations the user can act on in one
reply. You do not change anything on Meta from inside this skill.

This skill is the on-demand, read-only check. For a scheduled or fuller weekly
report with the reconciliation and threshold matrix in
`templates/weekly-report.md`, use `meta-report` / `/meta-report`; for a
90-day private account baseline, use `meta-account-audit` / `/meta-audit`.

## Hard rules

1. **Read-only.** Never call `ads_activate_entity`, `ads_update_entity`, or
   any `ads_create_*` MCP tool, never run any `meta ads ... update`, `create`,
   or `delete` CLI command, and never call any image or video provider. When a
   recommendation involves a live change, present it as an unexecuted proposal.
   It happens only after the user explicitly confirms in a live conversation
   and the acting workspace workflow (`meta-campaigns` gated mutation or
   `/meta-preflight` -> `/meta-create-paused`, `/meta-activate`, `/meta-retire`)
   runs. Never use a direct Graph API HTTP call or a `.env` token path.
2. **Never fabricate a number.** Every metric in the report came from a result
   the Meta tools actually returned in this session. No estimates presented as
   measurements, no filled-in gaps, no invented benchmarks or targets. If a
   metric is missing, a tool failed, or the backend has no tool for it, say
   exactly that. Use `UNAVAILABLE — <reason>` for a failed/absent read, `N/A`
   only for a mathematically undefined rate, and a real `0` only when the
   source explicitly returned zero.
3. **Goals come from the user, not from you.** Judge performance against (in
   this order): targets the user states in this conversation (record the exact
   wording and value), then the active strategy's `kill_thresholds` and
   `scale_thresholds` in `strategies/<strategy-id>/strategy.md`. Each
   threshold carries the metric, a numeric ceiling (`ceiling_major`) or floor
   (`floor`), and a minimum spend (`after_spend_major`) before it applies. The
   strategy's `currency` must match the account currency from
   `tracking/tracking-config.md` / the account listing; on a mismatch, flag
   `CURRENCY MISMATCH` and mark the strategy thresholds `NOT EVALUABLE` rather
   than comparing across currencies. If the user named no strategy and several
   exist under `strategies/`, ask which one applies; never guess. If
   neither a user target nor a usable strategy threshold exists, present the
   raw numbers, say you have no target to judge against, and ask for one. Do
   not silently infer a profitability goal.
4. **Name the conversion.** "Results" is ambiguous. Resolve the configured
   conversion from `tracking/tracking-config.md` and the strategy's
   `promoted_object.custom_conversion_id` (or a named standard event only when
   that is the configured target), record its exact action type, and label it
   in the report. Only the configured conversion counts as the result. A
   fallback action such as `offsite_conversion.fb_pixel_lead` is reported
   separately under its own label and never merged or summed in. If the
   configured action is absent from `actions[]` while a fallback exists, flag
   `SEMANTIC MISMATCH`.
5. **No implied causality.** Aggregate performance ranks an ad; it does not
   prove which creative element caused the result. Phrase recommendations as
   tests, not verdicts.
6. **State the window, timezone, currency, and attribution.** Every reported
   number carries its date range and source. Meta reports in the ad account's
   currency and timezone; compute inclusive date boundaries in the account
   timezone, not the server or UTC date. Never compare volume totals across
   unequal-length windows; compare efficiency metrics (CPA, ROAS, CTR) only.
7. **Auth before data, and empty is not healthy.** The first call of every
   check is a connection check: resolve the workspace's single account with
   `node scripts/workspace-account.mjs read`, list ad accounts, and confirm that
   exact ID appears by name and ID. Stop on a missing/placeholder ID, an absent
   account, or a mismatch with `tracking/tracking-config.md` or the strategy.
   Never switch to another account from the list. Only after that
   check passes in this session can a zero-row insights result be reported as
   "no delivery in the window". Before it, the honest reading is "could not
   verify the connection". On an auth failure, state the exact error, stop, and
   never present an empty table as a quiet day.
8. **Secrets never appear anywhere.** Do not read `.env` directly, ask for a token in
   chat, print, echo, log, or paste a token, `Authorization` header, signed
   URL, or raw credential. Only `node scripts/workspace-account.mjs read` may
   resolve the non-secret account ID from `.env`. If credentials are missing,
   say what connection is needed and stop.

## Prerequisites

- **Meta backend connected.** Detect it in this order:
  1. If the live tool list contains the workspace `meta-ads` MCP tools (their
     names may carry a runtime/namespace prefix; the server-native names are
     `ads_get_ad_accounts`, `ads_get_ad_entities`, `ads_insights_performance_trend`,
     `ads_insights_anomaly_signal`, `ads_insights_advertiser_context`,
     `ads_insights_industry_benchmark`, `ads_get_errors`, and helpers), the
     Meta MCP is connected: use the MCP backend. Search the live list for the
     registered callable name; do not conclude a tool is missing until you have
     looked for the prefixed/namespaced form.
  2. Otherwise, from the workspace root run `meta auth status`; if it reports a
     token, run `meta ads adaccount list --output json`. If that returns
     accounts, the Meta Ads CLI is configured: use the CLI backend. Its reads
     for this skill are `meta ads insights get`, `meta ads campaign|adset|ad
     list`, and `meta ads <resource> get`, always with `--output json`.
  3. If neither works, stop and tell the user Meta is not connected yet. Do not
     ask for a token in chat and do not improvise a direct Graph API call.

  If both are available, prefer the MCP (anomaly signals, advertiser context,
  and benchmarks exist only there). Say once which backend you are using. Live
  tool names, `--help`, and API responses override any name written in this
  file; adapt to what actually exists.

  A tool reply such as "this tool is new and is being gradually rolled out"
  means that operation is unavailable for this account, not bad credentials.
  If every MCP call fails with a bare "Server returned an error response" and
  the signature matches JSON-RPC `-32602` / `"meta" for Request must be an dict
  or null`, that is an MCP interop defect, not a token problem: say so, do not
  regenerate tokens or patch OpenCode/MCP config, and use the CLI for reads if
  it is independently configured.

- **Workspace files (read only what applies):**
  - `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` for workspace rules.
  - `META_ADS_ACCOUNT_ID` via `node scripts/workspace-account.mjs read` only;
    never read `.env` directly. If missing, point to
    `templates/pre-setup-prompt.md` and stop. Compare it with `tracking/tracking-config.md`,
    the strategy, and any approval/preflight record; stop on mismatch or
    ambiguity rather than switching accounts.
  - `tracking/tracking-config.md` for the account name and ID, timezone,
    currency, configured pixel/event/custom conversion, attribution window,
    UTM scheme, and status. Treat missing or `UNKNOWN` values as gaps, never as
    defaults.
  - The active strategy under `strategies/<strategy-id>/strategy.md`
    for `kill_thresholds`, `scale_thresholds`, currency, campaign names, and
    the conversion target. If the user named none and exactly one strategy
    exists there, use it and say so; if several exist, ask which one applies
    before judging. Never treat `templates/strategy-example.md` as an active
    strategy.
  - `context/identity.md` and `context/offers.md` only to name the business
    and offer in the report; `UNKNOWN` is a gap, not a fact to invent.
  - **Optional baseline:** the latest audit report under
    `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md` when it exists
    (private, gitignored). Read `## Audit Metadata`, `## Account Snapshot`,
    `## Performance`, `## Top Performers`, `## Creative and Copy Inventory`,
    and `## Learnings for New Ads` only to note the audit date and compare the
    current window as context. The audit's numbers are dated observations,
    never a target; respect an `audit PARTIAL` label. No report means no
    baseline comparison — do not reconstruct one from memory.
  - Optional prior reports under `reports/` for a dated comparison only when
    the user asks for trend context; again context, not target.

- **No scheduler in this skill.** This is an interactive, on-demand check.
  Recurring scheduled reporting is the workspace's `meta-report` / external
  scheduler concern; do not claim a cron job exists unless the environment
  actually exposes and confirms one.

## Backend reference

Every Meta call this skill makes, in both forms. Always pass `--output json`
on the CLI. `<resource>` is `campaign`, `adset`, or `ad`.

| Purpose | Meta MCP tool | Meta Ads CLI command |
|---|---|---|
| Connection / account check | `ads_get_ad_accounts` | `meta ads adaccount list --output json` (`meta ads adaccount current`) |
| Read campaigns / ad sets / ads | `ads_get_ad_entities` | `meta ads campaign list --output json`, `meta ads adset list --output json`, `meta ads ad list --output json` (add `--status`, `--limit`, `--fields` as needed); single entity: `meta ads <resource> get <ID> --output json` |
| Performance over a window | `ads_insights_performance_trend` | `meta ads insights get --date-preset last_7d --fields spend,impressions,clicks,ctr,cpc,conversions,cost_per_conversion,purchase_roas --time-increment daily --output json` (account level by default) |
| Scope to one entity | entity parameters of `ads_insights_performance_trend` | add `--campaign-id <ID>`, `--adset-id <ID>`, or `--ad-id <ID>` to the command above |
| Per-ad ranking | per-ad breakdown from `ads_insights_performance_trend` | check `meta ads insights get --help` for an entity-level option; if none exists, list ads (`meta ads ad list --output json`) and call insights once per `--ad-id`, then rank the rows yourself |
| Anomalies | `ads_insights_anomaly_signal` | not available; compare `--date-preset yesterday` against a `--date-preset last_7d --time-increment daily` series yourself and label it as your own comparison |
| Advertiser context | `ads_insights_advertiser_context` | not available; report the section as unavailable |
| Benchmarks | `ads_insights_industry_benchmark` / `ads_insights_auction_ranking_benchmarks` | not available; report the section as unavailable |
| Opportunity score | `ads_get_opportunity_score` | not available; report the section as unavailable |
| Delivery / rejection errors | `ads_get_errors` | `meta ads <resource> get <ID> --output json`, read `effective_status` and `issues_info` |

More `meta ads insights get` options from `--help` (versions differ; `--help`
wins): `--date-preset` accepts `today`, `yesterday`, `last_3d`, `last_7d`,
`last_14d`, `last_30d`, `last_90d`, `this_month`, `last_month`; `--since
YYYY-MM-DD --until YYYY-MM-DD` (always together) replaces the preset for a
custom range; `--time-increment` accepts `all_days`, `daily`, `weekly`,
`monthly`; `--fields` also accepts `reach`, `frequency`, `cpm`; `--breakdown`
(repeatable) accepts `age`, `gender`, `country`, `publisher_platform`,
`device_platform`, `platform_position`, `impression_device`; `--sort
spend_descending`; `--limit` defaults to 50.

Spend comes back in the ad account's currency. Keep that separate from budgets:
a budget change on the CLI is in minor currency units (5000 is 50.00 in USD),
so state the human amount in any recommendation.

## Workflow

### 1. Auth check, then scope the question

Run the connection check first (account listing + confirm the configured
`META_ADS_ACCOUNT_ID` and the account in `tracking/tracking-config.md` appear
by ID and name and match). Nothing below happens until it passes. Stop on a
missing/placeholder ID, absence, or mismatch; never switch accounts. Then pin
down four things before pulling data:

- **Account:** name and ID for the configured workspace account, confirmed
  against the listing and `tracking/tracking-config.md`. Never pick an account
  by display name alone; identical names are common. On the CLI, confirm
  `AD_ACCOUNT_ID` / `--ad-account-id` points at that same configured ID. If the
  config has no confirmed account, stop and point to `templates/pre-setup-prompt.md`.
- **Window:** what the user asked for ("last 30 days", "this week",
  "yesterday"), computed in the account timezone. Default to the last 7
  complete days when unstated, and say so. Map the window to a CLI preset or
  `--since`/`--until`.
- **Level:** whole account, one campaign, one ad set, or specific ads. Use
  `ads_get_ad_entities` (MCP) or the CLI list commands to resolve names the
  user mentions into IDs and to see what is currently ACTIVE versus PAUSED.
- **Result metric:** the configured conversion from `tracking-config.md` /
  strategy, and whether the user judges in CPA or ROAS terms (from the stated
  target or strategy threshold; otherwise ask once).

### 2. Pull the data

**MCP.** Use the insights tools, checking each tool's live schema for its
actual parameters:

- `ads_insights_performance_trend`: the workhorse. Pull spend, impressions,
  clicks, results, and cost metrics over the window at the scoped level, plus
  the per-ad breakdown so you can rank top and bottom performers.
- `ads_insights_advertiser_context`: account-level context (structure,
  delivery state, recent changes).
- `ads_insights_anomaly_signal`: unusual spend or cost movements; include
  anything overlapping the window.
- Optional when useful and available: `ads_insights_industry_benchmark` and
  `ads_insights_auction_ranking_benchmarks` as context (present as Meta's
  context, never as the user's target), `ads_get_opportunity_score` (label as
  Meta's own suggestion), and `ads_get_errors` for delivery or rejection
  problems.

**CLI.** `meta ads insights get` is the one insights command:

- **Aggregate over the window:** `meta ads insights get --date-preset last_7d
  --fields spend,impressions,clicks,ctr,cpc,conversions,cost_per_conversion,purchase_roas
  --time-increment daily --output json`; add `--campaign-id`, `--adset-id`, or
  `--ad-id` to scope. `--time-increment all_days` gives one total row.
- **Per-ad ranking:** check `--help` for an entity-level option that returns
  one row per ad; otherwise list ads (`meta ads ad list --output json`) and
  call insights once per `--ad-id`, then rank yourself.
- **Anomalies:** not available; compare `yesterday` against a `last_7d` daily
  series and label the swing as your own comparison, not a Meta signal.
- **Advertiser context, benchmarks, opportunity score:** MCP only; on the CLI
  name each section as unavailable rather than omitting it silently.
- **Delivery or rejection problems:** `meta ads <resource> get <ID> --output
  json`, then read `effective_status` and `issues_info`.

**Empty, missing, and failed reads.** An insights call that returns no rows,
an empty error string, or "Server returned an error response" is not a quiet
window until you have distinguished the cases: re-run the connection check. If
it now fails, this is an auth failure — stop per Hard rule 7. If it passes and
the entity listing shows active ads in the window, report a tool failure. Only
when the check passed and no ads delivered is "no spend in the window" the
honest line. Follow pagination to exhaustion and record rows returned and
whether paging completed; if not, mark affected totals `PARTIAL` and do not
present them as complete.

### 3. Judge against goals

Use the user's stated targets first, otherwise the strategy's thresholds:

- **Kill threshold** (`kill_thresholds`, e.g. `metric: CPL`, `ceiling_major:
  25`, `after_spend_major: 200`): a loser when the metric is worse than the
  ceiling and spend has reached `after_spend_major`. Do not evaluate before the
  minimum spend.
- **Scale threshold** (`scale_thresholds`, e.g. `metric: ROAS`, `floor: 2.5`,
  `after_spend_major: 500`, `action: review_and_scale`): a winner when the
  metric meets the floor and spend has reached `after_spend_major`. The action
  is a recommendation only and never auto-executes.

For each judged entity, classify and say which rule you applied:

- **Winner:** meaningfully better than the target (or meets a scale threshold)
  with enough spend and results to matter.
- **Loser:** meaningfully worse than the target (or breaches a kill threshold)
  with enough spend that the verdict is not noise.
- **Watch:** in between, or conflicting signals.
- **Insufficient data:** below the threshold's `after_spend_major`, or too
  little spend or too few results to judge. When no `after_spend_major` exists,
  a default of spend below roughly one target CPA or fewer than a handful of
  results is insufficient; state the rule you used so the user can change it.
  Never judge a day-old ad as a loser.

Rules: do not average CPAs across ads (divide total spend by total results
instead); do not merge fallback actions into the configured conversion; state
that a dated audit baseline is context, not a target; and do not infer a
profitability goal when no target exists — show raw numbers and ask.

### 4. Write and save the report

Fill `templates/performance-check.md` and save a dated file at:

```text
reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md
```

where `<scope-slug>` is a short lowercase kebab-case label for the scope (for
example `account`, `campaign-leads-us`, `adset-a`). `reports/meta-performance/`
is private and gitignored, matching the account-audit privacy rule; create the
directory if needed. Never overwrite an existing report silently: use a `-2`,
`-3`, ... suffix or ask first. Keep the report readable; never paste raw tool
JSON as the report, and never include tokens, signed URLs, or raw payloads.

The report must include: backend; account name and ID; window, timezone,
currency, and attribution; configured conversion and action type; goal source
(user-stated wording or strategy path + threshold); totals; verdict vs goals;
top 2-3 creatives and bottom 2-3 creatives with the numbers that earned the
ranking; notable anomalies, delivery/rejection errors, and unavailable
sections; data quality and reconciliation caveats; 2 to 4 recommendations; and
unexecuted approval-needed actions with object IDs when known.

Run the local structural/safety validator when Node is available:

```bash
node scripts/validate-performance-report.mjs <report-path>
```

Fix every error and re-run until it passes; if the script is unavailable, say
that validation was not run instead of claiming it passed.

### 5. Recommend, mapped to workspace actions

Give 2 to 4 recommendations. Each names the data that motivates it and the
exact workspace workflow that can execute it, so the user can say "do number
2". Nothing is executed from this skill; every live change needs a fresh,
separate explicit confirmation with exact object IDs.

- **Iterate on a winner:** "Ad X is your best at <CPA/RoAS> over <window>.
  Recommend 3 new variants of its angle. Next: `/meta-creative`
  (`meta-ad-creative`, with an optional approved `nano-banana-image-ad` or
  `chatgpt-image-ad` adapter and its prompt/cost approval gate), then `/meta-copy`
  (`human-ad-copy`), then `/meta-preflight` -> `/meta-create-paused`." Any
  provider call or credit spend requires explicit approval first.
- **Pause a loser:** "Ad Y spent <amount> at <CPA>, <n>x your target.
  Recommend pausing it. No dedicated pause/scaling command exists in this
  workspace; a pause requires your explicit confirmation of that exact object
  in a live conversation and the `meta-campaigns` gated mutation workflow via
  the connected backend (`ads_update_entity` or `meta ads ad update <ID>
  --status PAUSED --output json`). Nothing is paused until you confirm."
- **Shift budget:** "Ad set Z outperforms W. Recommend moving <amount> per
  day. This requires your explicit confirmation of that exact change and the
  `meta-campaigns` gated budget mutation via the connected backend; on the CLI
  the amount is minor units (5000 = 50.00 in USD). Compare the new daily total
  against the strategy campaign `daily_budget_minor` and, when an approved
  preflight exists, its aggregate `max_daily_budget_minor`; cite the file you
  read and never invent or assume a cap." Never scale automatically.
- **Fix a delivery problem:** "Ad Q is rejected / erroring per
  `ads_get_errors` (MCP) or its `effective_status` and `issues_info` from
  `meta ads ad get <ID> --output json` (CLI). Recommend <fix>. Then rebuild or
  edit the creative via `/meta-creative` / `/meta-copy` and relaunch paused via
  `/meta-preflight` -> `/meta-create-paused`."

If the user confirms an action afterwards, hand off to the right workflow; do
not perform mutations from inside this skill. If neither Meta backend can
perform the action in this session, say it is blocked until the backend is
usable; never improvise a direct Graph API call.

### 6. Optional baseline refresh

After delivering the report, when a dated account audit baseline exists and
the window's results have shifted materially from it (or the audit date is
months old), offer to refresh it with `/meta-audit` (`meta-account-audit`,
read-only and coverage-gated). Never edit `reports/meta-account-audit/` from
this skill. When no baseline exists, mention `/meta-audit` as an optional
read-only 90-day diagnostic.

### 7. Independent review

Before presenting the final report as ready, dispatch the read-only
`meta-performance-reviewer` subagent with the report path, strategy and
tracking config paths, the baseline path if used, and a concise summary of the
queries/evidence supplied in this session (no tokens, signed URLs, or raw
payloads). Fix any BLOCK finding and re-run
`node scripts/validate-performance-report.mjs <report-path>` if the report
changed. Include the reviewer verdict in the final response.

## Final response shape

Return a short plain-language summary and the report path:

```markdown
## Meta performance: <scope>, <date range>
Backend: MCP | CLI

**Totals:** spend <amount> | <results label>: <count> | CPA <amount> (target: <target>) | ROAS <x> (target: <x>)
**Verdict vs goals:** <one plain sentence, or "no target to judge against — here are the raw numbers">

### Top creatives
| Ad | Spend | Results | CPA / ROAS | Status |
...

### Bottom creatives
| Ad | Spend | Results | CPA / ROAS | Status |
...

### Notable
- <anomalies, delivery errors, rejected ads, benchmark context, unavailable sections; write "- None." when there is nothing notable>

### Recommendations
1. ...
2. ...

Report: <workspace-relative path>
Validation: <validator result or not run>
Review: <reviewer verdict>
```

## Pitfalls

- Do not run this loop as a pretext to change things; the mutation always
  goes through explicit confirmation and the acting workflow.
- Do not average CPAs across ads; divide total spend by total results.
- Do not judge a day-old ad as a loser; call it insufficient data and say when
  it will be worth judging.
- Do not paste raw tool JSON as the report; give the readable version with the
  numbers preserved accurately inside it.
- Do not carry numbers from memory of past sessions; pull fresh data every
  time.
- Do not report before the connection check; a report that opens with zeros
  and no auth line is the failure mode this skill exists to avoid.
- On the CLI, a section that depends on an MCP-only tool (anomalies,
  advertiser context, benchmarks, opportunity score) is reported as
  unavailable, not silently skipped.
- Do not treat an enabled server config as health; agent-usable means the
  registered tool is in the live list and a read-only call returned data.
- Do not pick an account by display name; identical names are common.
- Do not write `0` for a failed or missing read; `UNAVAILABLE — <reason>` is
  the honest value.
- Do not treat Meta benchmarks or opportunity scores as the user's targets.
- Do not put secrets, tokens, signed URLs, `.env` values, or raw payloads in
  the report, prompt, logs, or chat.
- This skill does not replace `meta-report` / `/meta-report`; do not present a
  quick check as a complete weekly report, and do not claim a scheduled job was
  created.
