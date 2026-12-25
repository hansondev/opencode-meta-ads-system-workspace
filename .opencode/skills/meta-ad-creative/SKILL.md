---
name: meta-ad-creative
description: Plan and produce static Meta ad creative assets from a validated strategy, using Nano Banana or another approved adapter only when available and approved. Use when the user runs /meta-creative, asks to generate or plan ad images/creatives, or needs assets/creatives/<strategy-id>/manifest.json linking each asset to its strategy, concept, format, dimensions, source, file path, and approval status.
---

# Meta Ad Creative

Turn the creative production plan in a validated strategy into static ad assets (or a planning-only asset manifest when no approved provider is available) under `assets/creatives/<strategy-id>/`.

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md` first.

**This skill does not launch campaigns, call Meta, or approve its own work.** Generated assets stay `approval_status: "draft"` until a human reviews them. Nothing is claimed as generated unless a real file is verified on disk.

## Required inputs

Read before doing anything:

1. **Strategy document:** `marketing/strategies/<strategy-id>/strategy.md` with the `# READY FOR /meta-ads HANDOFF` YAML block and its Creative Production Plan. Require the strategy to pass:
   ```bash
   node scripts/validate-strategy.mjs marketing/strategies/<strategy-id>/strategy.md
   ```
   If validation fails, stop and report the errors. Do not generate assets against an invalid or draft-untargeted strategy.
2. **Brand/voice context:** `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/audience.md` (skip fields marked `UNKNOWN`; ask rather than invent).
3. **Creative playbook rules:** `context/media-buying-playbook.md` §3 Creative Principles if present (hook formulas, body structure, CTA patterns, refresh rules). Do not invent a rule if missing; tag inferred choices `(low confidence - test small)` in the manifest `concept` or notes.
4. **Existing manifest:** `assets/creatives/<strategy-id>/manifest.json` if it already exists. Preserve existing approved entries; ask before overwriting or regenerating them.

If the strategy is missing, point the user to `/meta-strategy`. If required inputs are missing, ask or stop; never fabricate.

## Hard rules

1. **Explicit approval before any provider call.** Before calling Nano Banana or any image provider, present exactly what will happen: adapter/provider and model, every prompt, number of calls, output paths, and the manifest path. Obtain explicit user approval for that call list. Approval of the strategy, `/meta-strategy`, or a previous batch is not approval for a new batch. If prompts, count, provider, or destinations change, ask again.
2. **Credentials come from the environment only.** For Nano Banana the credential is `GEMINI_API_KEY` from the user's local environment or platform secret storage. Never ask the user to paste a key into chat, never write a key to any file (including `.env`, manifest, prompt, or log), and never echo or log a key. If the variable is missing, tell the user which environment variable to configure locally and stop. Do not run provider calls without approval **and** configured credentials.
3. **Nano Banana is an optional adapter, not a default assumption.** This workspace does not bundle a Nano Banana installation or scripts. Use it only if the user has an approved local adapter (a script/tool path they name, or an image-generation tool actually exposed in the current session). Verify an adapter path exists before proposing to use it; do not install packages, clone repos, run installer scripts, rely on `~/.claude` paths, or switch providers silently. Another already-approved adapter is acceptable under the same approval and verification rules.
4. **Planning-only mode is a valid outcome.** If there is no approved adapter, no credentials, or no approval, do not generate. Produce prompts and a draft manifest (`status: "planned"`, `exists: false`, `approval_status: "draft"`) and tell the user what is needed to run generation.
5. **No false claim of generation.** Never report an image as generated, saved, or present until you have verified the actual file on disk: it exists, is non-empty, and is a real image (check file header/signature and readable dimensions where the environment supports it). If a provider call returns success but the file is missing or unreadable, record `status: "failed"`, `exists: false`, and report the failure. Do not fabricate dimensions, files, or provider output.
6. **Approval status starts `draft` and only a human changes it.** Every asset entry is `approval_status: "draft"` when created or generated. Only after the user explicitly reviews an asset may you set `approval_status: "approved"` with `approved_by` and `approved_at`. Never self-approve. `rejected` assets stay in the manifest with a reason.
7. **Write scope.** Write only under `assets/creatives/<strategy-id>/` (assets and `manifest.json`). Do not modify the strategy, context, tracking, `AGENTS.md`, `opencode.json`, or scripts. Do not create or activate campaigns.
8. **No invented copy or claims.** Use headlines, primary text, CTAs, and claims from the strategy/context. If a prompt needs a fact not in the strategy/context, ask or omit; never invent proof, numbers, or guarantees. No secrets or customer personal data in prompts or reference images.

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
  "strategy_path": "marketing/strategies/2026-12-24-example/strategy.md",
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

If using Nano Banana, native Gemini image ratios are `1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `4:5`, `5:4`, `9:16`, `16:9`, `21:9`; for non-native targets generate the closest native ratio and center-crop to the exact `WxH`. Record the final verified dimensions in the manifest.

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
- Extract every creative from the Creative Production Plan and handoff YAML: `name`, format, target dimensions, headline/primary text/CTA, angle/hook, and source citation.
- Read the relevant `context/` files and the playbook §3 if present. For each creative, write a brief: concept/angle, copy, aspect ratio, target pixels, prompt, references (if any), and intended `file_path` (`assets/creatives/<strategy-id>/<kebab-or-creative-name>.png`).
- If the strategy lists creatives without grounded copy or dimensions, ask; do not invent.

### Step 2 — Check adapter, credentials, and approval

- Determine whether an approved adapter is available: an image-generation tool exposed in this session, or a local script the user names. Read-only check that a named script exists; do not run installers.
- Check whether the required credential env var (e.g. `GEMINI_API_KEY` for Nano Banana) is present without printing its value. Never write it to disk or request it in chat.
- Present the approval request: list every asset name, concept, format/dimensions, output path, exact prompt, provider/model (or "planning only — no adapter"), number of provider calls, and manifest path.
- If no adapter, no credentials, or no approval: write/update the draft manifest with `status: "planned"`, `exists: false`, `approval_status: "draft"`, and report the blocker. Stop.

### Step 3 — Produce (only after explicit approval)

- Run only the approved provider calls for the approved list. Capture the adapter's actual result.
- After each call, verify the file: exists at the intended path, non-zero size, valid image signature, and readable dimensions. Record the actual verified dimensions and byte size in the manifest.
- If a call fails or the file is missing/unreadable, record `status: "failed"`, `exists: false`, keep `approval_status: "draft"`, and report exactly which asset failed. Do not retry silently beyond the approved list; ask for approval to retry or change the prompt.
- Never report an asset as generated until the verification above passes.

### Step 4 — Write and verify the manifest

- Write `assets/creatives/<strategy-id>/manifest.json` with all entries, preserving any pre-existing approved entries.
- Confirm every entry has `strategy_id`, `concept`, `format`, `dimensions`, `source`, `file_path`, `exists`, `status`, and `approval_status`.
- Set `approval_status: "draft"` for all newly created/generated assets. Only update to `approved`/`rejected` when the user explicitly reviews and directs it, recording `approved_by`, `approved_at`, and notes.
- Re-read the manifest to confirm it is valid JSON and matches the files on disk.

### Step 5 — Report

Summarize concisely:

- Strategy id and manifest path
- Counts: planned, generated + verified, failed
- For each asset: name, status, dimensions (if verified), file path, approval status (`draft`)
- Which assets need human visual review and which need credentials/adapter set up
- Next steps: human review to approve assets, then `/meta-tracking` and `/meta-preflight`
- Reminder: nothing was published, and no asset is `approved` until the human says so.

## Common gotchas

- **Claiming generation from an API response.** The provider returning success is not proof; check the file on disk and dimensions.
- **Self-approving assets.** New assets are always `draft`. Only explicit human review can mark `approved`.
- **Skipping the strategy validator.** An invalid strategy or missing thresholds means the creative plan is not ready; stop.
- **Assuming `~/.claude` or upstream paths.** Use workspace-relative paths only; ask the user for any local adapter path.
- **Putting credentials in files or prompts.** Use env vars/secret storage only; never echo or store keys.
- **Overwriting approved assets silently.** Read an existing manifest first and preserve approved entries.
