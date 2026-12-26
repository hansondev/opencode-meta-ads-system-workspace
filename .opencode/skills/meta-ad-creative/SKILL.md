---
name: meta-ad-creative
description: Plan and produce static Meta ad creative assets from a validated strategy, using Nano Banana (photoreal/lifestyle), ChatGPT Image 2 / gpt-image-2 (typography/UI mimicry), or another approved adapter only when available and approved. Use when the user runs /meta-creative, asks to generate or plan ad images/creatives, or needs assets/creatives/<strategy-id>/manifest.json linking each asset to its strategy, concept, format, dimensions, source, file path, and approval status.
---

# Meta Ad Creative

Turn the creative production plan in a validated strategy into static ad assets (or a planning-only asset manifest when no approved provider is available) under `assets/creatives/<strategy-id>/`.

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first.

**This skill does not launch campaigns, call Meta, or approve its own work.** Generated assets stay `approval_status: "draft"` until a human reviews them. Nothing is claimed as generated unless a real file is verified on disk.

For Nano Banana generation, load the `nano-banana-image-ad` skill (`.opencode/skills/nano-banana-image-ad/SKILL.md`): it supplies the Nano Banana prompt rewrite rules, the three always-on safety suffixes, single-reference upload flow, cost/billing gate, polling, visual QA, and retry cap. Its rules are part of this creative phase and never relax any gate here.

For typography-heavy or UI-mimicry generation (dense small text, comparison tables, chat/comment threads, fake search results, iOS/Slack/ChatGPT-style UI, magazine mastheads, big-type hero statements), load the `chatgpt-image-ad` skill (`.opencode/skills/chatgpt-image-ad/SKILL.md`): it supplies gpt-image-2 prompt craft, the same three always-on safety suffixes, the MuAPI hosted MCP upload/reference flow (`muapi_upload_image` + single `image_url` via `muapi_image_edit`), cost/billing gate, `muapi_predict_result` polling, visual QA, and retry cap. Use the shared prompt library at `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` (read-only) and prefer `chatgpt-image-ad` when a template's Model notes mark `gpt-image-2` as clean, strong, preferred, or acceptable (keep any qualified caveat); use `nano-banana-image-ad` for photoreal/lifestyle concepts. Both hosted MuAPI image tools expose one `image_url` reference per call; a brief needing several references requires a verified multi-image tool or stays planning-only.

For video ad creatives (for example strategy `VID-UGC` / `VID-AI` creatives), route pre-production to `/meta-script` (`scripting-and-storyboarding`) first. Its plan lives under `marketing/scripts/<plan-slug>/production-plan.md` and is not an approved asset or a manifest entry; this skill still owns the manifest, file verification, and approval gates for any final asset.

## Required inputs

Read before doing anything:

1. **Strategy document:** `strategies/<strategy-id>/strategy.md` with the `# READY FOR /meta-ads HANDOFF` YAML block and its Creative Production Plan. Require the strategy to pass:
   ```bash
   node scripts/validate-strategy.mjs strategies/<strategy-id>/strategy.md
   ```
   If validation fails, stop and report the errors. Do not generate assets against an invalid or draft-untargeted strategy.
2. **Brand/voice context:** `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/audience.md` (skip fields marked `UNKNOWN`; ask rather than invent).
3. **Approved copy handoff (when present):** `strategies/<strategy-id>/copy-handoff.md` from `/meta-copy`. When approved, its 5/5/3 block is the source of truth for ad copy; the strategy creative entries carry the synced `primary_text`, `headline`, `description`, and optional `copy_pool`. Do not alter approved wording or invent alternatives. If the strategy lists creatives without grounded copy, point to `/meta-copy`; do not invent.
4. **Creative playbook rules:** `context/media-buying-playbook.md` §3 Creative Principles if present (hook formulas, body structure, CTA patterns, refresh rules). Do not invent a rule if missing; tag inferred choices `(low confidence - test small)` in the manifest `concept` or notes.
5. **Existing manifest:** `assets/creatives/<strategy-id>/manifest.json` if it already exists. Preserve existing approved entries; ask before overwriting or regenerating them.

If the strategy is missing, point the user to `/meta-strategy`. If required inputs are missing, ask or stop; never fabricate.

## Hard rules

1. **Explicit approval before any provider call.** Before calling Nano Banana, ChatGPT Image 2 / gpt-image-2, or any image provider, present exactly what will happen: adapter/provider and model, every prompt, number of calls, output paths, and the manifest path. Obtain explicit user approval for that call list. Approval of the strategy, `/meta-strategy`, or a previous batch is not approval for a new batch. If prompts, count, provider, or destinations change, ask again. When credits or paid usage apply, follow the `nano-banana-image-ad` or `chatgpt-image-ad` cost/billing gate (estimate with basis, retry allowance, explicit confirmation before each batch).
2. **Credentials come from the environment or the adapter's own auth.** For a direct Gemini/Nano Banana adapter the credential is `GEMINI_API_KEY` from the user's local environment or platform secret storage. MuAPI MCP authenticates with the `Authorization: Bearer {env:MUAPI_API_KEY}` header configured in `opencode.json`; the user sets `MUAPI_API_KEY` in the environment where OpenCode runs. A different approved local adapter uses its own environment auth (for example a direct Gemini adapter uses `GEMINI_API_KEY`). Never ask the user to paste a key or token into chat, never write a key to any file (including `.env`, manifest, prompt, or log), and never echo or log a key. If a required variable is missing (for example MuAPI calls return `-32001 Missing credentials`), tell the user which environment variable to configure locally and stop. Do not run provider calls without approval **and** a verified adapter.
3. **Nano Banana and ChatGPT Image 2 / gpt-image-2 are optional adapters, not a default assumption.** This workspace does not bundle a provider installation, credentials, or scripts. One optional remote MCP server is configured in `opencode.json`: `muapi` (`https://api.muapi.ai/mcp`, `oauth: false`, header Bearer `{env:MUAPI_API_KEY}`), which needs `MUAPI_API_KEY` set locally and exposes `muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`, and `search_models` for both `nano-banana-image-ad` and `chatgpt-image-ad`. Use a provider only if it is actually exposed and callable in the current session or is a local adapter the user explicitly names and approves: a configured MCP server whose model tool is exposed, another image-generation tool in the live tool list, or a verified local script path. Verify an adapter path exists before proposing to use it; do not install packages, clone repos, run installer scripts, rely on `~/.claude` paths, or switch providers silently. Another already-approved adapter is acceptable under the same approval and verification rules. For Nano Banana work follow `nano-banana-image-ad`; for typography/UI work follow `chatgpt-image-ad`; both skills' adapter, cost, QA, and secret rules apply.
4. **Planning-only mode is a valid outcome.** If there is no approved adapter, no credentials, or no approval, do not generate. Produce prompts and a draft manifest (`status: "planned"`, `exists: false`, `approval_status: "draft"`) and tell the user what is needed to run generation.
5. **No false claim of generation.** Never report an image as generated, saved, or present until you have verified the actual file on disk: it exists, is non-empty, and is a real image (check file header/signature and readable dimensions where the environment supports it). If a provider call returns success but the file is missing or unreadable, record `status: "failed"`, `exists: false`, and report the failure. Do not fabricate dimensions, files, or provider output.
6. **Approval status starts `draft` and only a human changes it.** Every asset entry is `approval_status: "draft"` when created or generated. Only after the user explicitly reviews an asset may you set `approval_status: "approved"` with `approved_by` and `approved_at`. Never self-approve. `rejected` assets stay in the manifest with a reason.
7. **Write scope.** Write only under `assets/creatives/<strategy-id>/` (assets and `manifest.json`) plus the non-secret usage/cost log `logs/creative-usage.jsonl` for every provider call (returned cost/billing fields, balance delta, or documented estimate basis with source/date). Do not modify the strategy, context, tracking, `AGENTS.md`, `opencode.json`, or scripts. Do not create or activate campaigns.
8. **No invented copy or claims.** Use headlines, primary text, CTAs, and claims from the strategy/context, or the approved `copy-handoff.md` when present. If a prompt needs a fact not in the strategy/context, ask or omit; never invent proof, numbers, or guarantees. No secrets or customer personal data in prompts or reference images.

## Output location and manifest

All outputs for a strategy live under:

```text
assets/creatives/<strategy-id>/
  manifest.json
  <asset files, named from the strategy creative names>
```

`assets/creatives/<strategy-id>/manifest.json` links every asset to its strategy, concept, format, dimensions, source, file path, and approval status. Use this schema:

```json
{
  "schema_version": 1,
  "strategy_id": "2026-12-24-example",
  "strategy_path": "strategies/2026-12-24-example/strategy.md",
  "updated_at": "2026-12-24T00:00:00Z",
  "provider": {
    "adapter": "nano-banana",
    "model": "gemini-3-pro-image-preview",
    "approved": true,
    "approved_by": "user",
    "approved_at": "2026-12-24T00:00:00Z"
  },
  "assets": [
    {
      "name": "LEADS-EXAMPLE-1224_STAT_PAIN-AGI_V01",
      "strategy_id": "2026-12-24-example",
      "concept": "Pain agitation around [audience pain from context/audience.md]; hook from research/funnels/<slug>/teardown.md",
      "format": "static",
      "dimensions": { "width": 1080, "height": 1080, "aspect_ratio": "1:1" },
      "source": {
        "type": "generated",
        "adapter": "nano-banana",
        "model": "gemini-3-pro-image-preview",
        "prompt": "full prompt used or planned",
        "references": []
      },
      "file_path": "assets/creatives/2026-12-24-example/leads-example-1224_stat_pain-agi_v01.png",
      "exists": true,
      "verified": {
        "file_checked": true,
        "bytes": 123456,
        "image_signature_valid": true,
        "width": 1080,
        "height": 1080
      },
      "status": "generated",
      "approval_status": "draft",
      "approved_by": null,
      "approved_at": null,
      "notes": ""
    }
  ]
}
```

Field rules:
- `strategy_id` must match the strategy and its handoff YAML. `strategy_path` is workspace-relative.
- `name` must match the strategy creative name (and the handoff `creatives[].name`) exactly, so preflight can match assets by name.
- `file_path` is workspace-relative. Use the intended path for planned assets; it must still point under `assets/creatives/<strategy-id>/`.
- `source.type`: `planned`, `generated`, or `provided`. For `planned`, `provider` approval may be false/null and `status` is `planned`, `exists` is `false`, verification fields are `false`/`null`.
- `status`: `planned` (no generation attempted), `generated` (file verified), `provided` (human-supplied file verified), or `failed` (attempt failed or file missing/unverified). Never set `generated`/`provided` without `exists: true` and `verified.file_checked: true`.
- Only user-reviewed assets become `approval_status: "approved"` (with `approved_by` and `approved_at`); campaign preflight rejects draft, rejected, planned, or missing assets.
- `approval_status`: `draft` | `approved` | `rejected`. Default `draft`.
- `dimensions` record the actual verified pixel dimensions after generation, or the planned target dimensions when `status` is `planned` with `verified.width/height` null.
- Do not include secrets; `provider` records only adapter/model and approval metadata.

## Dimensions and aspect ratios

Common static Meta placements (verify final sizes against current Meta specs before launch if placements are unusual):

| Placement | Aspect | Target pixels |
|---|---|---|
| Feed square | `1:1` | 1080x1080 |
| Feed portrait | `4:5` | 1080x1350 |
| Stories / Reels | `9:16` | 1080x1920 |
| Link / landscape | ~`1.91:1` | 1200x628 (generate `16:9` or `21:9` then crop) |

Supported ratios depend on the live adapter and model. Both image skills use the configured MuAPI hosted MCP server (`muapi`). For Nano Banana 2 (`muapi_image_generate` / `muapi_image_edit`, used by `nano-banana-image-ad`), current MuAPI model docs list native `1:1`, `4:5`, `9:16`, `16:9`, `2:3`, `3:2`, `3:4`, `4:3`, `5:4`, and `21:9` (plus extra extremes and `Auto`); verify the selected model's docs and live schema. For gpt-image-2 (`muapi_image_generate` / `muapi_image_edit`, used by `chatgpt-image-ad`), the GPT Image 2 REST schema supports `auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4` (no `4:5` or `2:3`; crop downstream). The hosted `muapi_image_edit` schema exposes a single `image_url` reference for both models (raw REST model endpoints accept an images list, but the hosted tool does not expose multi-reference as observed 2026-12-26). A direct Gemini adapter may expose `1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `4:5`, `5:4`, `9:16`, `16:9`, `21:9`. Read the live tool schema; for non-native targets generate the closest supported ratio and center-crop to the exact `WxH`. Record the final verified dimensions and any crop note in the manifest.

## Prompt patterns

Adapt to the brand voice in `context/voice.md`, the offer in `context/offers.md`, and the ICP in `context/audience.md`. Keep text overlays to the strategy's headline/claim; do not invent statistics or guarantees.

### Typography-led static ad
```text
A clean, premium [brand] paid-social static ad in [aspect] aspect ratio.

BACKGROUND: [scene or environmental texture matching brand], [color tone], depth and subtle gradient. No glow effects, no clutter.

HEADLINE: "[headline from strategy]" in bold, heavy, modern sans-serif, [color], large enough to dominate the composition.

SUBHEAD: "[supporting line from strategy/primary_text]".

ACCENT: A single [accent color] element — [underline / CTA pill / vertical line] with "[CTA from strategy]".

NO PEOPLE unless the concept requires one. No emoji. No stock-photo feel. [brand tone keywords from context/voice.md].
```

### Person + headline (only with an approved reference photo)
```text
A [aspect] ratio ad image. Reference image 1 is [person/brand-approved asset]. Use it faithfully.

PERSON: Place them on the [left|right] side, [waist-up], [emotion] expression, natural lighting.

BACKGROUND: [scene matching brand], cinematic texture, [color tone].

HEADLINE: "[headline from strategy]" placed [position], bold heavy sans-serif, high contrast.

STYLE: polished, modern, high contrast, no glow effects.
```

### Abstract / product visual
```text
A [aspect] ratio image. [Subject described visually]. [Color palette from brand]. [Composition]. [Mood]. [Specific details].

[NO TEXT in the image | exact text: "[text]"].
```

Quality check before marking generated: aspect ratio/dimensions match the manifest; text is readable at feed size; no clipped/corner-buried elements; contrast is high; no unexpected AI artifacts; brand/claim accuracy against context.

## Workflow

### Step 1 — Load the strategy and build the asset list

- Resolve `<strategy-id>` from the path or argument. Read the strategy; run `node scripts/validate-strategy.mjs <strategy.md>` and require zero errors.
- Extract every creative from the Creative Production Plan and handoff YAML: `name`, format, target dimensions, headline/primary text/description/CTA, optional `copy_pool`, angle/hook, and source citation.
- Read the relevant `context/` files, the playbook §3 if present, and `strategies/<strategy-id>/copy-handoff.md` when present. For each creative, write a brief: concept/angle, copy, aspect ratio, target pixels, prompt, references (if any), and intended `file_path` (`assets/creatives/<strategy-id>/<kebab-or-creative-name>.png`).
- If the strategy lists creatives without grounded copy or dimensions, ask or route to `/meta-copy`; do not invent. When a copy handoff is approved, keep image text overlays aligned with the approved headline/claim and do not introduce unapproved copy.
- For Nano Banana concepts, rewrite each prompt with the `nano-banana-image-ad` skill: check `references/prompt-library.md` for a matching template and its Model notes, compose from `references/prompting-guide.md`, and append the three always-on safety suffixes. Show the rewritten prompts to the user and loop until approved before moving to Step 2.
- For typography-heavy or UI-mimicry concepts, rewrite each prompt with the `chatgpt-image-ad` skill: check the shared `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` template's Model notes (proceed when gpt-image-2 is marked clean, strong, preferred, or acceptable — keep any qualified caveat in the prompt/QA; if nano-banana is marked strong/preferred, route to `nano-banana-image-ad`), compose from `.opencode/skills/chatgpt-image-ad/references/prompting-guide.md`, state BOTH columns' values explicitly for comparison tables, and append the three always-on safety suffixes. Show the rewritten prompts and loop until approved before moving to Step 2.

### Step 2 — Check adapter, credentials, and approval

- Determine whether an approved adapter is available: the configured MuAPI MCP server exposing `muapi_image_generate` / `muapi_image_edit` / `muapi_upload_image` / `muapi_predict_result` in this session (for either image skill), another image-generation tool exposed in this session, or a local script the user names. Read-only check that a named script exists; do not run installers or edit `opencode.json`.
- Check whether the required credential env var is present without printing its value (`MUAPI_API_KEY` for the MuAPI MCP header; `GEMINI_API_KEY` for a direct Gemini adapter). Never write it to disk or request it in chat. If a MuAPI tool returns `-32001 Missing credentials`, stop and tell the user to set `MUAPI_API_KEY` in the OpenCode environment.
- For either image skill, obtain the mandatory cost/billing estimate first (user's stated plan price, matching `logs/creative-usage.jsonl` actual cost/balance delta, documented model-page estimate with source/date, or explicit unknown-cost calibration of 1 with a user-stated USD exposure cap) and name any retry allowance.
- Present the approval request: list every asset name, concept, format/dimensions, output path, exact prompt, provider/model (or "planning only — no adapter"), reference count, number of provider calls, cost estimate with basis, and manifest path.
- If no adapter, no credentials, or no approval: write/update the draft manifest with `status: "planned"`, `exists: false`, `approval_status: "draft"`, and report the blocker. Stop.

### Step 3 — Produce (only after explicit approval)

- Run only the approved provider calls for the approved list. Capture the adapter's actual result.
- For Nano Banana, follow `nano-banana-image-ad`: use `muapi_image_generate` for text-only (`nano-banana-2`) or upload one workspace reference via `muapi_upload_image` (raw base64) and pass the single hosted `image_url` to `muapi_image_edit` (`nano-banana-2-edit`); poll each `request_id` with `muapi_predict_result`; log each call to `logs/creative-usage.jsonl` with any returned billing fields and any observed read-only `muapi_account_balance` delta or documented estimate basis, never a provider URL or base64 payload; view every image for anatomy, small text, wordmark drift, identity drift, warped objects, and chrome/clipping.
- For ChatGPT Image 2 / gpt-image-2, follow `chatgpt-image-ad` through MuAPI hosted MCP: upload a local reference via `muapi_upload_image` (base64 without `data:` prefix) and pass it as the single `image_url` to `muapi_image_edit`, or call `muapi_image_generate` for text-only; poll each `request_id` with `muapi_predict_result`; log each call to `logs/creative-usage.jsonl` with any returned billing/cost/usage fields and any observed balance delta or documented estimate basis, and never a key, base64 payload, or provider URL; view every image for garbled small text, wordmark drift, wrong element count, UI proportion drift, duplicated comparison columns, and chrome/clipping.
- After each call, verify the file: exists at the intended path, non-zero size, valid image signature, and readable dimensions. Record the actual verified dimensions and byte size in the manifest.
- If a call fails or the file is missing/unreadable, record `status: "failed"`, `exists: false`, keep `approval_status: "draft"`, and report exactly which asset failed. Do not retry silently beyond the approved list; ask for approval to retry or change the prompt. Retry cap is 2 regenerations per variant (3 total) and never resend the identical prompt.
- Never report an asset as generated until the verification above passes.

### Step 4 — Write and verify the manifest

- Write `assets/creatives/<strategy-id>/manifest.json` with all entries, preserving any pre-existing approved entries.
- Confirm every entry has `strategy_id`, `concept`, `format`, `dimensions`, `source`, `file_path`, `exists`, `status`, and `approval_status`.
- Set `approval_status: "draft"` for all newly created/generated assets. Only update to `approved`/`rejected` when the user explicitly reviews and directs it, recording `approved_by`, `approved_at`, and notes.
- Re-read the manifest to confirm it is valid JSON and matches the files on disk.
- Dispatch the read-only `meta-creative-reviewer` subagent with the manifest path, strategy path, context paths, approval record, and verification/QA evidence. Fix any BLOCK finding before presenting the result for human approval.

### Step 5 — Report

Summarize concisely:

- Strategy id and manifest path
- Counts: planned, generated + verified, failed
- For each asset: name, status, dimensions (if verified), file path, approval status (`draft`)
- For either image skill, report any returned billing/cost/usage fields or observed balance delta per operation (or the documented estimate basis with source/date), QA findings/retries, and the reviewer verdict
- Which assets need human visual review and which need credentials/adapter set up
- Next steps: human review to approve assets, then `/meta-tracking` and `/meta-preflight`
- Reminder: nothing was published, and no asset is `approved` until the human says so.

## Common gotchas

- **Claiming generation from an API response.** The provider returning success is not proof; check the file on disk and dimensions.
- **Skipping visual QA on generated images.** View every generated image; Nano Banana shows anatomy errors, garbled text, wordmark drift, and warped products; gpt-image-2 shows garbled small text, wrong element counts, UI proportion drift, and duplicated comparison columns.
- **Resending a failed prompt or logging hidden URLs/credentials.** Both are blocked by `nano-banana-image-ad` and `chatgpt-image-ad`; fix the prompt and re-approve, keep keys, base64 payloads, and provider/upload URLs out of every durable file.
- **Self-approving assets.** New assets are always `draft`. Only explicit human review can mark `approved`.
- **Skipping the strategy validator.** An invalid strategy or missing thresholds means the creative plan is not ready; stop.
- **Assuming `~/.claude` or upstream paths.** Use workspace-relative paths only; ask the user for any local adapter path.
- **Putting credentials in files or prompts.** Use env vars/secret storage only; never echo or store keys.
- **Overwriting approved assets silently.** Read an existing manifest first and preserve approved entries.
