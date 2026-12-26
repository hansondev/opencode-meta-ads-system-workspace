---
name: nano-banana-image-ad
description: Generate standalone Meta image-ad creatives with Nano Banana (default nano-banana-2 for text-to-image and nano-banana-2-edit for single-reference edits) through the MuAPI hosted MCP server or an approved image-generation adapter available in the live OpenCode session. Best for photoreal, lifestyle, material-rich, and product-in-scene ads such as handheld signs, sticky-note flatlays, and lifestyle photography. Use when the user says "nano banana ad", "photoreal image ad", "lifestyle ad creative", "product ad", "make an image ad" with a photographic concept, or wants Nano Banana assets produced under /meta-creative. This skill produces image files and manifest entries only; ad copy stays with /meta-copy and Meta upload or campaign creation stays with meta-campaigns (paused only).
---

# Nano Banana Image Ad

Generate standalone Meta image-ad creatives with the Nano Banana family
(default `nano-banana-2` for text-to-image and `nano-banana-2-edit` for a
single-reference edit). Read `AGENTS.md` first.

In this workspace this skill is the Nano Banana execution sub-skill of
`meta-ad-creative` (and therefore of `/meta-creative`):

- `meta-ad-creative` owns strategy validation, the asset list, the manifest
  contract, write scope, and `approval_status`.
- `nano-banana-image-ad` owns Nano Banana prompt craft, the three always-on
  safety suffixes, reference-image handling, cost/billing gating, generation
  polling, file verification, visual QA, and retry discipline.

Do not relax any `meta-ad-creative` gate. If a rule here and a rule there
disagree, the stricter rule wins.

This skill is adapted from `nano-banana-image-ad` in
`mrpaidsocial/hermes-ad-agent` (MIT, see `LICENSE.md`) for this OpenCode
Meta Ads workspace. It uses `context/` files and `assets/creatives/` paths
instead of Hermes `BRAND.md`, setup-state files, and `outputs/`. Provider and
tooling are migrated to the MuAPI hosted MCP server (`muapi_image_generate`,
`muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`,
`muapi_account_balance`, `search_models`).

## Before you start

1. **Check your live tool list.** The `muapi_*` names below are the
   server-native tool IDs advertised by the MuAPI hosted MCP server. OpenCode
   exposes them under the `muapi` server namespace (or a registered prefix);
   discover the exact callable name for each tool you need from the live tool
   list. Readiness means "the tools this skill needs are registered and
   callable", never a fixed count. If a tool is missing or a call returns
   `-32602 (tool not found)`, refresh the MCP connection, re-discover the
   registered name, and check again before treating the adapter as unavailable.
2. **Check for an approved adapter and credentials.** Use the configured
   MuAPI hosted MCP server (`muapi`) when its image tools are exposed and
   authenticated in this session. Otherwise use another image-generation tool
   exposed in the live session or a local adapter the user explicitly names and
   approves. Verify a local adapter path exists before proposing it. Do not
   install packages, clone repos, run installer scripts, edit `opencode.json`,
   or switch providers silently. The `muapi` server is configured in
   `opencode.json` as a remote server at `https://api.muapi.ai/mcp` with
   `"oauth": false` and header `Authorization: Bearer {env:MUAPI_API_KEY}`; it
   needs no OAuth sign-in. The user must set `MUAPI_API_KEY` in the environment
   where OpenCode runs (create the key at muapi.ai/dashboard or
   muapi.ai/access-keys). If a MuAPI tool call returns `-32001 Missing
   credentials`, tell the user to set `MUAPI_API_KEY` locally and reload; never
   ask for the key in chat or print it.
3. **Read the workspace brand context.** Read `context/identity.md`,
   `context/voice.md`, `context/positioning.md`, `context/offers.md`, and
   `context/audience.md`. Fill prompt placeholders from these files and the
   user's brief. `UNKNOWN` values are gaps: ask or omit, never invent. Also
   check `context/media-buying-playbook.md` section 3 when present.
4. **Work from a validated strategy.** Read
   `strategies/<strategy-id>/strategy.md` and run
   `node scripts/validate-strategy.mjs <strategy.md>`; stop on errors. Read
   `strategies/<strategy-id>/copy-handoff.md` when present: approved copy is
   the source of truth for any in-image text and no new claims may be
   invented. Read `assets/creatives/<strategy-id>/manifest.json` when present
   and preserve approved entries; ask before overwriting or regenerating them.
   If no strategy exists, stay in planning-only mode and point the user to
   `/meta-strategy` then `/meta-creative`; never invent a `strategy_id`.
5. **No provider call without explicit approval and configured credentials.**
   See the cost/billing contract and approval gate below.

## Model choice: is this the right skill?

| The user wants... | Where |
|---|---|
| Handheld whiteboard or posterboard signs, handwritten napkin testimonials, sticky-note + product flatlays, letter-board signs, lifestyle scenes, OOH/transit photography, scratch-off tickets, anything photoreal / material-rich / product-in-scene | **this skill** (`nano-banana-2` / `nano-banana-2-edit`) |
| Dense small text, UI mimicry, comparison tables, chat screenshots, Apple Notes lists, magazine covers, anything typography-heavy | **`chatgpt-image-ad`** (`gpt-image-2`) through `meta-ad-creative`; not this skill |
| Reverse-engineer an existing ad into a reusable template | not adapted in this workspace; the prompt library is read-only reference |

If the brief is ambiguous, check the matching template's Model notes in
`references/prompt-library.md` (see Phase 2). Every entry recommends a backend.

**Reference limit:** the hosted MuAPI `muapi_image_edit` schema currently
exposes one `image_url` string, not an image array. This skill can pass at most
one reference image through the hosted MCP server. For a brief requiring
several reference images, either ask the user to choose one or stay
planning-only; never claim multiple references were used.

## Cost and billing contract (read before the approval gate)

- **Report only what MuAPI returns or documents; never invent a cost figure.**
  The current hosted MCP image-tool results return `request_id`, `status`,
  `outputs`, and `error`; they expose no per-call `cost` or credit field.
  `muapi_account_balance` is read-only and returns the account balance in USD
  and its `currency`. MuAPI model pages publish a dated cost estimate (for
  example the Nano Banana 2 model page lists a cost in credits per call);
  treat that as an **estimate with its source URL and date**, recorded with the
  unit as published. Do not assume credits and USD convert 1:1 unless documented.
- **No fixed rates are baked into this skill.** Estimate sources in order:
  (1) the user's stated plan/price for the chosen Nano Banana model, (2) an
  actual cost or observed `muapi_account_balance` delta recorded in the
  non-secret usage log `logs/creative-usage.jsonl` for a matching MuAPI
  model/config, (3) the current MuAPI model-page price with its source URL and
  date, clearly labeled as an estimate, or (4) explicit unknown-cost
  calibration of 1 with a user-stated maximum USD exposure, checking
  `muapi_account_balance` before and after and logging the observed delta.
- **Balance deltas can include concurrent activity.** Label a delta as an
  observed account-balance change, not proof of the exact charge for one call.
  Do not reuse an old rate as current without its source and date.
- **Check balance read-only only when useful.** `muapi_account_balance` and
  `search_models` are read-only. Never call `muapi_account_topup`,
  `muapi_keys_create`, `muapi_keys_delete`, or any account/key management tool
  from this skill; the user manages billing and keys in the MuAPI dashboard.
- **Every billable MuAPI operation is gated**, including generations, edits,
  retries, QA-fix regenerations, and any other image operation. None run
  automatically; each runs only inside the approval's named count-and-cost
  allowance, otherwise ask again before each one.
- **Batch count multiplies cost.** `muapi_image_generate` and
  `muapi_image_edit` expose `num_images` (1-4 on the hosted schema). Estimate
  `~cost x N`, cap at 4 for ad batches, and confirm the returned `outputs`
  count.
- **Provider URLs and uploads are transient.** Keep API keys, base64 payloads,
  upload URLs, hosted `image_url` values, and output URLs only in memory or in
  a variable. Never paste them into a command argument, log, manifest, or
  durable file. Fetch outputs in code from the variable and save the image
  bytes under `assets/creatives/<strategy-id>/`.

## Tools used (when the MuAPI MCP is connected)

| Tool | Role |
|---|---|
| `muapi_image_generate` | Text-to-image. Params: `prompt`, `model`, `aspect_ratio`, `num_images` (1-4), optional `width`/`height`. Returns `request_id`; poll with `muapi_predict_result`. |
| `muapi_image_edit` | Image-to-image with one source `image_url`. Params: `prompt`, `image_url` (single string on the hosted schema), `model`, `aspect_ratio`, `num_images` (1-4). Returns `request_id`; poll with `muapi_predict_result`. |
| `muapi_upload_image` | Upload raw image bytes as base64 (no `data:` prefix; pass `filename` for type inference) and get a hosted HTTPS `image_url` for `muapi_image_edit`. |
| `muapi_predict_result` | Poll a job by `request_id`. Returns `status` (`pending`/`processing`/`completed`/`failed`, plus `queued`/`cancelled` in the model docs) and, on completion, `outputs` (array of URLs) or `error`. |
| `muapi_account_balance` | Read-only account balance check before/after a batch. Returns USD balance/currency; nothing is charged for reading it. |
| `search_models` | Hosted-only read-only model catalog search (`query`, optional `category`) to verify model names. |

### Tool parameters (hosted MCP schema observed 2026-12-26)

| Tool / param | Value | Notes |
|---|---|---|
| `muapi_image_generate.model` | `"nano-banana-2"` (default) | Live schema also lists other Nano Banana entries such as `"nano-banana"`, `"nano-banana-pro"`, `"nano-banana-2-lite"`, `"nano-banana-2-1"`, and `"nano-banana-3"`. Use only an exact slug from the live enum, record it, and do not switch model families silently. |
| `muapi_image_generate.aspect_ratio` | string, e.g. `1:1`, `4:5`, `9:16`, `16:9`, `2:3`, `3:2`, `4:3`, `3:4`, `5:4`, `21:9` | Current MuAPI Nano Banana 2 model docs list these as native options (plus `1:4`, `1:8`, `4:1`, `8:1`, `Auto`). The hosted tool takes a string; read the live schema and verify each chosen ratio against the selected model's current docs. |
| `muapi_image_generate.num_images` | 1-4 (default 1) | Cap 4 for ad batches; estimate cost per image and confirm returned outputs. |
| `muapi_image_generate.width` / `height` | optional integers | Leave unset unless live behavior is verified; model docs manage output size through the model's own parameters, which the hosted MCP tool does not expose as `resolution`. |
| `muapi_image_edit.model` | `"nano-banana-2-edit"` (default for a reference edit) | Live enum also lists `"nano-banana-edit"`, `"nano-banana-pro-edit"`, `"nano-banana-2-lite-edit"`, `"nano-banana-2-1-edit"`, and others. Verify the exact slug and record it. |
| `muapi_image_edit.image_url` | single hosted image URL | The hosted schema exposes a single `image_url` string; it has no `images_list` or array field. Do not assume multi-reference support on hosted MCP. |
| `muapi_upload_image.image_base64` | raw base64 string, no `data:` URI prefix | Use the real workspace filename for `filename` so content type is inferred; defaults to `image.jpg`. |

If a different approved adapter is used, read its live schema and follow its
parameter names and limits; do not reuse MuAPI-only params blindly.

## Reference images (one source image on hosted MuAPI MCP)

Reference images are how brand identity stays faithful: pass the product
hero, brand wordmark, character portrait, or style board, and name its role in
the prompt ("the product in image 1", "the lighting mood from image 1").
Strongly recommended whenever the ad features a specific product. Use only
workspace-contained files the user supplied or that already exist in the
workspace; never read `.env` or credential files as references. The hosted
`muapi_image_edit` tool accepts at most one reference per call as exposed.

**Upload flow (MuAPI hosted MCP).** The tool takes base64 bytes, not a path:

1. Read the workspace-contained reference image bytes and base64-encode them
   without a `data:` URI prefix.
2. Call `muapi_upload_image(image_base64, filename)`. It returns a hosted
   `{ image_url }`.
3. Pass that `image_url` in `muapi_image_edit` along with `prompt`, the
   chosen Nano Banana edit model slug, `aspect_ratio`, and `num_images`.

**Gotchas:**
- Upload fresh immediately before each approved edit call. Keep the hosted
  `image_url` only in memory; never log or store base64 payloads, upload URLs,
  hosted URLs, or provider request payloads in durable files.
- Only upload files the user supplied or that already exist in the workspace.
  A reference image is content sent to MuAPI's CDN, so do not upload secrets,
  credentials, `.env` files, or unrelated personal data.
- If a second reference is required, the hosted `muapi_image_edit` schema
  exposes no multi-image field. Ask the user to choose one reference or stop
  in planning-only mode; never silently drop a reference or claim multiple
  were supplied.

## Polling and fetching results

Generation is asynchronous. `muapi_image_generate` and `muapi_image_edit`
return a `request_id` (and may already report `completed` with `outputs`).
Poll each non-terminal `request_id` with `muapi_predict_result(request_id)`.
While `status` is `pending` or `processing` (or `queued` where the backend
uses it), wait 5-10 seconds and poll again; allow several minutes for Nano
Banana. When `status` is `completed`, fetch each URL in `outputs` and save the
image under `assets/creatives/<strategy-id>/`. If `status` is `failed` or
`cancelled`, or `outputs` is empty/missing on completion, treat the job as
failed and report the provider `error`.

Never re-issue a generation call on a polling or transport error before
reading back the existing `request_id`; never blind-retry a billed operation.

## Workflow

### Phase 1: Gather inputs

Collect from the strategy and the user: the creative name(s) and target
`file_path`(s), the seed prompt or brief, aspect ratio, reference image (at
most one on hosted MuAPI `muapi_image_edit` as exposed; optional), variant
count N (default 1, cap 4), and model (`nano-banana-2` for text-only or
`nano-banana-2-edit` for a reference edit, unless the user asks for another
live-schema Nano Banana model). Read the workspace `context/` files for brand
details.

Map placement targets to the model's documented ratios (verify the selected
model's live docs before generation):

| Placement | Aspect | Target pixels | MuAPI Nano Banana 2 generation |
|---|---|---|---|
| Feed square | `1:1` | 1080x1080 | `1:1` |
| Feed portrait | `4:5` | 1080x1350 | native `4:5` |
| Stories / Reels | `9:16` | 1080x1920 | `9:16` |
| Link / landscape | ~`1.91:1` | 1200x628 | generate `16:9` (or `21:9`) and center-crop downstream |

Record the final verified dimensions and any crop note in the manifest. If a
different model or approved adapter exposes different native ratios, verify
its live schema and docs first, generate the closest supported ratio, and crop
downstream to the exact target.

### Phase 2: Prompt rewrite

Read `references/prompt-library.md` and check whether the brief matches one
of the validated templates. If a template matches, read its Model notes and
proceed when nano-banana is marked clean, strong, preferred, or acceptable
(keep any qualified caveat in the prompt/QA); if gpt-image-2 is marked strong
or preferred (dense typography, UI mimicry), say so and route to the
`chatgpt-image-ad` skill through `meta-ad-creative` instead of forcing this
skill. Fill the `{placeholders}` from `context/` and the brief; never invent
claims, numbers, or guarantees.

If nothing matches, compose a fresh prompt using
`references/prompting-guide.md` (strengths to lean on, prompt anchors, named
reference roles, lighting and material language).

Always append the three safety suffixes (no-chrome, edge-safe, glyph-safety;
full text in `references/prompting-guide.md`) to the final prompt. Show the
rewritten prompt to the user as one block, say which template (if any) it is
based on, and ask: use it, edit it, or start over. Loop until approved.

### Phase 3: Adapter, approval, and cost estimate (MANDATORY, never skip)

1. Confirm an approved adapter is actually available in this session and
   that `MUAPI_API_KEY` is present in the OpenCode environment without
   printing its value (the `muapi` MCP header substitutes
   `{env:MUAPI_API_KEY}`; never read `.env` or request the key in chat). If a
   MuAPI tool call returns `-32001 Missing credentials`, stop and tell the
   user to set `MUAPI_API_KEY` locally and reload. A different approved local
   adapter must be verified to exist and uses its own env auth. Never ask for
   a key in chat, never write a key to a file, prompt, manifest, or log.
2. Estimate the cost before generating:
   - Ask the user what their plan charges per Nano Banana image; if they
     know, use that number and save its source to the usage log.
   - Otherwise, if the non-secret usage log `logs/creative-usage.jsonl`
     (workspace-relative) has a recorded actual cost or balance delta for a
     matching MuAPI model/config, use the most recent one.
   - Otherwise, use the current MuAPI model-page price with its source URL
     and date, clearly labeled as an estimate; optionally check
     `muapi_account_balance` (read-only) before and after.
   - If none exists: the first generation is an **unknown-cost calibration
     of 1**. The user states a maximum acceptable USD exposure for that single
     image in the approval; generate one image, read back any billing fields
     and the optional balance delta, append them to the usage log, then
     estimate the full batch from the observed result and confirm again before
     generating the rest.
3. Present the approval request: asset names, strategy id, adapter/model
   slug, every exact prompt (with suffixes), aspect ratio, variant count N,
   reference count, output paths, manifest path, number of provider calls,
   `~cost x N variants` clearly labeled as an **estimate** with its basis
   (model page/date, usage log, or balance), any retry allowance (count and
   cost) or that there is none, and the reminder to confirm the exact cost in
   the MuAPI platform. Wait for explicit confirmation before generating.
   Approval of the strategy, `/meta-creative`, or a previous batch is not
   approval for a new batch. If prompts, count, provider, or destinations
   change, ask again.
4. Report any billing/cost/usage field or balance change actually observed;
   never invent field names or quota semantics. If MuAPI returns an error or
   quota field, report it exactly as returned. Do not assume failed requests
   are free; check the provider platform and report evidence.
5. If there is no adapter, no credential, or no approval: stay in
   planning-only mode and write/update a draft manifest (`status: "planned"`,
   `exists: false`, `approval_status: "draft"`) with the planned prompts,
   `source.adapter: "muapi-mcp"`, and the planned model slug, then report
   exactly what is needed to run generation. Stop.

### Phase 4: Upload references (if any)

Per Reference images above. Upload only the workspace-contained reference
approved in the call list, immediately before the edit call; keep the hosted
`image_url` only as an in-memory variable and pass it to `muapi_image_edit`.
Never log the base64 payload, hosted URL, or upload path in durable files.

### Phase 5: Generate

Text-to-image:

```text
muapi_image_generate(
  prompt = "<rewritten prompt + safety suffixes>",
  model = "nano-banana-2",
  aspect_ratio = "<1:1|4:5|9:16|16:9|2:3|... from live docs>",
  num_images = <N>,   # 1-4; omit for 1
)
```

Reference-based generation or edit (single source image on hosted MCP):

```text
muapi_upload_image(
  image_base64 = "<raw base64 with no data: prefix>",
  filename = "<workspace reference filename>",
)

muapi_image_edit(
  prompt = "<rewritten prompt + safety suffixes>",
  image_url = "<hosted image_url returned by muapi_upload_image>",
  model = "nano-banana-2-edit",
  aspect_ratio = "<1:1|4:5|9:16|16:9|2:3|... from live docs>",
  num_images = <N>,   # 1-4; omit for 1
)
```

Run only the calls in the approved list. Record each call in the non-secret
usage log `logs/creative-usage.jsonl` (tool, adapter `muapi-mcp`, model slug,
aspect_ratio, num_images, ref count, date, each `request_id`; later the final
status, outputs count, any returned billing/cost/usage fields exactly as
returned, and any optional balance before/after/delta). Never log API keys,
base64 payloads, provider/hosted URLs, or output URLs.

### Phase 6: Poll, verify files, and visual QA (MANDATORY)

Poll every `request_id` with `muapi_predict_result(request_id)` until
`completed`, `failed`, or `cancelled`; download each URL in `outputs` and save
the files under `assets/creatives/<strategy-id>/`. After each file is saved,
verify it on disk before claiming success: exists at the intended path,
non-zero size, valid image signature, and readable dimensions. Then **view
each image** and inspect for: extra fingers or wrong limb count (the classic
Gemini-family failure), garbled small text, wordmark drift, character identity
drift across variants, melted or warped objects, platform chrome, clipped
text, and unsupported/extra text elements. Also check that the image matches
the approved prompt and claims.

If a variant is defective, a regeneration with a corrected prompt that names
the fix explicitly (see Retry mode in `references/prompting-guide.md`) is a
new billable operation: run it only inside the retry allowance the Phase 3
approval named (never more than 2 per variant), otherwise report the defect
and ask first. Never resend the identical prompt. Report each regeneration's
observed balance/cost evidence or documented estimate basis. If defects remain
after the cap, stop, show the best attempt, and ask the user how to proceed.

If a call fails, `status` is `failed`/`cancelled`, `outputs` is empty, or the
file is missing/unreadable, record `status: "failed"`, `exists: false`, keep
`approval_status: "draft"`, and report exactly which asset failed and the
provider `error`. Do not retry silently beyond the approved list; ask for
approval to retry or change the prompt.

### Phase 7: Write or update the manifest

Write only under `assets/creatives/<strategy-id>/` (assets and `manifest.json`)
plus the non-secret usage log `logs/creative-usage.jsonl`. Use the exact
manifest schema in `meta-ad-creative/SKILL.md`; do not add keys the preflight
validator rejects. Key rules:

- `name` must match the strategy creative name exactly; `file_path` is
  workspace-relative under `assets/creatives/<strategy-id>/`.
- `source.type` is `generated` (file verified), `planned`, or `provided`;
  `source.adapter` and `source.model` name the real adapter and model used
  (for example `muapi-mcp` / `nano-banana-2` or `nano-banana-2-edit`);
  `source.prompt` is the final prompt including safety suffixes;
  `source.references` lists workspace-relative reference paths (or role
  labels), never hosted URLs, base64 payloads, temp upload paths, request IDs,
  or signed URLs.
- `dimensions` records actual verified pixel dimensions after generation, or
  the planned target when `status: "planned"` with `verified.width/height`
  null.
- `verified` records `{ file_checked, bytes, image_signature_valid, width,
  height }`; never set `status: "generated"` without `exists: true` and
  `verified.file_checked: true`.
- `status`: `planned` (no generation attempted), `generated` (file verified),
  `provided` (human-supplied file verified), or `failed`.
- `approval_status` is always `draft` for new or regenerated assets; only the
  user can mark an asset `approved` with `approved_by` and `approved_at` after
  explicit review. Never self-approve. `rejected` assets stay in the manifest
  with a reason.
- `notes` records crop notes, QA findings, retry history, or the planning
  blocker. Never put secrets, hosted/provider URLs, credentials, or customer
  personal data in the manifest.

Preserve pre-existing approved entries. Overwriting or regenerating a
previously approved asset creates a new draft requiring fresh human approval;
ask before doing it. Re-read the manifest to confirm valid JSON and that it
matches the files on disk.

### Phase 8: Deliver, review, and hand off

Show the user the saved file paths, report any returned billing/cost/usage
fields or observed balance delta per operation (or the documented estimate
basis with source/date when none was returned), and ask: use all, use these,
regenerate (a new gated batch), or cancel. For the selected files, offer the
next steps:

- Dispatch the read-only `meta-creative-reviewer` subagent when present with
  the manifest path, strategy path, context paths, approval record, and QA
  notes. Fix any BLOCK finding before asking for human approval.
- Human review to set `approval_status: "approved"` (only the user approves).
- If copy is missing or unapproved, `/meta-copy` (`human-ad-copy`) to write
  primary text, headlines, and descriptions that pair with the creative.
- `/meta-tracking` then `/meta-preflight`; then `/meta-create-paused` for
  Meta upload/campaign creation. Everything on Meta is created **PAUSED**;
  nothing gets activated and no budget gets changed without separate explicit
  approval in that conversation.

This skill never creates or activates campaigns, uploads to Meta, or changes
budgets.

## Error recovery

| Symptom | Fix |
|---|---|
| `-32001 Missing credentials` | The `MUAPI_API_KEY` env var is absent in the OpenCode process. Tell the user to set it locally (dashboard/access-keys) and reload; never ask for the key in chat. Stay planning-only. |
| Tool not found / schema mismatch | Refresh the MCP tool list, re-discover the registered `muapi_*` name and live schema, and re-issue the read/poll call. A generate/edit call is never re-issued without its allowance. |
| Invalid aspect ratio / validation `400` or `422` | Check the selected model's current MuAPI docs and the live hosted schema; use a supported ratio. Tighten or soften flagged prompt wording; the re-issue still needs its allowance. |
| `muapi_upload_image` rejects base64 | Strip any `data:...;base64,` prefix; send raw base64 and set `filename` so content type is inferred. |
| A second reference is required | Hosted `muapi_image_edit` exposes one `image_url` string and no multi-image field. Ask the user to choose one reference or stay planning-only; never claim multiple references were used. |
| `status: pending`/`processing` for minutes | Poll `muapi_predict_result` every 5-10 seconds; do not re-submit. If stuck beyond a reasonable window, report the `request_id` and check the provider platform; never blind-retry a billed call. |
| `status: failed`/`cancelled` or empty `outputs` | Read the `error` field, do not resend the identical prompt, strip or reword flagged content. Check/report any billing or balance evidence; retry is a new gated operation. |
| Extra fingers / melted object | Regenerate with explicit anatomy and material constraints (see prompting guide Retry mode), inside the retry allowance or after a fresh yes. |
| No adapter or no MuAPI tools | Stay in planning-only mode; tell the user which config/credential is missing (`muapi` server in `opencode.json`, `MUAPI_API_KEY` in environment) and stop. |

## Out of scope

- **Typography/UI-mimicry generation (gpt-image-2)**: use the
  `chatgpt-image-ad` skill through `meta-ad-creative`; not this skill.
- **Reverse-engineering an existing ad into a template**: not adapted; the
  prompt library is read-only reference.
- **Ad copy**: use `/meta-copy` (`human-ad-copy`).
- **Meta upload, campaigns, activation**: use `meta-campaigns` (paused-only
  creation; activation requires separate explicit human confirmation).
- **MuAPI account management** (`muapi_account_topup`, key create/delete):
  never called by this skill; the user manages it in the MuAPI dashboard.
- **Video, carousel, DCO**: image only.
