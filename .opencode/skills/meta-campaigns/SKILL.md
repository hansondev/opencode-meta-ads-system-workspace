---
name: meta-campaigns
description: Create Meta campaigns, ad sets, creatives, and ads paused-first from an approved strategy YAML, with strategy validation, preflight gating, exact previews, explicit approval, status read-back, partial-failure handling, and separately approved activation
---

# Meta Campaigns

Operate Meta ads for this workspace with explicit safety gates. This skill turns an approved strategy YAML into **paused** campaign objects only after validation and explicit user approval. Activation is a separate, later decision that requires its own explicit approval.

Never assume a Meta interface is available, and never assume upstream Marketing API v25 quirks are still current. Confirm what actually exists and works before any read or write.

## Hard rules

1. **Read-only discovery first.** Before planning any mutation, determine which Meta interface is actually available in this session:
   - connected Meta tools exposed by the configured `meta-ads` MCP server (in `opencode.json`), if those tools are actually present in the current tool list and authenticate;
   - the official Meta CLI (`meta`) or installed Marketing API SDK, if actually available on this machine.
   Confirm availability with read-only commands/calls only (for example an auth/status check, listing Pages or campaigns, reading the ad account). Record which interface and account were used.
   - If none of these is available or authentication fails, STOP. Report the missing capability or auth gate. Do not simulate responses, guess IDs, or claim a write happened.
   - Do not use unofficial wrappers or third-party automation against the ad account.
   - Do not rely on the upstream v25 quirk list as current API behavior. Verify fields and limits against Meta's current documentation or a read-only API response before live writes.
2. **No secrets in prompts, commands, arguments, source, logs, or summaries.** Credentials come from environment variables or platform secret storage only. Never print, echo, or embed tokens or `Authorization` headers. In shell examples, reference the variable name; never paste a token. If the user pastes a token in chat or arguments, refuse to repeat or store it and tell them to rotate/use an env var.
3. **Strategy must validate.** Run `node scripts/validate-strategy.mjs <strategy.md>` and require success with zero errors before building a campaign plan. Do not bypass or edit the script to force a pass.
4. **Preflight must validate.** Run `node scripts/validate-campaign-preflight.mjs <preflight.json>` and require exit success / `allowed: true` with zero errors before any write. Never override, skip, or hand-edit the preflight result.
5. **PAUSED on creation, always.** Every campaign, ad set, creative, and ad is created paused. Never include `ACTIVE` status in a create call or set `activate: true` in a create-paused preflight. Preserve the strategy's `PAUSED` creation intent.
6. **Explicit approval for every live mutation.** Show the exact preview and obtain explicit user approval before creating paused objects (`approval.scope = "create-paused"`). Approval for strategy, research, or creative generation is not approval to write to Meta. If the account, budget, assets, targeting, URLs, or object list changes after approval, the approval is stale: re-preview and re-approve.
7. **Separate explicit approval for activation.** Never activate without a new, separate explicit approval for the exact object IDs (`approval.scope = "activate"` with matching object IDs). Never auto-activate, auto-scale, change budgets, or pause/delete live objects on your own.
8. **Verify returned statuses by re-reading.** After creation, read each object back from Meta and confirm it exists under the intended account and is actually `PAUSED` with the approved settings. After activation, read back and confirm actual `ACTIVE` status. Never report status based only on a write call's optimistic response.
9. **No fabricated IDs or facts.** IDs for account, Page, pixel, custom conversions, campaigns, ad sets, creatives, and ads come from the actual account/API responses. If a value is missing, mark it `UNKNOWN` and stop; do not guess.
10. **Fail closed on partial failures.** Track every intended operation and its actual result. On partial failure, stop further writes, inventory what exists via read-only calls, report exact created/failed objects, and reconcile before any retry. Never blindly retry creates (duplicate risk).
11. **Do not deploy or activate anything implied but not approved.** “Create the campaign” means paused creation only. A phrase like “and make it live” still requires the separate activation gate and exact object summary.
12. **No hidden writes to tracking or strategy files during operational calls.** Document results in a non-secret run log/summary only.

## Required inputs and terminology

Use the workspace's canonical terms and preflight schema:

- **account**: `account.ad_account_id` (`act_...`), `account.currency`, `account.timezone`, and the account's business context. Confirm against read-only discovery.
- **Page**: `account.page_id` - the Facebook Page the ads run as. Confirm the Page is accessible to the authenticated user/system and matches the approved strategy.
- **pixel**: `account.pixel_id` plus any `custom_conversion_id` in the strategy `tracking` section and promoted object. Confirm pixel belongs to the account/business where possible; unknown means stop.
- **URL**: `account.landing_url` from preflight and each creative's `link_url` from the strategy; must be `http(s)`, must match the approved offer, and must carry the approved UTM scheme (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content` / `utm_term` as required). Do not silently rewrite destination URLs; show them in the preview.
- **budget**: integer amounts in minor units in the strategy (`daily_budget_minor`, `max_daily_budget_minor`), shown to the user in both minor units and major units with the account currency. Validate positive integers and the approved ceiling.
- **thresholds**: global `kill_thresholds` and `scale_thresholds` from the strategy (for example CPL ceiling with `after_spend_major`, ROAS floor with `after_spend_major` and action). The validator requires `metric` on every threshold and `action` on scale thresholds; preflight copies them into every normalized campaign because they apply to every campaign and ad set. Never invent or omit them.
- **assets and manifest**: each creative's `asset_path` under `assets/creatives/<strategy-id>/`, matched by creative `name` to `assets[].name/path/exists` in preflight and to an `approval_status: "approved"` entry in `creative_manifest_path` (normally `assets/creatives/<strategy-id>/manifest.json` with `exists: true` and `verified.file_checked: true`). Draft/rejected/planned assets block preflight.
- **tracking readiness**: `tracking_config_path` (normally `tracking/tracking-config.md`) must exist with `Status: ready`, verified pixel/events, `CAPI: not configured (out of scope)`, and handoff values matching account/strategy: account ID, currency, timezone, Page, pixel, landing URL, custom conversion ID (`none` when unused), `attribution_window`, and `tracking_readiness: ready`.
- **preflight paths**: `strategy_path`, `tracking_config_path`, `creative_manifest_path`, and `assets[].path` must all be workspace-relative and inside their allowed workspace roots; absolute paths and `..` escapes are rejected.
- **approval digest**: the preflight `max_daily_budget_minor` is an aggregate account-level daily cap summed across all campaigns in the strategy. Preflight approval is bound to a SHA-256 `approval.plan_digest` covering the preflight (excluding approval), strategy content, tracking config content, and creative manifest content. Run the validator before approval to obtain the expected digest in the error output, then after explicit approval write `approved`, `approved_by`, `approved_at`, `scope: "create-paused"`, and the matching `plan_digest`. Any plan/asset/tracking change invalidates the approval.

## Workflow

### 1. Load the strategy and tracking readiness

- Read the strategy document referenced by the user (typically under `marketing/strategies/`). Locate the fenced YAML block after `# READY FOR /meta-ads HANDOFF`.
- Read `tracking/tracking-config.md` if present; check pixel ID, custom conversion ID, currency/timezone, and verification status. If tracking readiness is missing or `UNKNOWN`, surface the gap; do not invent readiness.
- Read relevant `context/` files if the user's strategy needs business fact confirmation.
- Run strategy validation:

  ```bash
  node scripts/validate-strategy.mjs <strategy.md> --strict-assets
  ```

  If it fails, stop and report the errors. Do not "fix" business decisions silently.

### 2. Read-only discovery (no writes)

Confirm actual capability and gather/verify facts before building the preflight:

- Determine available Meta interface(s) as described in Hard rule 1 and record the evidence (command/tool, date, result).
- Read-only verify the account (ID, name, currency, timezone, status), Page accessibility, pixel association, and existing campaigns/ad sets that could collide with the strategy's names. Also check existing objects for duplicate names before any create.
- If the account currency/timezone differs from the strategy/preflight, stop and resolve with the user. Currency and timezone mismatches are hard blockers (amounts in minor units depend on currency).
- If a read fails, treat the fact as unknown; do not fabricate. If auth is missing, present the auth steps needed and stop.

### 3. Build the preflight JSON

Create or update the preflight file at the path given by the user (default can be under the strategy folder, or a file the user names). The preflight JSON must include all fields required by the current schema (see `templates/campaign-preflight.example.json`):

```json
{
  "approval": {
    "approved": false,
    "approved_by": "",
    "approved_at": "",
    "scope": "create-paused",
    "plan_digest": ""
  },
  "account": {
    "ad_account_id": "act_123456789",
    "currency": "USD",
    "page_id": "123456789",
    "pixel_id": "1234567890",
    "landing_url": "https://example.com/",
    "timezone": "America/New_York"
  },
  "strategy_path": "marketing/strategies/<strategy-id>/strategy.md",
  "tracking_config_path": "tracking/tracking-config.md",
  "creative_manifest_path": "assets/creatives/<strategy-id>/manifest.json",
  "max_daily_budget_minor": 10000,
  "assets": [
    {"name": "<creative-name>", "path": "assets/creatives/<strategy-id>/<file>", "exists": true}
  ],
  "create_status": "PAUSED",
  "activate": false
}
```

- `strategy_path`, `tracking_config_path`, `creative_manifest_path`, and every asset path must be workspace-relative files inside this workspace. Absolute paths and escapes are rejected.
- `assets` must list every creative name referenced in the strategy with its exact existing file path matching the strategy `asset_path` and approved manifest `file_path`; names must match exactly and extra/unreferenced assets are rejected.
- `max_daily_budget_minor` is the aggregate daily cap across all campaigns in the strategy (not per campaign); the sum of campaign `daily_budget_minor` values must be less than or equal to it.
- `create_status` must be `"PAUSED"`; `activate` must be `false`.
- The manifest at `creative_manifest_path` must match the strategy id, contain every strategy creative, and every entry must have `approval_status: "approved"`, `exists: true`, `status: "generated"` or `"provided"`, `verified.file_checked: true` (and image signature valid for static), `approved_by`, and a non-future ISO `approved_at`.
- Tracking config must be `ready`, verified, state `CAPI: not configured (out of scope)`, and its handoff values must match account/strategy (including `attribution_window` and custom conversion ID). `UNKNOWN` tracking fields block preflight.
- Never fill approval fields as approved before the user actually approves. Do not fabricate `approved_by`, `approved_at`, or `plan_digest`.
- Unknown keys (for example `activation`, `status`) are rejected fail-closed. Do not include credentials, tokens, or arbitrary extra executable options.

Run the preflight validator:

```bash
node scripts/validate-campaign-preflight.mjs <preflight.json>
```

Before user approval, the validator reports approval-field errors plus any other problem; use it to resolve every non-approval error (tracking readiness, manifest approval, asset path match, currency/pixel/URL mismatch, aggregate budget cap, UTM/strategy errors). The error output also includes the expected `plan_digest`. Do not present a plan as ready while any non-approval error remains. Once the user explicitly approves the exact preview, write the real approval record including the matching `plan_digest`, then re-run the validator and require `allowed: true` with zero errors. Any change to the preflight, strategy, tracking config, or manifest invalidates the digest and requires re-approval.

### 4. Present the exact preview and request paused-creation approval

Present a complete, exact summary derived from the validated plan and preflight:

- **Interface and evidence:** which Meta interface will be used, read-only verification results, and any unverified assumptions.
- **Account:** ad account ID/name, currency, timezone, status; Page ID/name; pixel ID; tracking status.
- **Campaigns:** exact campaign names, objectives, daily budgets in minor and major units, durations, optimization goals, promoted objects (`custom_conversion_id` if present).
- **Ad sets:** exact names, targeting summary (geo, age, interests/behaviors if any, placements), budgets if relevant, optimization/billing settings.
- **Creatives and assets:** exact creative names, format, asset file paths and existence/status, copy (primary text, headline, CTA), destination URLs with UTMs.
- **Thresholds:** kill thresholds and scale thresholds exactly as in the strategy.
- **Creation status and limits:** every object will be created `PAUSED`; activation is NOT included; note that paused objects do not spend.
- **Risks/gaps:** anything unverified (for example pixel association, asset approval, missing tracking), duplicate name collisions, or changes since prior approval.

Then ask for explicit approval to create **paused** objects only, for example: "Reply with explicit approval to create these exact paused objects under `act_...`; approval covers paused creation only, not activation." Do not proceed on silence or vague affirmation. An explicit approval is recorded with:

- `approved: true`
- `approved_by`: the user identifier/name the user provides or the session user label (never invent a human identity)
- `approved_at`: current ISO timestamp (not in the future)
- `scope`: `"create-paused"`
- `plan_digest`: the SHA-256 digest printed by the validator for exactly this preflight + strategy + tracking config + manifest. Recompute/re-approve after any change.

An optional read-only `meta-reviewer` subagent review can be requested or run for the preflight before sign-off; its verdict does not replace user approval. If the reviewer flags a blocker, resolve it before proceeding.

### 5. Re-validate after approval

Update the preflight file with the real approval record, confirm the preview matches the file exactly (account, Page, pixel, landing URL, budgets, assets, thresholds), and re-run:

```bash
node scripts/validate-campaign-preflight.mjs <preflight.json>
```

Require success (`allowed: true`, zero errors). If the validator fails, do not write; report the failure. The preflight validator does not call Meta - it only checks the plan. Immediately before writing, re-confirm capability/auth and (where available) re-read the account state to detect any concurrent changes since preview. If state changed, stop and re-preview.

### 6. Create paused objects (only after approval and passing preflight)

Use only the confirmed Meta interface. Follow Meta's current API/CLI behavior; verify payload fields against current documentation or read-only responses rather than trusting old quirks. General order: campaign → ad set(s) → creative(s) → ad(s).

- Never include `ACTIVE` status or activate flags. Create each object with status explicitly `PAUSED`.
- Use exact approved names, budgets, targeting, promoted objects, URLs, and assets. Do not add unapproved options, placements, automated rules, or budgets.
- Use the approved account (`act_...`) and Page explicitly; do not rely on ambient defaults that could point to another account. Pass the account/Page IDs explicitly where the interface supports it.
- Do not print or log tokens or full authenticated request headers. Prefer environment-based auth.
- If any write fails or capability disappears mid-run, stop and go to Step 8 (partial failure handling).

### 7. Verify created objects by read-back

After creating (and before reporting success), read every created campaign, ad set, creative, and ad back from Meta:

- Confirm each object exists, belongs to the approved ad account/Page, and its effective status/status is `PAUSED`.
- Confirm key fields match approval: names, budgets (minor units), duration/schedule, objective, optimization goal, promoted object, targeting, destination URLs with UTMs, creative/copy/asset linkage.
- Record actual returned IDs and statuses. If any object is missing, active unexpectedly, mismatched, or duplicated, STOP and report immediately; do not activate anything and do not retry creates blindly.
- Return to the user: all object IDs, actual statuses, what was created, what was skipped/failed, and the Ads Manager URL (`https://business.facebook.com/adsmanager/manage/campaigns?act=<NUMERIC_ID>` with `act_` removed). Note that everything remains paused.

### 8. Partial failures and retries

Maintain a ledger of each intended object (type, name, parent, payload digest) with result: created (ID) / failed (error) / not attempted.

On a partial failure:

1. Stop further writes immediately.
2. Read the account state to inventory what actually exists (by exact names/IDs) and confirm statuses.
3. Report exactly what succeeded (with IDs and verified `PAUSED` status), what failed (safe error summary with no credentials), and what was never attempted.
4. Reconcile duplicates: if a create response was ambiguous, read first by name before considering any retry.
5. Retry only the failed operation, and only after confirming it does not already exist. A retry that creates a new billable/visible object is itself a live write - show the exact retry preview and obtain explicit user approval again unless the user's original approval explicitly covered retrying only the named failed item. Never blindly loop creates.
6. Rate limits/transient read errors: reads may be retried with backoff. Writes should not be hammered; wait/backoff and report.

Never mark a partially completed run as complete.

### 9. Separate activation gate

Activation is a distinct live mutation that starts spending. Do not perform it during creation. It requires all of the following:

- Campaign creation completed and every intended object read back as `PAUSED` and matching approval.
- A new, separate explicit user instruction to activate specific objects.
- An activation approval record with `scope: "activate"` and the exact matching object IDs (campaign/ad set/ad IDs) approved by the user, plus approver and ISO timestamp. Write it to a separate approval file (or a separate explicitly named activation approval record); never reuse `scope: "create-paused"` as activation approval.
- An exact activation preview listing every object ID that will change, current status, target status, account, Page, daily budget (minor and major units), and the fact that spend can begin immediately.
- Re-read current statuses just before changing them; if any object is not in the expected paused state or has changed, stop and report.

Only then set the approved objects to `ACTIVE`. Read back each object and confirm the actual status. If activation partially succeeds, report exact statuses and stop; do not activate remaining objects automatically. Never auto-scale, raise budgets, or run any optimization action without separate explicit approval for that exact change. No Activation flag may be added to the preflight create flow (`activate` stays `false`).

## Guardrail checks before every write

Confirm all of these and stop if any is false:

- [ ] Capability and auth confirmed in-session via read-only check.
- [ ] Strategy validation succeeded (`validate-strategy.mjs`).
- [ ] Preflight validation succeeded with `allowed: true` (`validate-campaign-preflight.mjs`).
- [ ] Approval record has `approved: true`, real `approved_by`, valid ISO `approved_at`, and the correct scope (`create-paused` for creation; `activate` + matching IDs for activation).
- [ ] Exact preview shown and explicitly approved; nothing changed since approval.
- [ ] Account, Page, pixel, landings URLs, budgets, thresholds, and assets match the approved strategy and preflight.
- [ ] Every create is paused; `activate` is not true; no `ACTIVE` in create payloads.
- [ ] No secret appears in any command, log, file, or message.
