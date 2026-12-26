---
name: meta-campaigns
description: Create Meta campaigns, ad sets, creatives, and ads paused-first from an approved strategy YAML, with strategy validation, preflight gating, live backend capability discovery, exact previews, a durable run ledger, one flexible creative per media asset, read-back verification, separate activation approval, and run-owned retirement. Adapted from the upstream meta-ad-launcher for this OpenCode workspace.
---

# Meta Campaigns

Operate Meta ads for this workspace with explicit safety gates. This skill turns an approved strategy YAML into **paused** campaign objects only after validation and explicit user approval. Activation is a separate, later decision that requires its own explicit approval. Cleanup/retirement of run-owned objects is a separate, explicitly confirmed mutation.

This skill adapts the operational contract of `meta-ad-launcher` from `mrpaidsocial/hermes-ad-agent` (MIT, see `docs/META-AD-LAUNCHER-ADAPTATION.md` and `docs/UPSTREAM-REVISIONS.json`) to this OpenCode workspace. Upstream setup-state files, standalone brand markdown, account snapshot directories, direct Graph API curl writes, and cron workdir assumptions are intentionally not used. The workspace's own artifacts remain the source of truth:

- strategy: `strategies/<strategy-id>/strategy.md` validated by `scripts/validate-strategy.mjs`
- copy: `strategies/<strategy-id>/copy-handoff.md` (optional, when `/meta-copy` was used) validated with the strategy
- tracking readiness: `tracking/tracking-config.md`
- creative assets: `assets/creatives/<strategy-id>/manifest.json`
- approval: preflight JSON with `scope: "create-paused"` and `plan_digest` validated by `scripts/validate-campaign-preflight.mjs`
- business facts: `context/*.md`

Nothing in this skill bypasses those gates. The durable run ledger described below is an operational record of what the run actually created; it is never a substitute for the validated preflight approval.

Never assume a Meta interface is available, and never assume upstream Marketing API v25/v26 quirks or tool names are still current. Confirm what actually exists and works in this session before any read or write.

## Hard rules

1. **Read-only discovery first.** Before planning any mutation, determine which Meta interface is actually available in this session:
   - connected Meta tools exposed by the configured `meta-ads` MCP server (`opencode.json`), if those tools are actually present in the current live tool list and authenticate. In OpenCode tool names may be namespaced or prefixed by the configured server; discover the live callable names instead of assuming bare `ads_*` names;
   - the official Meta CLI (`meta`) or installed Marketing API SDK, if actually available on this machine. Run `meta auth status` and `meta ads adaccount list --output json` from the workspace root;
   - Graph API direct HTTP requests are **not** used by this workspace. There is no Tier A Graph `curl` route and no direct token path. If a field is not readable through the connected MCP tools or the installed CLI, record it as a gap or `unverifiable on this tier`; never improvise a Graph call or POST.
   Confirm availability with read-only commands/calls only (for example an auth/status check, listing Pages or campaigns, reading the ad account). Record which interface and account were used. The `meta-ads` MCP is the primary backend when both are available; say once which backend is used and which operations the CLI carries. Do not switch backends mid-create without telling the user.
   - If none is available or authentication fails, STOP. Report the missing capability or auth gate. Do not simulate responses, guess IDs, or claim a write happened.
   - Do not use unofficial wrappers or third-party automation against the ad account.
   - Do not patch, reinstall, or modify OpenCode, MCP packages, or Hermes/Hostinger tooling to work around a tool defect.
   - Do not rely on the upstream v25 quirk list as current API behavior. Verify fields and limits against your live tool schema, the CLI's `--help`, or a read-only API response before live writes.
   - **Known MCP failure modes:** if every Meta MCP call fails with a bare "Server returned an error response" and the lower-level error is JSON-RPC `-32602` with a message like `"meta" for Request must be an dict or null`, treat it as a client interop defect, not a credential problem: stop calling the MCP, do not regenerate tokens, use the CLI route for this run (or wait for an upstream fix), and say which you did. If an upload tool replies that the tool "is new and is being gradually rolled out", treat it as unavailable for this ad account, not bad credentials: route the upload to the CLI if installed, otherwise stop and present the choices in the media capability gate.
2. **No secrets in prompts, commands, arguments, source, logs, or summaries.** Credentials come from environment variables or platform secret storage only. Never print, echo, or embed tokens or `Authorization` headers. Never read `.env` directly; only `node scripts/workspace-account.mjs read` may resolve the non-secret `META_ADS_ACCOUNT_ID` from it. Never run with shell tracing enabled. In shell examples, reference the variable name; never paste a token. If the user pastes a token in chat or arguments, refuse to repeat or store it and tell them to rotate/use an env var.
3. **Strategy must validate.** Run `node scripts/validate-strategy.mjs <strategy.md> --strict-assets` and require success with zero errors before building a campaign plan. Do not bypass or edit the script to force a pass.
4. **Preflight must validate.** Run `node scripts/validate-campaign-preflight.mjs <preflight.json>` and require exit success / `allowed: true` with zero errors before any write. Never override, skip, or hand-edit the preflight result.
5. **PAUSED on creation, always.** Every campaign, ad set, creative, and ad is created paused. Never include `ACTIVE` status in a create call or set `activate: true` in a create-paused preflight. Preserve the strategy's `PAUSED` creation intent.
6. **Explicit approval for every live mutation.** Show the exact preview and obtain explicit user approval before creating paused objects (`approval.scope = "create-paused"`). Approval for strategy, research, or creative generation is not approval to write to Meta. If the account, budget, assets, targeting, URLs, or object list changes after approval, the approval is stale: re-preview and re-approve.
7. **Separate explicit approval for activation.** Never activate without a new, separate explicit approval for the exact object IDs (`approval.scope = "activate"` with matching object IDs). Never auto-activate, auto-scale, change budgets, or pause/delete live objects on your own.
8. **Verify returned statuses by re-reading.** After creation, read each object back from Meta and confirm it exists under the intended account and Page, is actually `PAUSED`, and matches the approved settings. After activation, read back and confirm actual `ACTIVE` status. Never report status based only on a write call's optimistic response.
9. **No fabricated IDs or facts.** IDs for account, Page, pixel, custom conversions, campaigns, ad sets, creatives, and ads come from the actual account/API responses. If a value is missing, mark it `UNKNOWN` and stop; do not guess.
10. **Fail closed on partial failures.** Track every intended operation and its actual result in the run ledger. On partial failure, stop further writes, inventory what exists via read-only calls, report exact created/failed objects, and reconcile before any retry. Never blindly retry creates (duplicate risk).
11. **Do not deploy or activate anything implied but not approved.** "Create the campaign" means paused creation only. A phrase like "and make it live" still requires the separate activation gate and exact object summary.
12. **No hidden writes to tracking or strategy files during operational calls.** Document results in the gitignored run folder (`ad-runs/<run>/`) only. Never write Meta payloads, account data, or IDs into `context/`, skills, templates, README, or logs outside `ad-runs/`.
13. **Writes go through the Meta MCP or the official Meta Ads CLI only.** The Graph API is not a write path here. When the chosen backend lacks a capability, use the other backend for that operation if it is installed and verified, otherwise stop, explain the gap, and let the user choose. Never improvise a Graph POST or upload.
14. **Copy approval is its own gate.** Plan approval, media approval, or "go build it" never approves the copy pool. The exact pool must be shown verbatim and approved bound to its content hash before any campaign, ad set, media upload, creative, or ad is created; any single-character edit invalidates approval and requires a new version, validation, and approval.
15. **One flexible creative per media asset.** Each approved image or video becomes exactly one creative carrying the whole approved 5/5/3 pool (or the single variant the user explicitly accepts after the stop-and-offer in the creative step), and exactly one PAUSED ad. Never reduce the pool to one variant silently and never create five ads to carry the five variants.
16. **Run ledger before the first mutation.** Every run owns `ad-runs/<YYYY-MM-DD>-<slug>/ledger.json` (gitignored). Write it before any upload or create, append every returned ID immediately, and reconcile on any retry or resumed session.
17. **Reference/mirror values must live in the approved plan.** Any existing-structure, mirror, or new-structure setting copied from live account data must be shown in the preview and represented in the approved strategy/tracking/preflight (including the validated `destination` block described below, which is bound into `plan_digest`) before it is written. Never create a field the user did not approve in this workspace's plan, and never claim a read tier is complete when it is not.

## Required inputs and terminology

Use the workspace's canonical terms and preflight schema:

- **account**: `account.ad_account_id` (`act_...`), `account.currency`, `account.timezone`, and the account's business context. Resolve the workspace's single account with `node scripts/workspace-account.mjs read`; it is the only permitted account. Confirm against read-only discovery by name AND ID; two accounts can share a display name. Stop on absence or any mismatch with `tracking/tracking-config.md`, strategy, preflight, or approval records; use a fresh clone for another account. The account currency and timezone must match the strategy/preflight; mismatches are hard blockers because minor-unit budgets depend on them.
- **Page**: `account.page_id` - the Facebook Page the ads run as. Confirm the Page is accessible to the authenticated user/system and matches the approved strategy. Optionally confirm the Instagram account ID when known and supported; if unknown, omit and say so rather than guessing.
- **pixel**: `account.pixel_id` plus any `custom_conversion_id` in the strategy `tracking` section and promoted object. Confirm pixel belongs to the account/business where possible; unknown means stop.
- **URL**: `account.landing_url` from preflight and each creative's `link_url` from the strategy; must be `http(s)`, must match the approved offer, must be a real live URL (never an `example.com` placeholder), and must carry the approved UTM scheme (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content` / `utm_term` as required). Do not silently rewrite destination URLs; show them in the preview.
- **budget**: integer amounts in minor units in the strategy (`daily_budget_minor`, `max_daily_budget_minor`), shown to the user in both minor units and major units with the account currency. Validate positive integers and the approved ceiling. On the CLI, budget flags take minor units: `--daily-budget 5000` is 50.00 in USD. Convert, then restate the human amount every time a budget appears in a command or report.
- **thresholds**: global `kill_thresholds` and `scale_thresholds` from the strategy (for example CPL ceiling with `after_spend_major`, ROAS floor with `after_spend_major` and action). The validator requires `metric` on every threshold and `action` on scale thresholds; preflight copies them into every normalized campaign because they apply to every campaign and ad set. Never invent or omit them.
- **assets and manifest**: each creative's `asset_path` under `assets/creatives/<strategy-id>/`, matched by creative `name` to `assets[].name/path/exists` in preflight and to an `approval_status: "approved"` entry in `creative_manifest_path` (normally `assets/creatives/<strategy-id>/manifest.json` with `exists: true` and `verified.file_checked: true`). Draft/rejected/planned assets block preflight.
- **copy and copy_pool**: each creative's scalar `primary_text`, `headline`, `description` (when present), and `cta`, plus optional `copy_pool` with exactly 5 `bodies`, 5 `titles`, and 3 `descriptions`. When `/meta-copy` was used, `strategies/<strategy-id>/copy-handoff.md` holds the approved block and content hash; scalar fields equal the first item of each pool array. When `copy_pool` is present, build ONE flexible ad unit per media asset carrying the full pool (`asset_feed_spec` or the CLI's repeated `--bodies`/`--titles`/`--descriptions` flags), never five separate ads. If the connected Meta interface cannot build a flexible unit, block before creating anything and give the user the explicit choice in the creative step; do not silently reduce the set to one variant or split it into five ads.
- **tracking readiness**: `tracking_config_path` (normally `tracking/tracking-config.md`) must exist with `Status: ready`, verified pixel/events, `CAPI: not configured (out of scope)`, and handoff values matching account/strategy: account ID, currency, timezone, Page, pixel, landing URL, custom conversion ID (`none` when unused), `attribution_window`, and `tracking_readiness: ready`.
- **preflight paths**: `strategy_path`, `tracking_config_path`, `creative_manifest_path`, and `assets[].path` must all be workspace-relative and inside their allowed workspace roots; absolute paths and `..` escapes are rejected.
- **approval digest**: the preflight `max_daily_budget_minor` is an aggregate account-level daily cap summed across all campaigns in the strategy. Preflight approval is bound to a SHA-256 `approval.plan_digest` covering the preflight (excluding approval), strategy content, tracking config content, creative manifest content, asset file hashes, and any sibling `copy-handoff.md` content. Run the validator before approval to obtain the expected digest in the error output, then after explicit approval write `approved`, `approved_by`, `approved_at`, `scope: "create-paused"`, and the matching `plan_digest`. Any plan/asset/tracking/copy change invalidates the approval.
- **backend and capability evidence**: record the live backend (`mcp`, `cli`, or `mcp` with CLI carrying specific operations), the read-only check result, and any capabilities that are unavailable. Never rely on a backend name written in this skill if the live tool list or `--help` disagrees.
- **destination mode**: one of `existing` (use an existing campaign/ad set in the account), `mirror` (new paused structure copying a reference entity's settings), or `new` (broad fallback). Record it in the preflight `destination` block (optional; omitted means `new`). The preflight validator enforces its shape and `plan_digest` binds it: `mode` is `new` | `existing` | `mirror`; `reference` holds numeric IDs (`campaign_id`, `adset_id`, `ad_id`, `creative_id`, nullable); `existing` requires `campaign_id` + `adset_id`; `mirror` requires `campaign_id` + `adset_id` + `ad_id`; `new` must keep `reference` empty and `mirrored_fields` absent. `mirrored_fields` is an optional non-empty object allowed only for `mirror`, with an allowlist of writable mirrorable fields only (`attribution_spec`, `frequency_control_specs`, `bid_constraints`, `bid_strategy`, `bid_amount`, `targeting`, `placement`, `placement_soft_opt_out`, `promoted_object`, `optimization_goal`, `billing_event`, `destination_type`, `pacing_type`, `smart_promotion_type`, `special_ad_categories`, `special_ad_category_country`, `spend_cap`, `dsa_beneficiary`, `dsa_payor`, `is_dynamic_creative`, `adset_schedule`, `is_skadnetwork_attribution`, `degrees_of_freedom_spec`, `url_tags`, `contextual_multi_ads`, `instagram_user_id`, `tracking_specs`, `conversion_domain`, `source_campaign_id`, `source_adset_id`, `source_ad_id`, `authorization_category`, `applink_treatment`). Status, identity, budget, and other read-only/state keys are rejected fail-closed. See "Destination path" below.
- **run ledger**: `ad-runs/<YYYY-MM-DD>-<slug>/ledger.json` at the workspace root (gitignored). Template: `templates/launch-ledger.example.json`. It is the durable record of plan approval, copy approval hash, reference/cleaned values, returned IDs, read-back status, and final assertions.
- **media classification**: for each asset note whether the source is a workspace-local file (for example under `assets/creatives/<strategy-id>/`) or a public URL, plus kind (`image`/`video`) and which backend can upload it. This decides the upload route in the media capability gate.

## Workflow

### 1. Load the strategy and tracking readiness

- Resolve the workspace's single account with `node scripts/workspace-account.mjs read`; if missing or invalid, stop and point to `templates/pre-setup-prompt.md`. Never read `.env` directly.
- Read the strategy document referenced by the user (typically under `strategies/`). Locate the fenced YAML block after `# READY FOR /meta-ads HANDOFF`.
- Read `tracking/tracking-config.md` if present; check the account ID against the configured workspace account, plus pixel ID, custom conversion ID, currency/timezone, and verification status. Stop on an account mismatch. If tracking readiness is missing or `UNKNOWN`, surface the gap; do not invent readiness. If the strategy, preflight, or an approval record names another account, stop; do not switch accounts.
- Read `strategies/<strategy-id>/copy-handoff.md` when present and confirm its approved block, version, and content hash match the strategy's synced copy/`copy_pool`. If it is missing when `copy_pool` is present, or mismatched, stop and route back to `/meta-copy`.
- Read relevant `context/` files if the user's strategy needs business fact confirmation.
- Run strategy validation:

  ```bash
  node scripts/validate-strategy.mjs <strategy.md> --strict-assets
  ```

  If it fails, stop and report the errors. Do not "fix" business decisions silently.

### 2. Read-only discovery (no writes)

Confirm actual capability and gather/verify facts before building the preflight:

- Determine available Meta interface(s) as described in Hard rule 1 and record the evidence (command/tool, date, result) in the run folder. Say once which backend is primary and which operations the other backend may carry.
- Read-only verify the configured account (ID, name, currency, timezone, status) matches the workspace setting and any existing tracking/strategy/preflight records. Stop on absence or mismatch. Also verify Page accessibility, pixel association, Instagram account when available, and existing campaigns/ad sets that could collide with the strategy's names. Check existing objects for duplicate names before any create.
- If the account currency/timezone differs from the strategy/preflight, stop and resolve with the user. Currency and timezone mismatches are hard blockers (amounts in minor units depend on currency).
- If a read fails, treat the fact as unknown; do not fabricate. If auth is missing, present the auth steps needed and stop.

### 3. Destination path and reference selection

Ask the user whether this ad goes into existing structure or new structure. The decision must be expressible in the workspace's approved strategy and preflight `destination` block; never write account-derived values that are not in the approved plan.

- **Existing structure**: list the account's ACTIVE and PAUSED campaigns and ad sets with the read-only backend. Present name, ID, objective, and status; the user picks the target. Confirm the account (name and ID), campaign, ad set, and landing URL back. Record `destination.mode: "existing"` with `reference.campaign_id` and `reference.adset_id` in the preflight. The strategy still defines the approved creative/ad-set plan; if the strategy specifies a new campaign/ad set, existing-structure reuse requires updating the strategy and re-running validation/preflight/approval first.
- **Mirror existing structure (new paused structure copying a reference)**: use a reference the user chooses from live read-only reads (the connected MCP's entity/creative reads or `meta ads <resource> get <ID> --fields ... --output json`). Read `references/rebuild-fields.md` in this skill folder before starting; its cloning rules and verify-after-create diff are the contract. Fields the live read cannot see (for example attribution windows, frequency caps, creative enhancement specs on an MCP-only read) are gaps: show them as `unverifiable on this tier`, never guess or treat a missing key as a setting. If a required setting cannot be read, ask the user for the value or choose a different path. Put the reference IDs in `destination.reference` and any extra mirrored settings not already carried by the strategy/tracking fields in `destination.mirrored_fields` (allowlisted keys only); update the strategy for strategy-supported fields (names, budgets, targeting, copy, URLs). Re-run both validators and re-obtain explicit approval before writing.
- **New structure (broad fallback)**: when no usable reference exists or the user asks for broad targeting. Use `destination.mode: "new"` (or omit `destination`). Keep targeting broad (countries, age range, optional gender; do not invent interests or custom audiences). Use the strategy/preflight as the approved plan.

For any path, present the plan summary with each value labeled by its source ("from reference <name/ID>", "from strategy", "from tracking config", "from brief") before approval. Never present a reference value as approved merely because it exists in the account. Changing the destination block changes `plan_digest`; re-approve.

### 4. Build the preflight JSON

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
  "destination": {
    "mode": "new"
  },
  "strategy_path": "strategies/<strategy-id>/strategy.md",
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
- `account.ad_account_id` must equal both the workspace's configured `META_ADS_ACCOUNT_ID` (resolved with `node scripts/workspace-account.mjs read`) and the ready tracking config's account ID. Any mismatch is a hard blocker; never switch accounts.
- `destination` is optional (`new` when omitted). When present, its `mode`/`reference`/`mirrored_fields` shape is validated fail-closed as described in Required inputs, and the whole block is included in `plan_digest`. Any destination change invalidates approval.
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

Before user approval, the validator reports approval-field errors plus any other problem; use it to resolve every non-approval error (tracking readiness, manifest approval, asset path match, currency/pixel/URL mismatch, aggregate budget cap, UTM/strategy errors). The error output also includes the expected `plan_digest`. Do not present a plan as ready while any non-approval error remains. Once the user explicitly approves the exact preview, write the real approval record including the matching `plan_digest`, then re-run the validator and require `allowed: true` with zero errors. Any change to the preflight, strategy, tracking config, copy handoff, or manifest invalidates the digest and requires re-approval.

### 5. Present the exact preview and request paused-creation approval

Present a complete, exact summary derived from the validated plan, preflight, and destination choice:

- **Interface and evidence:** which Meta interface will be used for each operation (MCP and/or CLI), read-only verification results, and any unverified assumptions or unavailable capabilities.
- **Account:** ad account ID/name, currency, timezone, status; Page ID/name; Instagram account ID if used; pixel ID; tracking status.
- **Destination:** existing / mirror / new, with reference campaign/ad set/ad names and IDs if any, and which values came from the reference versus the brief/strategy.
- **Campaigns:** exact campaign names, objectives, daily budgets in minor and major units, durations, optimization goals, promoted objects (`custom_conversion_id` if present).
- **Ad sets:** exact names, targeting summary (geo, age, interests/behaviors if any, placements), budgets if relevant, optimization/billing settings.
- **Creatives and assets:** exact creative names, format, asset file paths and existence/status, copy (primary text, headline, description, CTA, and the full `copy_pool` when present, with the approved copy handoff version/hash), destination URLs with UTMs.
- **Media plan:** per asset, whether it is a local file or public URL and which backend will upload it; whether video processing must be awaited; cover source (auto-generated or user-supplied).
- **Thresholds:** kill thresholds and scale thresholds exactly as in the strategy.
- **Run ledger:** the `ad-runs/<run>/ledger.json` path that will be written before the first mutation.
- **Creation status and limits:** every object will be created `PAUSED`; activation is NOT included; note that paused objects do not spend.
- **Risks/gaps:** anything unverified (for example pixel association, asset approval, missing tracking, unreadable reference fields), duplicate name collisions, or changes since prior approval.

Then ask for explicit approval to create **paused** objects only, for example: "Reply with explicit approval to create these exact paused objects under `act_...`; approval covers paused creation only, not activation." Do not proceed on silence or vague affirmation. An explicit approval is recorded with:

- `approved: true`
- `approved_by`: the user identifier/name the user provides or the session user label (never invent a human identity)
- `approved_at`: current ISO timestamp (not in the future)
- `scope`: `"create-paused"`
- `plan_digest`: the SHA-256 digest printed by the validator for exactly this preflight + strategy + tracking config + manifest (+ copy handoff). Recompute/re-approve after any change.

An optional read-only `meta-reviewer` subagent review can be requested or run for the preflight before sign-off; its verdict does not replace user approval. If the reviewer flags a blocker, resolve it before proceeding.

### 6. Re-validate after approval

Update the preflight file with the real approval record, confirm the preview matches the file exactly (account, Page, pixel, landing URL, budgets, assets, thresholds, destination plan), and re-run:

```bash
node scripts/validate-campaign-preflight.mjs <preflight.json>
```

Require success (`allowed: true`, zero errors). If the validator fails, do not write; report the failure. The preflight validator does not call Meta - it only checks the plan. Immediately before writing, re-confirm capability/auth and (where available) re-read the account state to detect any concurrent changes since preview. If state changed, stop and re-preview.

### 7. Copy approval gate (before any create or upload)

Media approval, plan approval, and "go build it" do not approve copy. Nothing is created (no campaign, no ad set, no upload, no creative, no ad) until this gate has passed in the current conversation. The gate covers one canonical copy pool per run: if strategy creatives carry distinct `copy_pool` payloads, stop and run each distinct pool as its own run with its own ledger and hash, or ask the user to align them; never reuse one `copy_pool_hash` across different text.

1. **Show the whole pool verbatim.** One message, plain text, nothing paraphrased or truncated: every primary text (numbered 1 to 5), every headline (1 to 5), every description (1 to 3), the CTA type, the destination URL, and the media pairing (which file or asset gets this pool). Surface every validator warning from the `human-ad-copy` handoff, plus any field-length problem you can already see (Meta truncates or rejects over-length text).
2. **Write the canonical pool file** to the run folder as `ad-runs/<run>/copy-pool.txt` (UTF-8, LF line endings, no trailing whitespace), in this fixed order so the hash is reproducible:

   ```text
   PRIMARY 1: <text>
   ...
   PRIMARY 5: <text>
   HEADLINE 1: <text>
   ...
   HEADLINE 5: <text>
   DESCRIPTION 1: <text>
   ...
   DESCRIPTION 3: <text>
   CTA: <TYPE>
   DESTINATION: <URL>
   MEDIA: <file name or asset id>   (one MEDIA line per asset)
   ```

3. **Compute and show the content hash.** Use Node (cross-platform) or an equivalent available tool:

   ```bash
   node -e "const{createHash}=require('node:crypto');const{readFileSync}=require('node:fs');console.log(createHash('sha256').update(readFileSync(process.argv[1])).digest('hex'))" ad-runs/<run>/copy-pool.txt
   ```

   Confirm the pool matches the approved `copy-handoff.md` version/hash and the strategy creative fields. A mismatch with the approved handoff stops the build.
4. **Ask for approval of exactly that text**, naming the hash: "Approve this copy pool as shown (sha256 <first 12 characters>)?" Wait for an explicit yes about the copy. "Looks good", "go", "build it", "get these built", a thumbs-up on the media, or approval of the plan summary are not copy approval; ask again in plain words. A form or button that timed out is not approval either.
5. **Record it in the ledger:** `copy_handoff_path`, `copy_handoff_version`, `copy_pool_hash` (`sha256:<hex>`), `copy_approval.wording` (the user's approval message, verbatim), and `copy_approval.at`. The ledger stores the hash and approval note only, never the pool text itself.
6. **Any change invalidates approval.** If a single character of any line changes later (a validator fix, a field-length cut, a new CTA, a different URL, another media pairing), rewrite `copy-pool.txt`, recompute the hash, re-validate the strategy/preflight, and run the gate again. Before every creative create, recompute the hash of the file you are about to map into fields and compare it to `copy_pool_hash` in the ledger; a mismatch stops the build.

### 8. Write the run ledger (before the first mutation)

Every launch owns a run folder `ad-runs/<YYYY-MM-DD>-<slug>/` at the workspace root, and inside it `ledger.json` (gitignored). `ad-runs/` holds real entity IDs and is never committed and never pasted into chat in full. The ledger is the only durable record of what this run created, what was approved, and what was verified.

1. **Write the ledger before the first mutation**, right after the plan and copy pool are approved and before any upload or create. Start from `templates/launch-ledger.example.json`, with at least:

   ```json
   {
     "schema_version": 1,
     "run_key": "<YYYY-MM-DD>-<slug>",
     "created_at": "<ISO timestamp>",
     "workspace_root": "<absolute path>",
     "backend": "mcp | cli | mcp+cli",
     "creative_backend": "mcp | cli",
     "ad_account": { "name": "<name>", "id": "act_<id>" },
     "preflight_path": "strategies/<strategy-id>/preflight.json",
     "plan_digest": "<sha256>",
     "plan": {
       "destination_path": "existing | mirror | new",
       "campaign": { "name": "...", "id": "<existing id or null>", "objective": "..." },
       "ad_set": { "name": "...", "id": "<existing id or null>", "daily_budget_minor_units": 0 },
       "media_assets": [ { "label": "<file name or asset id>", "kind": "image | video", "source": "local | url | existing" } ],
       "variants_per_creative": { "bodies": 5, "titles": 5, "descriptions": 3 },
       "expected_creatives": 0,
       "expected_ads": 0,
       "reference": { "campaign_id": null, "adset_id": null, "ad_id": null }
     },
     "plan_approval": { "wording": "<verbatim>", "at": "<ISO timestamp>" },
     "copy_handoff_path": "strategies/<strategy-id>/copy-handoff.md",
     "copy_handoff_version": "<version>",
     "copy_pool_hash": "sha256:<hex>",
     "copy_approval": { "wording": "<verbatim>", "at": "<ISO timestamp>" },
     "objects": [],
     "events": []
   }
   ```

   `expected_creatives` and `expected_ads` both equal the number of media assets (one flexible creative and one ad per asset). If the user explicitly accepted a single-variant creative for an asset, record that asset's override and the user's wording in `events`.
2. **Append every returned ID immediately**, in the same turn the tool returns it and before the next call, as an entry in `objects`: `{ "type": "image | video | campaign | adset | creative | ad", "id": "...", "name": "...", "status": "PAUSED | created | processing | ACTIVE | DELETED", "backend": "mcp | cli", "created_at": "<ISO>", "verified": false }`. A failed call is an event (`{ "at", "event": "create_failed", "type", "error" }`), never a silent retry. Update `status` and `verified` after the read-back in the verify step.
3. **On any retry or resumed session, read first, create second.** Read the ledger, then read the remote state (the ad set's ads and the account's creatives and media by name using live read tools) and reconcile: an object in the ledger that exists remotely is reused; an object that exists remotely under this run's name but is missing from the ledger is appended, not re-created. Transport ambiguity (a timeout, a bare "Server returned an error response", a session-expired page during a write) means read back, never re-create.
4. **Duplicate identical build requests resume the existing run.** Before opening a new ledger, scan `ad-runs/*/ledger.json` for a run with the same `ad_account.id`, the same `copy_pool_hash`, the same media labels, and the same destination that is not marked `completed` or `retired`. If one exists, tell the user and continue that run from its ledger instead of starting another.
5. **Close the run** by writing `completed_at` and the final assertion from the verify step (`"final_assertion": { "non_deleted_ads": N, "run_owned_creatives": N, "asserted_at": "<ISO>" }`) once everything has been read back.

### 9. Media capability gate and upload

Decide per asset which backend can carry it, and say so before the first upload:

1. **Check the live tool list** for upload tools (for example `ads_creative_upload_image` / `ads_creative_upload_video` or equivalent under the configured MCP server's registered prefix). Absence means the MCP cannot upload in this session.
2. **The MCP upload tools take public URLs only.** A local workspace file path never works with MCP upload tools: the server downloads the bytes itself, and Google Drive/Dropbox-style share links fail because they return a sign-in page. A local file goes through the CLI: `meta ads creative create --image ./file` or `--video ./file` uploads it as part of creating the creative.
3. **Rollout or interop replies mean unavailable, not bad credentials.** If an upload tool replies "This tool is new and is being gradually rolled out", route the upload to the CLI if installed; record the message in the ledger `events`. Do not regenerate tokens or retry.
4. **If the MCP cannot upload the asset and the CLI is not installed, stop.** Offer exactly two choices: install and configure the official Meta Ads CLI route (the user configures auth; never ask for a token in chat), or provide a direct, publicly reachable URL for the file. Never improvise a Graph API upload, never guess a URL, and never substitute a different file or an asset from another ad.
5. **MCP upload (public URLs).** Pass the URL to the image/video upload tool (`image_url` / `video_url`). Append the returned image hash or video ID to the ledger at once. Video processing is asynchronous: poll the video status tool (`ads_get_ad_videos` with `video_ids` and `fields: ["status", "picture"]` or the live equivalent) until `status.video_status` is `ready` before creating the creative. Do not create the ad the same second the upload returns.
6. **CLI upload (local files).** No separate upload step; the upload happens inside `meta ads creative create`. If an ad create fails with a video-processing error, wait, read the ledger, list the ad set's ads to confirm nothing was created, then retry the ad create only. Do not re-run the creative create; that would upload the video again and leave a duplicate creative.
7. **Video cover rule (both backends).** The cover is the video's own frame: Meta's preferred thumbnail (the `picture` returned once the video is ready, or the CLI's auto-generated thumbnail) or a frame the user chose and supplied as a file. Never an unrelated image, an image from another ad, or an image ad's hash.
   - MCP: prefer creating the ad through an inline video creative whose `video_data` carries `video_id`, the copy, the link, and the CTA with no unrelated `image_hash`/`image_url`, or pass the video's own `picture` URL when a thumbnail is required.
   - CLI: `--video ./file` alone; add `--image` next to `--video` only when the user supplied a custom thumbnail file, and then only that file is the cover.
   - **Verify the processed thumbnail before reporting success.** After the ad exists, fetch a preview where the backend offers one and look at the rendered cover: it must be a frame of this video. If you cannot view images, ask the user to confirm the cover in the preview or Ads Manager and record their answer in the ledger. A cover you did not verify is reported as "cover: unverified", never as done.
8. You can list already uploaded media with `ads_get_ad_images` / `ads_get_ad_videos` (MCP) when the user wants to reuse previously uploaded media; a reused asset is recorded in the ledger with `"source": "existing"` so retirement knows not to delete it.

### 10. Build the creative

**The contract: one flexible creative per media asset.** Each approved image or video becomes exactly one creative whose `asset_feed_spec` carries all 5 primary texts (`bodies`), 5 headlines (`titles`), and 3 descriptions (`descriptions`) from the approved pool, plus the link and CTA. Meta then tests the combinations inside that one ad unit. Never reduce the pool to one variant on your own, and never build one ad per variant.

**Which backend builds it.** Check the live schema first:

- `ads_create_creative` on the MCP typically takes scalar `message`, `headline`, and `description` fields and may have no `asset_feed_spec` parameter (re-check your live schema; later server versions may add it). Unless your live schema shows an `asset_feed_spec` (or an equivalent multi-value) input, the MCP cannot build the flexible creative.
- The official Meta Ads CLI can: `meta ads creative create` with each plural flag repeated once per value, or `--asset-feed-spec @feed.json` (verify flag spellings with `--help` in the installed version).

Before creating anything for an asset:

1. If the MCP route is primary and the CLI is installed and authenticated to the same account by ID, build this creative on the CLI and say so once ("creatives go through the Meta Ads CLI because the MCP cannot carry the copy pool"). Record `creative_backend: "cli"` in the ledger. The campaign, ad set, ad, preview, and verification can stay on the MCP.
2. If the CLI is not installed (or cannot authenticate to the same account), **stop before creating anything** and offer exactly two choices:
   - install and configure the official Meta Ads CLI route for creatives, then continue; or
   - explicitly accept a **single-variant creative** for this asset (primary text 1, headline 1, description 1, or the three the user names), recorded in the ledger `events` with the user's wording and shown as "1 / 1 / 1 at the user's explicit choice" in the report.

   "Just do what you can" is not a choice of the second option; ask plainly. Do not offer a third option that changes the ad count.
3. Recompute the hash of `copy-pool.txt` and compare it to `copy_pool_hash` in the ledger before mapping any text into a flag or parameter. A mismatch stops the build.

**CLI (preferred for the flexible creative):** run `meta ads creative create` with the approved inputs mapped onto its flags (verify exact flag names with `meta ads creative create --help`):

```bash
meta ads creative create --name "<name>" --page-id <PAGE_ID> \
  [--instagram-actor-id <IG_ID>] \
  --image ./assets/creatives/<strategy-id>/<file> \
  --bodies "<primary 1>" --bodies "<primary 2>" --bodies "<primary 3>" \
  --bodies "<primary 4>" --bodies "<primary 5>" \
  --titles "<headline 1>" --titles "<headline 2>" --titles "<headline 3>" \
  --titles "<headline 4>" --titles "<headline 5>" \
  --descriptions "<description 1>" --descriptions "<description 2>" \
  --descriptions "<description 3>" \
  --link-url <URL> --call-to-action <CTA> --output json
```

- **Identity:** `--page-id <PAGE_ID>` is required; add `--instagram-actor-id <IG_ID>` when the ID is known and supported.
- **Asset:** `--image ./file` or `--video ./file` (the upload happens here). With `--video`, no `--image` unless the user supplied a custom thumbnail.
- **Link and CTA:** `--link-url <URL>` and `--call-to-action <CTA>`.
- **Text:** repeat each plural flag once per value. `--bodies` (max 5), `--titles` (max 5), and `--descriptions` (max 5) are repeated flags: `--titles "A" --titles "B"`. Putting several values after a single flag is wrong: the CLI keeps only the first value and rejects the rest. The equivalent long form is `--asset-feed-spec @feed.json`, where `feed.json` in the run folder holds `bodies`, `titles`, `descriptions`, `link_urls`, `call_to_action_types`, and the media reference; use it when a mirror carries the reference's full `asset_feed_spec` structure.
- **Mirror mode:** the creative also carries the reference's `degrees_of_freedom_spec` verbatim (`--degrees-of-freedom-spec @dof.json` on the CLI), plus `url_tags`, `contextual_multi_ads`, `instagram_user_id`, and the CTA type unless the brief changed them; see the cloning rules in `references/rebuild-fields.md` and the MCP limitation on `asset_feed_spec` and `url_tags`. Do not "improve" the enrollment: an `OPT_OUT` in the reference stays `OPT_OUT`, and an absent spec stays absent (platform defaults), because matching the reference is the point. Never silently drop a field the backend cannot write; list it as a delta in the verify report.
- **If the command fails, stop and show the user the exact error and the exact command** before doing anything else. Check `--help` for the flag spelling and fix that if it is the cause. Do not fall back to a single variant on your own and do not split the pool across several ads. The only alternatives are the ones in the contract above (fix the CLI call, or the user explicitly accepts a single-variant creative), and the report says exactly how many variants were attached.
- **MCP (a user-accepted single-variant creative, or a live schema that exposes `asset_feed_spec`):** call `ads_create_creative` after checking its live parameter schema, mapping identity (Page ID, Instagram account when available), asset (image hash or video ID with the cover rule), link and CTA, and the approved text. If the live schema exposes an `asset_feed_spec` (or equivalent), pass the full pool through it and treat the read-back assertion as proof that it landed.

Never edit the approved copy while mapping it into fields. If a field limit forces a cut, go back to the user with the exact problem and get a new approved version.

### 11. Create the ad (PAUSED)

Create the ad with the target ad set ID, the creative ID, a clear ad name (a good default: `<creative-slug> | <angle> | <date>`), and **PAUSED** status: `ads_create_ad` (MCP) or `meta ads ad create <AD_SET_ID> --name "<name>" --creative-id <CREATIVE_ID> --status PAUSED --output json` (CLI). In mirror mode add the reference's `tracking_specs` and `conversion_domain` (and `source_ad_id` where the backend takes it) as the cloning rules describe. One creative per ad, one ad per media asset: the number of ads equals `expected_ads` in the ledger, never more. If the user approved multiple media assets, repeat the media/creative/ad steps per asset in the same ad set unless the plan said otherwise. Append the ad ID to the ledger the moment it returns.

Creating campaigns and ad sets follows the same order: campaign → ad set(s) → creative(s) → ad(s), each explicitly created `PAUSED` on the approved account, with exact approved names, budgets, targeting, promoted objects, URLs, and assets. Never include `ACTIVE` status or activation flags. Use the approved account (`act_...`) and Page explicitly; do not rely on ambient CLI defaults that could point to another account (`meta ads adaccount current` shows which account the CLI is pointed at; pass `--ad-account-id <act_ID>` or confirm it matches).

If creation fails, read the error carefully and fix the actual cause. On the MCP, check error-diagnostics tools (`ads_get_errors`) for account-level problems. On the CLI, the command prints the API error itself (exit code 4 is an API error, 3 is an authentication error); for an ad that was created but is flagged, read `effective_status` and `issues_info` from `meta ads ad get <ID> --output json` (the same `get` works on the ad set and campaign). Do not blind-retry a mutation; a retry after an ambiguous failure can create duplicates. Read the ledger, then list the ad set's ads to see whether the ad actually got created; a transport error is read back, never re-sent.

### 12. Verify after create (read-back)

A create that returned an ID is not proof the settings landed. Read every created campaign, ad set, creative, and ad back from Meta before any preview or report:

- Confirm each object exists, belongs to the approved ad account/Page, and its actual status/effective status is `PAUSED`.
- Confirm key fields match approval: names, budgets (minor units), duration/schedule, objective, optimization goal, promoted object, targeting, destination URLs with UTMs, creative/copy/asset linkage.
- **Flexible creative assertion:** for each run-owned creative, read back the `asset_feed_spec` (or equivalent flexible-copy structure) and assert it holds exactly 5 `bodies`, 5 `titles`, and 3 `descriptions` (or the single variant the user explicitly accepted). If the read tier cannot return the spec (for example the MCP flattens creatives and cannot show it), report the assertion as `unverifiable on this tier`, never as passed, and ask the user to confirm in Ads Manager that the ad's text options list all five primary texts and five headlines. Any mismatch, missing variant, or silent reduction stops the run and is reported; do not guess.
- **Count assertion:** list the ad set's ads and the account's creatives by name, count the non-deleted ads and the run-owned creatives, compare both to `expected_ads` and `expected_creatives` in the ledger, and write the result into the ledger as `final_assertion`. A count that is off (a duplicate from a retry, a creative created before a failed ad) is reported with the extra IDs and handed to the retirement flow; it is never quietly accepted. Mark each verified object `"verified": true` in the ledger.
- **Mirror mode:** follow `references/rebuild-fields.md` "Verify after create": read the new campaign, ad set, ad, and creative back using the same live read capability used for the reference; diff field by field against the cleaned reference built from the approved strategy and preflight `destination.reference` / `destination.mirrored_fields`. Report every delta as a row with field name, expected value (from the cleaned reference), and actual value (from read-back from Meta); a key present in the reference but absent in read-back is a delta (`actual: absent`); a key absent from the reference but present in read-back is a delta unless it is on the harmless list or a platform default (say which). Harmless expected deltas: new IDs, `PAUSED` status, the new name, new parent IDs, new media hashes/video IDs, `source_*` provenance fields, and `effective_*` echoes the platform recomputes. A field the read tier cannot see is reported as `unverifiable on this tier`, never as matched. A read-back that fails is not a pass: say the read failed, keep the created IDs, and mark the mirror unverified.
- If a delta is a real mismatch (wrong optimization goal, enhancement enrolled the other way, targeting key dropped), do not fix it by re-creating on your own. Show the delta, propose the exact update or delete-and-recreate, and wait for the user's confirmation; a paused entity with a wrong setting is safe to leave paused while they decide.
- Record actual returned IDs and statuses in the ledger. If any object is missing, active unexpectedly, mismatched, or duplicated, STOP and report immediately; do not activate anything and do not retry creates blindly.
- Return to the user: all object IDs, actual statuses, what was created, what was skipped/failed, and the Ads Manager URL (`https://business.facebook.com/adsmanager/manage/campaigns?act=<NUMERIC_ID>` with `act_` removed). Note that everything remains paused.

### 13. Preview and launch report

1. **MCP:** fetch a preview with the preview tool (`ads_get_ad_preview`) if it exists in the live tool list; ask which placement format the user wants if the tool offers options (feed and story/reel are useful defaults). **CLI:** if the installed version has no preview command, the report line reads "Preview: review in Ads Manager (search the ad name or ID)".
2. Report the launch in one block the user can keep:

```markdown
## Launch report: <campaign or ad name>
Backend: MCP | CLI | MCP with creatives on the CLI
Run ledger: ad-runs/<run>/ledger.json (run key <run>)
Ad account: <name> (<act_ID>)
Destination path: existing | mirror of <reference campaign / ad set / ad, names and IDs> | new (broad)
Everything below is PAUSED. Nothing spends until you activate it.

| Entity | Name | ID | Status |
|---|---|---|---|
| Campaign | ... | ... | PAUSED (or "existing") |
| Ad set | ... | ... | PAUSED (or "existing") |
| Media | ... | <hash or video id> | uploaded (or "existing") |
| Creative | ... | ... | created |
| Ad | ... | ... | PAUSED |

- Copy pool: sha256 <first 12 characters>, approved "<approval wording>"; copy handoff version <version>
- Copy variants attached: 5 / 5 / 3 in one flexible creative per media asset (read back: confirmed | unverifiable on this tier, user to confirm in Ads Manager) | 1 / 1 / 1 at the user's explicit choice
- Ads: <N> non-deleted (expected <N>); creatives: <N> run-owned (expected <N>)
- Video cover: verified from preview | confirmed by user in Ads Manager | unverified
- Destination: <URL> | CTA: <type>
- Daily budget on activation: <amount> (cap: <cap>)
- Preview: <link, or "review in Ads Manager">
- Verify after create: exact match | <N> deltas (table below) | unverified (<reason>)
- Mirror gaps (read tier limits) and fields no backend could write, if any: <list>

| Field | Expected (reference) | Actual (read-back) |
|---|---|---|
| ... | ... | ... |
```

The delta table and mirror lines appear only in mirror mode; on other paths the verify line reads "read back: PAUSED, parents and creative link confirmed" or names what was off.

3. Tell the user how to review it in Ads Manager and that they can activate either there or by asking you (which requires the separate activation gate below).

### 14. Partial failures and retries

Maintain a ledger of each intended object (type, name, parent, payload digest) with result: created (ID) / failed (error) / not attempted.

On a partial failure:

1. Stop further writes immediately.
2. Read the account state to inventory what actually exists (by exact names/IDs) and confirm statuses.
3. Report exactly what succeeded (with IDs and verified `PAUSED` status), what failed (safe error summary with no credentials), and what was never attempted.
4. Reconcile duplicates: if a create response was ambiguous, read first by name before considering any retry.
5. Retry only the failed operation, and only after confirming it does not already exist. A retry that creates a new billable/visible object is itself a live write - show the exact retry preview and obtain explicit user approval again unless the user's original approval explicitly covered retrying only the named failed item. Never blindly loop creates.
6. Rate limits/transient read errors: reads may be retried with backoff. Writes should not be hammered; wait/backoff and report.

Never mark a partially completed run as complete.

### 15. Separate activation gate

Activation is a distinct live mutation that starts spending. Do not perform it during creation. It requires all of the following:

- Campaign creation completed and every intended object read back as `PAUSED` and matching approval.
- A new, separate explicit user instruction to activate specific objects.
- An activation approval record written to `ad-runs/<run>/activation-approval.json` (gitignored) with `scope: "activate"`, `approved: true`, `approved_by`, valid ISO `approved_at`, `run_key`, `plan_digest`, `ad_account_id`, `wording` (the user's confirmation verbatim), and `object_ids` (`campaign`, `adset`, and `ad` arrays of the exact numeric IDs approved). Never reuse `scope: "create-paused"` approval or the ledger copy approval as activation approval.
- An exact activation preview listing every object ID that will change, current status, target status, account, Page, daily budget (minor and major units), currency, and the fact that spend can begin immediately. Remind the user that an ACTIVE ad still does not deliver while its ad set or campaign stays `PAUSED`, so list every level that needs flipping.
- Re-read current statuses just before changing them; if any object is not in the expected paused state or has changed, stop and report.
- Confirm the Meta interface with read-only capability/auth checks.

Only then set the approved objects to `ACTIVE`, bottom-up or top-down as the user chose, one call per entity where the backend requires it (`ads_activate_entity` on the MCP or `meta ads <campaign|adset|ad> update <ID> --status ACTIVE --output json` on the CLI). Read back each object and confirm the actual status. Record the activation in the ledger (`status: "ACTIVE"` on each object plus an `activated` event with the confirmation wording). If activation partially succeeds, report exact statuses and stop; do not continue activating remaining objects automatically. Never auto-scale, raise budgets, or run any optimization action without separate explicit approval for that exact change. No Activation flag may be added to the preflight create flow (`activate` stays `false`).

Pausing an ACTIVE entity at the user's request also goes through confirmation (state what will stop delivering), then the update call, and the ledger records it.

### 16. Retirement and cleanup (run-owned objects)

When the user asks to retire, undo, or clean up a run, or when the count assertion finds extras, retire everything the run owns, not just the ads.

1. **Build the cleanup plan from the ledger plus a fresh remote read:** every run-owned ad, creative, and uploaded image or video (never an object recorded with `"source": "existing"`, and never a campaign or ad set that existed before the run unless the user names it by ID). List each with type, name, ID, and current remote status.
2. **Confirm the plan** with the user in this conversation, by ID. A cleanup is a mutation and gets the same explicit confirmation as a create.
3. **Delete bottom-up:** ads first (`ads_update_entity` with status `DELETED` if the live schema offers it, or `meta ads ad delete <ID> --output json` on the CLI), then creatives (`ads_creative_delete` or `meta ads creative delete <ID> --output json`), then media where the backend offers a delete (check the live tool list and `--help`; if no delete exists for media, say so and leave the asset, recorded as `retained`). Never pair `--no-input` with `--force` unless the user asked for that exact deletion by ID.
4. **Read back each object** and require the remote state to show `DELETED` (or "not found" where the API removes the object entirely) before marking it `DELETED` in the ledger with a timestamp. A delete call that returned without an error is not proof; the read-back is.
5. **Final assertion:** the exact count of non-deleted run-owned ads and creatives (target: 0 for a full retirement, or the number the user asked to keep), written to the ledger as `final_assertion` with `retired_at`, and reported to the user with the IDs that were removed and any that were retained.

Use `/meta-retire` for this flow.

## Backend call reference (verify live)

Names drift between server/CLI versions: your live OpenCode tool list, `--help`, and API responses override this table. Always pass `--output json` on the CLI and inspect the live schema before calling. The CLI creates everything PAUSED by default, but still pass `--status PAUSED` explicitly so the intent is visible in the command.

| Purpose | Meta MCP tool (live registered name) | Official Meta Ads CLI |
|---|---|---|
| List ad accounts | `ads_get_ad_accounts` | `meta ads adaccount list --output json` (configured account: `meta ads adaccount current`) |
| List Pages / Instagram accounts | `ads_get_ad_account_pages` / `ads_get_user_pages` / `ads_get_ig_accounts` | `meta ads page list --output json`; IG list is not available on the CLI, take the ID from approved context or ask the user |
| Read campaigns / ad sets / ads | `ads_get_ad_entities` with `fields` | `meta ads campaign list --output json`, `meta ads adset list --output json`, `meta ads ad list --output json`; single entity `meta ads <resource> get <ID> --fields <list> --output json` |
| Read creatives | `ads_get_creatives` with `creative_ids` (flattened; no `asset_feed_spec`/`degrees_of_freedom_spec`) | `meta ads creative list`; `meta ads creative get <ID> --output json` (whether it returns `asset_feed_spec`/`degrees_of_freedom_spec` is UNVERIFIED, check live) |
| Create campaign (PAUSED) | `ads_create_campaign` with `name`, `objective`, `status: PAUSED`, optional `daily_budget`/`lifetime_budget` (minor units, CBO only), `bid_strategy`, `special_ad_categories`, `pacing_type`, and mirror fields such as `source_campaign_id` where live schema offers them | `meta ads campaign create --name "<name>" --objective <OBJECTIVE> [--bid-strategy <STRATEGY>] [--daily-budget <minor units>] [--special-ad-categories ...] --status PAUSED --output json` |
| Create ad set (PAUSED) | `ads_create_ad_set` with `campaign_id`, `name`, `status: PAUSED`, `optimization_goal`, `billing_event`, `targeting` (raw JSON), `promoted_object`, optional budget (ABO only), `bid_strategy`, `bid_amount`, `attribution_spec`, `dsa_beneficiary`/`dsa_payor`, and mirror fields where live schema offers them | `meta ads adset create <CAMPAIGN_ID> --name "<name>" --optimization-goal <GOAL> --billing-event <EVENT> [--daily-budget <minor units>] --targeting @targeting.json [--promoted-object @promoted.json \| --pixel-id <ID> --custom-event-type <EVENT>] [--attribution-spec '<json>'] [--dsa-beneficiary <ID> --dsa-payor <ID>] --status PAUSED --output json` |
| Upload media | `ads_creative_upload_image` / `ads_creative_upload_video` (public URL only; never a local path) | No separate step: `meta ads creative create --image ./file` or `--video ./file` uploads the local file |
| Create creative | `ads_create_creative` (typically scalar `message`/`headline`/`description`; no `asset_feed_spec`, so it cannot build the one flexible 5/5/3 creative unless the live schema exposes an equivalent) | `meta ads creative create --name "<name>" --page-id <PAGE_ID> [--instagram-actor-id <IG_ID>] --image ./file --bodies "..." (x5) --titles "..." (x5) --descriptions "..." (x3) --link-url <URL> --call-to-action <CTA> --output json` or `--asset-feed-spec @feed.json` |
| Inspect / fix / delete a creative | `ads_get_creatives` / `ads_creative_update` / `ads_creative_delete` | `meta ads creative list`, `get <ID>`, `update <ID>`, `delete <ID>` with `--output json` |
| Create ad (PAUSED) | `ads_create_ad` with `adset_id`, `name`, `creative` (`creative_id`), optional `tracking_specs`, `conversion_domain`, `source_ad_id`, `status: PAUSED` | `meta ads ad create <AD_SET_ID> --name "<name>" --creative-id <CREATIVE_ID> [--tracking-specs '<json>'] [--conversion-domain <domain>] --status PAUSED --output json` |
| Preview an ad | `ads_get_ad_preview` | Not available in the CLI; review the paused ad in Ads Manager by name or ID |
| Activate (separate gate) | `ads_activate_entity` | `meta ads <campaign\|adset\|ad> update <ID> --status ACTIVE --output json` |
| Pause / update status | `ads_update_entity` | `meta ads <campaign\|adset\|ad> update <ID> --status PAUSED --output json` |
| Delivery / rejection errors | `ads_get_errors` | `meta ads <resource> get <ID> --output json`, read `effective_status` and `issues_info` |
| Field help | `ads_get_field_context` / `ads_get_help_article` | `meta ads <resource> <action> --help` |
| Retire run-owned ads / creatives / media (separate confirmation) | `ads_update_entity` status `DELETED` where live schema offers it; `ads_creative_delete`; media delete only if live tool exists | `meta ads ad delete <ID> --output json`; `meta ads creative delete <ID> --output json`; media delete only per `--help` |

CLI exit codes: 3 is an authentication error and 4 is an API error; report the actual error instead of guessing. Mirror create flags on the CLI (`source_campaign_id`, `source_adset_id`, `source_ad_id`, `frequency_control_specs`, `bid_constraints`, `adset_schedule`, `is_dynamic_creative`) are UNVERIFIED on 1.1.0: check `--help`, and if neither backend can carry the field, stop and report the gap rather than inventing a write path.

## Guardrail checks before every write

Confirm all of these and stop if any is false:

- [ ] Capability and auth confirmed in-session via read-only check; backend chosen and recorded.
- [ ] Strategy validation succeeded (`validate-strategy.mjs --strict-assets`).
- [ ] Preflight validation succeeded with `allowed: true` (`validate-campaign-preflight.mjs`).
- [ ] Approval record has `approved: true`, real `approved_by`, valid ISO `approved_at`, and the correct scope (`create-paused` for creation; `activate` + matching IDs for activation).
- [ ] Exact preview shown and explicitly approved; nothing changed since approval; `plan_digest` matches.
- [ ] Destination mode and any reference values are represented in the approved strategy/tracking and the validated preflight `destination` block (bound into `plan_digest`); unreadable reference fields are recorded as gaps, not guessed.
- [ ] Copy approval gate passed for one canonical pool: pool shown verbatim, canonical `copy-pool.txt` hash recorded in the ledger, matching the approved `copy-handoff.md` and strategy; any edit requires new approval.
- [ ] Run ledger written before the first mutation, ledger path gitignored, and every returned ID will be appended immediately.
- [ ] Account, Page, pixel, landing URLs, budgets, thresholds, and assets match the approved strategy and preflight.
- [ ] Every create is paused; `activate` is not true; no `ACTIVE` in create payloads.
- [ ] When `copy_pool` is present, the full 5/5/3 pool was approved (copy handoff + preflight digest) and the create plan builds one flexible ad unit per media asset, not five ads; if the backend cannot build it, stop and offer the two documented choices.
- [ ] Media capability checked per asset; local files go through the CLI; video processing/cover rule handled; no unrelated cover image.
- [ ] No secret appears in any command, log, file, or message; no direct Graph API write/read token path used.

## Pitfalls

- **Wrong account or ad set.** Always confirm hierarchy by name and ID before mutating. On the CLI, also confirm `AD_ACCOUNT_ID` / `--ad-account-id` and `meta ads adaccount current` point at the same account.
- **Video not processed.** The most common video-ad failure; wait and verify `status.video_status` is `ready` before creating the creative/ad.
- **Tool name drift.** Server versions and OpenCode namespaces differ. Trust your live tool list, `--help`, and API responses over names written in this skill.
- **Flag drift.** CLI versions differ; trust `--help` over flags written here, and say which flag you used if it differs.
- **Budget units on the CLI are minor units.** `--daily-budget 5000` is 50.00 in USD, not 5,000. Convert, then restate the human amount.
- **Silent copy edits.** The launcher launches; it does not rewrite. Copy changes go back through `human-ad-copy`/`/meta-copy`, then through the copy approval gate again (new hash, new approval, revalidated strategy/preflight digest).
- **"Build it" taken as copy approval.** Plan approval, media approval, or a timed-out approval form never approve the copy pool. The gate needs the verbatim pool shown and a yes bound to its hash.
- **Splitting the pool into five ads, or quietly shipping variant 1.** One flexible creative per media asset carries the whole pool. If the backend cannot build it, stop and offer the two documented choices; never change the ad count and never reduce the pool on your own.
- **Duplicate ads from retries.** After any ambiguous failure, read the ledger and the remote state before re-creating. A repeated identical build request resumes the existing run.
- **Retiring ads but leaving their creatives.** Cleanup covers ads, creatives, and uploaded media, and each one is read back as `DELETED`; pre-existing objects are never touched unless the user names them by ID.
- **Reading the MCP interop error as a token problem.** A bare "Server returned an error response" on every call, with `-32602` and `"meta" for Request must be an dict or null` underneath, is a client SDK defect. Switch to the CLI; do not regenerate tokens.
- **"Gradually rolled out" read as bad credentials.** That reply from an upload tool means the tool is unavailable for the account. Route the upload to the CLI.
- **Losing the workspace between sessions.** Paths are workspace-relative from this repository root; do not assume upstream Hermes directories. Never write account data outside `ad-runs/`.
- **Picking an account by name or from the available list.** Two accounts can share a display name, and this workspace permits only its configured `META_ADS_ACCOUNT_ID`. Resolve it with `node scripts/workspace-account.mjs read` and confirm by name and ID; stop on mismatch.
- **Treating enthusiasm as approval.** The create and activation gates need the restated entities and budget, then a yes.
- **Mirroring the wrong things.** The mirror copies settings, never status, never the budget amount, never the reference's media or copy. A reference that was ACTIVE still yields a PAUSED copy, and a reference budget is for context only.
- **Writing read-only echoes back.** `effective_*` keys, `targeting_relaxation_types`, and the rest of the strip list make the create fail or silently change targeting. Clean first, then write.
- **Trusting a partial read as complete.** An MCP-captured reference may not show attribution, frequency caps, or creative enhancement enrollment. Show those as gaps in the plan and as `unverifiable` in the verify report; never fill them in from memory.
- **Skipping the read-back.** A create that returned an id is not proof the settings landed. Read-back verification is part of the launch, not an optional extra.
- **Improvising a Graph write or direct token path.** This workspace has no direct Graph API route; a field or upload neither the MCP nor the CLI can carry is a stop-and-explain, not a curl POST.
- **Leaking a token.** Never echo, log, or save credentials; never enable shell tracing that prints expanded variables.

## References

- `references/rebuild-fields.md` - reading tiers available in this workspace, fields to capture per entity, normalization, cloning rules, and verify-after-create diff contract.
- `templates/campaign-preflight.example.json` - preflight schema example.
- `templates/launch-ledger.example.json` - run ledger template.
- `scripts/validate-strategy.mjs`, `scripts/validate-campaign-preflight.mjs` - required validators.
- `docs/META-AD-LAUNCHER-ADAPTATION.md` - mapping from upstream `meta-ad-launcher` to this workspace.
