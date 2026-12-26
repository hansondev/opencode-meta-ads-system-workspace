---
name: chatgpt-image-ad
description: Generate standalone Meta image-ad creatives with ChatGPT Image 2 (gpt-image-2) through the MuAPI hosted MCP server or an approved image-generation adapter available in the live OpenCode session. Best for typography-heavy and UI-mimicry ads such as fake iMessage or Slack threads, ChatGPT-style conversations, iOS dialogs, comparison tables, Apple Notes lists, fake search results, calendar and weather UI, magazine mastheads, and big-type hero statements, with dense text rendered legibly. Use when the user says "gpt image ad", "ChatGPT image ad", "typography ad", "comparison table ad", "fake iMessage ad", "UI-style ad", or wants any fresh Meta image creative whose success depends on readable text or faithful app UI. This skill produces image files and manifest entries only; ad copy stays with /meta-copy and Meta upload or campaign creation stays with meta-campaigns (paused only). For photoreal or lifestyle ads use nano-banana-image-ad instead. Multi-reference briefs require a verified multi-image tool first.
---

# ChatGPT Image Ad (gpt-image-2 via MuAPI)

Generate standalone Meta image-ad creatives with **gpt-image-2** through the
**MuAPI hosted MCP server** (`muapi` in OpenCode, `https://api.muapi.ai/mcp`)
or another approved image-generation adapter exposed in the live OpenCode
session. Read `AGENTS.md` first.

In this workspace this skill is the typography/UI-mimicry execution sub-skill of
`meta-ad-creative` (and therefore of `/meta-creative`):

- `meta-ad-creative` owns strategy validation, the asset list, the manifest
  contract, write scope, and `approval_status`.
- `chatgpt-image-ad` owns gpt-image-2 prompt craft, the three always-on safety
  suffixes, reference-image handling, cost/credit gating, job polling, file
  verification, visual QA, and retry discipline.

Do not relax any `meta-ad-creative` gate. If a rule here and a rule there
disagree, the stricter rule wins.

This skill is adapted from `chatgpt-image-ad` in
`mrpaidsocial/hermes-ad-agent` (MIT, see `LICENSE.md`) for this OpenCode Meta
Ads workspace. Provider and tooling target the **MuAPI hosted MCP** server
(`muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`,
`muapi_predict_result`, `muapi_account_balance`, `search_models`) as of
2026-12-26; it uses `context/` files and
`assets/creatives/` paths instead of Hermes `BRAND.md`, setup-state files, and
`outputs/`.

## Before you start

1. **Check your live tool list.** The `muapi_*` names below are the
   server-native tool IDs the MuAPI hosted MCP advertises (23 tools observed
   2026-12-26). OpenCode exposes them under the `muapi` server namespace (or a
   registered prefix); discover the exact callable name for each tool you need
   from the live tool list. Server versions and tool schemas drift, so
   readiness means "the tools this skill needs are registered and callable",
   never a count. If a tool is missing or a call returns
   `-32602 (tool not found)`, refresh the MCP connection, re-discover the
   name, and check again before treating the adapter as unavailable.
2. **Check for an approved adapter and credentials.** Use the configured MuAPI
   hosted MCP server (`muapi`) when its image tools are exposed in this
   session. Otherwise use another image-generation tool exposed in the live
   session or a local adapter the user explicitly names and approves. Verify a
   local adapter path exists before proposing it. Do not install packages,
   clone repos, run installer scripts, edit `opencode.json`, or switch
   providers silently. The `muapi` server is configured in `opencode.json` as
   a remote server at `https://api.muapi.ai/mcp` with `"oauth": false` and
   header `Authorization: Bearer {env:MUAPI_API_KEY}`; no separate account
   sign-in is required beyond the MuAPI API key. The user must set
   `MUAPI_API_KEY` in the environment where OpenCode runs (the key is created
   at muapi.ai/dashboard or muapi.ai/access-keys). If
   a MuAPI tool call returns `-32001 Missing credentials`, tell the user to set
   `MUAPI_API_KEY` locally and reload; never ask for the key in chat or print
   it.
3. **Read the workspace brand context.** Read `context/identity.md`,
   `context/voice.md`, `context/positioning.md`, `context/offers.md`, and
   `context/audience.md`. Fill prompt placeholders from these files and the
   user's brief. `UNKNOWN` values are gaps: ask or omit, never invent. Also
   check `context/media-buying-playbook.md` section 3 when present.
4. **Work from a validated strategy.** Read
   `strategies/<strategy-id>/strategy.md` and run
   `node scripts/validate-strategy.mjs <strategy.md>`; stop on errors. Read
   `strategies/<strategy-id>/copy-handoff.md` when present: approved
   copy is the source of truth for any in-image text and no new claims may be
   invented. Read `assets/creatives/<strategy-id>/manifest.json` when present
   and preserve approved entries; ask before overwriting or regenerating them.
   If no strategy exists, stay in planning-only mode and point the user to
   `/meta-strategy` then `/meta-creative`; never invent a `strategy_id`.
5. **No provider call without explicit approval and configured credentials.**
   See the cost contract and approval gate below.

## Model choice: is this the right skill?

| The user wants... | Where |
|---|---|
| Fake iMessage or Slack threads, ChatGPT-style conversations, iOS dialogs, Apple Notes lists, fake search results, comparison tables, calendar and weather UI, magazine mastheads, big-type hero statements, anything typography-heavy or UI-mimicry | **this skill** (`gpt-image-2` through MuAPI hosted MCP / approved adapter) |
| Handheld whiteboard or posterboard signs, handwritten napkin testimonials, sticky-note + product flatlays, letter-board signs, lifestyle scenes, OOH/transit photography, scratch-off tickets, anything photoreal / material-rich | **`nano-banana-image-ad`** (Nano Banana via MuAPI hosted MCP or another approved adapter) |
| Reverse-engineer an existing ad into a reusable template | not adapted in this workspace; the prompt library is read-only reference |

If the brief is ambiguous, check the matching template's Model notes in
`.opencode/skills/nano-banana-image-ad/references/prompt-library.md` (see
Phase 2). Every entry recommends a backend.

## Cost and billing contract (read before the approval gate)

- **Report only what MuAPI returns or documents; never invent a cost figure.**
  The MuAPI model pages
  (`https://muapi.ai/playground/gpt-image-2-text-to-image/llms.txt` and
  `https://muapi.ai/playground/gpt-image-2-image-to-image/llms.txt`, read
  2026-12-26) listed `Cost: 0.09 credits per call` (some models compute cost
  dynamically from parameters). Treat that as a dated **estimate with its
  source and the unit as published**, not a universal rate; `muapi_account_balance`
  returns the account balance in USD (per tool schema), so do not assume
  credits and USD convert 1:1. A returned billing/cost/usage field or an
  observed `muapi_account_balance` delta is the source of truth when present.
- **Check balance read-only when useful.** `muapi_account_balance` is a
  read-only call that returns the current balance (and may return email
  metadata). It is not a generation and costs nothing, but do not call
  `muapi_account_topup`, `muapi_keys_create`, `muapi_keys_delete`, or any key
  management tool from this skill.
- **Every generation, retry, QA-fix regeneration, edit, or other billable
  MuAPI operation is gated.** None run automatically; each runs only inside the
  approval's named count-and-cost allowance, otherwise ask again before each
  one. MuAPI documents that failed requests are not charged; still report any
  billing or balance evidence you observe.
- **No fixed credit figures are baked into this skill.** Estimate sources in
  order: (1) the user's stated plan/price for gpt-image-2, (2) a recorded
  actual cost/balance delta in the non-secret usage log
  `logs/creative-usage.jsonl` for a matching MuAPI model/config, (3) the
  current MuAPI model page estimate plus its source/date, or (4) explicit
  unknown-cost calibration of 1 with a user-stated maximum exposure, then
  estimate the batch from the observed result.
- **Batch count may multiply cost.** `muapi_image_generate` and
  `muapi_image_edit` expose `num_images` (1-4 on the hosted schema). Estimate
  `~unit cost x N` and confirm the returned `outputs` count and any billing
  fields.
- **Provider URLs and uploads are transient credentials-adjacent data.** Never
  paste a MuAPI API key, base64 image payload, upload URL, or output URL into a
  log, manifest, or durable file. Download outputs with a fetch step that keeps
  URLs in a variable, and save files under `assets/creatives/<strategy-id>/`.
  If the live adapter returns signed or temporary URLs, treat them as opaque
  temporary credentials and never persist them.

## Tools used (when the MuAPI MCP is connected)

| Tool | Role |
|---|---|
| `muapi_image_generate` | Text-to-image. Returns `request_id` to poll with `muapi_predict_result`. Params: `prompt`, `model` (use a live-schema gpt-image-2 entry), `aspect_ratio`, `num_images` (1-4), optional `width`/`height` (leave unset unless live behavior confirms GPT Image 2 honors them). |
| `muapi_image_edit` | Image-to-image with a source image URL. Returns `request_id`. Params: `prompt`, `image_url` (single URL on the hosted schema), `model` (gpt-image-2 edit/generation slug from the live enum), `aspect_ratio`, `num_images` (1-4). |
| `muapi_upload_image` | Upload raw image bytes as base64 (no `data:` prefix, `filename` to infer type) and get back a hosted HTTPS `image_url` for `muapi_image_edit`. |
| `muapi_predict_result` | Poll a job by `request_id`. Returns `status` (`pending`/`processing`/`completed`/`failed`) and, on completion, `outputs` (array of URLs) or `error`. |
| `search_models` | Hosted-only model catalog search (`query`, optional `category`); read-only discovery, requires the same credentials. |
| `muapi_account_balance` | Read-only balance check before/after a batch. |

### Tool parameters (live hosted MCP schema, observed 2026-12-26)

| Tool / param | Value | Notes |
|---|---|---|
| `muapi_image_generate.model` | `"gpt-image-2"` or `"gpt-image-2-text-to-image"` | Live enum lists both; also lists other models (do not switch model families silently). Prefer the explicit endpoint slug when present; verify the live schema and record the exact slug used. |
| `muapi_image_generate.aspect_ratio` | GPT Image 2 REST schema: `auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4` | No `4:5` or `2:3` on GPT Image 2; render `1:1` or `9:16` and crop downstream for feed portrait. |
| `muapi_image_generate.num_images` | 1-4 (default 1) | Cap 4 for ad batches; estimate cost per image and confirm returned outputs. |
| `muapi_image_edit.model` | `"gpt-image-2"` or `"gpt-image-2-image-to-image"` | Live enum lists both; prefer the explicit image-to-image slug when passing `image_url`; verify live schema. |
| `muapi_image_edit.image_url` | single hosted image URL | The hosted `muapi_image_edit` schema exposes ONE `image_url` string (the raw REST GPT Image 2 endpoint accepts `images_list` up to 16; the hosted MCP tool does not expose an array field as observed). Do not assume multi-reference support on hosted MCP. |
| `muapi_upload_image.image_base64` | raw base64 string, no `data:` URI prefix | `filename` defaults to `image.jpg`; use the real workspace filename for type inference. |

If a different approved adapter is used, read its live schema and follow its
parameter names and limits; do not reuse MuAPI-only params blindly.

## Hard rules, never relax

1. **Model family is `gpt-image-2`.** If the user wants Nano Banana, switch to `nano-banana-image-ad`. If the live schema exposes both a family alias and an endpoint slug, use the gpt-image-2 entry and record the exact slug.
2. **No platform or screenshot chrome** in the output unless the concept requires it (rare, needs user agreement). Append the no-chrome guard to every prompt.
3. **Edge-safe + glyph-safety guards always on.** Keep all text inside the safe central margin, and keep body-text blocks plain words with the exact element counts stated.
4. **Reference handling is one source image per `muapi_image_edit` call on hosted MuAPI MCP** as exposed now. The raw REST GPT Image 2 endpoint supports up to 16 images in `images_list`, but that multi-reference field is not exposed by the hosted MCP `muapi_image_edit` tool. For multi-reference concepts, verify a live multi-image field first or stay planning-only; do not route to `nano-banana-image-ad`, whose hosted MuAPI tool has the same single-`image_url` limit. Never pretend a single-reference call had multiple references.
5. **Comparison-table and two-column prompts must specify BOTH columns' values.** If you only give one set, gpt-image-2 duplicates it into both columns (confirmed failure). State the competitor values AND the brand values explicitly.
6. **Cost/billing estimate + confirmation before every generation** (Phase 3). Report only amounts MuAPI returned or documented with source/date. Retries and regenerations run only inside a named count-and-cost allowance. Never invent numbers or field names.
7. **No Meta upload here.** Hand off to `/meta-tracking`, `/meta-preflight`, and `/meta-create-paused` (`meta-campaigns`; paused only).

## Reference images (single source image on hosted MuAPI MCP)

Optional but strongly recommended when the ad features a specific product or an
exact brand wordmark (wordmark drift is a known failure; passing the wordmark as
a reference fixes it). Name the reference's role in the prompt ("the product in
image 1", "the brand wordmark from image 1"). Use only workspace-contained files
the user supplied or that already exist in the workspace; never read `.env` or
credential files as references.

**Upload flow (MuAPI hosted MCP).** The MCP tool takes base64 bytes, not a local
path:

1. Read the workspace-contained reference image bytes and base64-encode them
   without a `data:` URI prefix.
2. Call `muapi_upload_image(image_base64, filename)`. It returns
   `{ image_url }` on MuAPI's hosted CDN.
3. Pass that `image_url` in `muapi_image_edit` along with `prompt`, the chosen
   gpt-image-2 edit/generation model slug, `aspect_ratio`, and `num_images`.

**Gotchas:**
- Do not log the base64 payload, the hosted `image_url`, provider request
  payloads, or the API key in durable files. Record only the workspace-relative
  reference path and its role label in `source.references`.
- Uploaded images are hosted on MuAPI's CDN; only upload files the user supplied
  or that already exist in the workspace, and never credentials or `.env`.
- If you need a second reference, the hosted `muapi_image_edit` schema does not
  expose a multi-image field. Ask the user to choose one reference or stay
  planning-only (the Nano Banana skill's hosted MuAPI tool has the same
  single-`image_url` limit); verify a changed live schema before claiming
  multi-image support. Never silently drop a reference.

## Polling and fetching results

Generation is asynchronous. `muapi_image_generate` and `muapi_image_edit`
return `{ request_id, status, ... }`. Poll each `request_id` with
`muapi_predict_result(request_id)` (the schema also returns `outputs` and
`error`). While the status is `pending`/`processing`, wait about 5-10 seconds
and poll again; allow several minutes for gpt-image-2. When `completed`, fetch
each URL in `outputs` and save the image under `assets/creatives/<strategy-id>/`.
If `status` is `failed` or `outputs` is empty/missing, treat the job as failed
and report the provider `error` (never as a successful empty image).

Do not re-issue a generation call on a polling/transport error before reading
back the existing `request_id`; never blind-retry a billed operation.

## Workflow

### Phase 1: Gather inputs

Collect from the strategy and the user: the creative name(s) and target
`file_path`(s), the seed prompt or brief, aspect ratio, reference images (at
most one on hosted MuAPI `muapi_image_edit` as exposed; optional), variant count
N (default 1, cap 4 on MuAPI hosted MCP), and model (locked to a gpt-image-2
entry; for Nano Banana or another model route to `nano-banana-image-ad` or the
approved adapter instead). Read the workspace `context/` files for brand
details.

Map placement targets to GPT Image 2's supported ratios on MuAPI:

| Placement | Aspect | Target pixels | MuAPI GPT Image 2 generation |
|---|---|---|---|
| Feed square | `1:1` | 1080x1080 | `1:1` |
| Feed portrait | `4:5` | 1080x1350 | generate `1:1` or `9:16` and crop to `1080x1350` downstream |
| Stories / Reels | `9:16` | 1080x1920 | `9:16` |
| Link / landscape | ~`1.91:1` | 1200x628 | generate `16:9` and crop downstream |
| Optional | `4:3` / `3:4` | target-dependent | supported by GPT Image 2 REST schema; verify live MCP behavior |

Record the final verified dimensions and any crop note in the manifest. If a
different adapter exposes native `4:5` or other ratios, verify its live schema
first and use its supported ratio. Do not claim native `4:5`/`2:3` on MuAPI GPT
Image 2 when the documented enum excludes them.

### Phase 2: Prompt rewrite

Read the shared prompt library at
`.opencode/skills/nano-banana-image-ad/references/prompt-library.md` (read-only
reference in this workspace) and check whether the brief matches one of the
validated templates. If a template matches, read its Model notes and proceed
when gpt-image-2 is marked `clean`, `strong`, `preferred`, or `acceptable`
(including qualified notes such as "clean but ..." or "acceptable; ..." — keep
the noted caveat in the prompt/QA); if nano-banana is marked strong or preferred
(including "Preferred backend"; photoreal, handheld, lifestyle), say so and
route to `nano-banana-image-ad` instead of forcing this skill. Fill the
`{placeholders}` from `context/`, the strategy, and the brief; never invent
claims, numbers, or guarantees. Do not edit the library.

If the library is missing, or nothing matches, compose a fresh prompt using
`references/prompting-guide.md` (strengths to lean on, prompt anchors,
typography and UI-proportion language).

Always append the three safety suffixes (no-chrome, edge-safe, glyph-safety;
full text in `references/prompting-guide.md`) to the final prompt. Show the
rewritten prompt to the user as one block, say which template (if any) it is
based on, and ask: use it, edit it, or start over. Loop until approved.

### Phase 3: Adapter, approval, and cost estimate (MANDATORY, never skip)

1. Confirm an approved adapter is actually available in this session and
   that `MUAPI_API_KEY` is present in the OpenCode environment without printing
   its value (the `muapi` MCP header substitutes `{env:MUAPI_API_KEY}`; never
   read `.env` or request the key in chat). If `muapi` tool calls return
   `-32001 Missing credentials`, stop with setup guidance. A different local
   adapter must be verified to exist and use its own env auth. Never ask for a
   key in chat, never write a key to a file, prompt, manifest, or log.
2. Estimate the credit/cost before generating:
   - Ask the user what their plan charges per gpt-image-2 image; if they know,
     use that number and save its source to the usage log.
   - Otherwise, if the non-secret usage log `logs/creative-usage.jsonl`
     (workspace-relative) has a recorded actual cost or balance delta for a
     matching MuAPI model/config, use the most recent one.
   - Otherwise, use the current MuAPI model-page price with its source URL and
     date, clearly labeled as an estimate; optionally check
     `muapi_account_balance` (read-only) before and after.
   - If none exists: the first generation is an **unknown-cost calibration of
     1**. The user states a maximum acceptable credit/USD exposure for that
     single image in the approval; generate one image, read back any billing
     fields and the balance delta, append them to the usage log, then estimate
     the full batch from the observed result and confirm again before
     generating the rest.
3. Present the approval request: asset names, strategy id, adapter/model,
   every exact prompt (with suffixes), aspect ratio, variant count N, reference
   count, output paths, manifest path, number of provider calls,
   `~cost x N variants` clearly labeled as an **estimate** with its basis
   (model page/date or usage log or balance), any retry allowance (count and
   cost) or that there is none, and the reminder to confirm the exact cost in
   the MuAPI platform. Wait for explicit confirmation before generating.
   Approval of the strategy, `/meta-creative`, or a previous batch is not
   approval for a new batch. If prompts, count, provider, or destinations
   change, ask again.
4. MuAPI may return a billing, quota, or balance field; report it exactly as
   returned with its field name and never invent one or assign daily-limit
   semantics to it.
5. If there is no adapter, no credential, or no approval: stay in planning-only
   mode and write/update a draft manifest (`status: "planned"`,
   `exists: false`, `approval_status: "draft"`) with the approved-shape
   prompts and `source.adapter: "muapi-mcp"` / planned model slug, then report
   exactly what is needed (including setting `MUAPI_API_KEY` locally) to run
   generation. Stop.

### Phase 4: Upload references (if any)

Per Reference images above. Upload only the workspace-contained reference
approved in the call list, immediately before the edit call; keep the hosted
`image_url` only as an in-memory variable and pass it to `muapi_image_edit`.
Never log the base64 payload, hosted URL, or temp upload paths in durable files.

### Phase 5: Generate

Text-only generation:

```text
muapi_image_generate(
  prompt = "<rewritten prompt + safety suffixes>",
  model = "<gpt-image-2-text-to-image | gpt-image-2 from the live enum>",
  aspect_ratio = "<auto|1:1|16:9|9:16|4:3|3:4>",
  num_images = <N>,   # 1-4; omit for 1
)
```

Reference/edit generation (single source image on hosted MCP):

```text
muapi_image_edit(
  prompt = "<rewritten prompt + safety suffixes>",
  image_url = "<hosted image_url returned by muapi_upload_image>",
  model = "<gpt-image-2-image-to-image | gpt-image-2 from the live enum>",
  aspect_ratio = "<auto|1:1|16:9|9:16|4:3|3:4>",
  num_images = <N>,   # 1-4; omit for 1
)
```

Run only the calls in the approved list. Record each call in the non-secret
usage log `logs/creative-usage.jsonl` (tool, adapter `muapi-mcp`, model slug,
aspect_ratio, num_images, ref count, date, each `request_id`; later the final
status, outputs count, any billing/cost/usage fields exactly as returned, and
any balance delta). Never log the API key, base64 payloads, provider URLs, or
temp upload paths.

### Phase 6: Poll, verify files, and visual QA (MANDATORY)

Poll every `request_id` with `muapi_predict_result(request_id)` until
`completed` or `failed`; download each URL in `outputs` and save the files
under `assets/creatives/<strategy-id>/`. After each file is saved, verify it on
disk before claiming success: exists at the intended path, non-zero size, valid
image signature, and readable dimensions. Then **view each image** and inspect
for: garbled small text (the main gpt-image-2 failure on dense body text),
wordmark drift, wrong element count (4 chat bubbles instead of 3), UI
proportion drift (an iOS dialog too small or misshapen), duplicated column
values in comparison tables, platform chrome, clipped text, and
unsupported/extra text elements. Also check that the image matches the approved
prompt and claims.

If a variant is defective, a regeneration with a corrected prompt that names
the fix explicitly (see Retry mode in `references/prompting-guide.md`) is a
new billable operation: run it only inside the retry allowance the Phase 3
approval named (never more than 2 per variant), otherwise report the defect
and ask first. Never resend the identical prompt. Report each regeneration's
actual returned billing/cost fields or documented estimate basis. If defects
remain after the cap, stop, show the best attempt, and ask the user how to
proceed.

If a call fails, `status` is `failed`, `outputs` is empty, or the file is
missing/unreadable, record `status: "failed"`, `exists: false`, keep
`approval_status: "draft"`, and report exactly which asset failed and the
provider `error`. Do not retry silently beyond the approved list; ask for
approval to retry or change the prompt.

### Phase 7: Write or update the manifest

Write only under `assets/creatives/<strategy-id>/` (assets and `manifest.json`)
plus the non-secret usage log `logs/creative-usage.jsonl`. Use the exact
manifest schema in `.opencode/skills/meta-ad-creative/SKILL.md`; do not add keys
the preflight validator rejects. Key rules:

- `name` must match the strategy creative name exactly; `file_path` is
  workspace-relative under `assets/creatives/<strategy-id>/`.
- `source.type` is `generated` (file verified), `planned`, or `provided`;
  `source.adapter` and `source.model` name the real adapter and model used
  (for example `muapi-mcp` / `gpt-image-2` or the exact gpt-image-2 slug
  returned by the live call); `source.prompt` is the final prompt including
  safety suffixes; `source.references` lists workspace-relative reference paths
  (or role labels), never hosted URLs, base64 payloads, temp upload paths, or
  provider request IDs.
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
  blocker. Never put secrets, hosted/provider URLs, API keys, credentials, or
  customer personal data in the manifest.

Preserve pre-existing approved entries. Overwriting or regenerating a
previously approved asset creates a new draft requiring fresh human approval;
ask before doing it. Re-read the manifest to confirm valid JSON and that it
matches the files on disk.

### Phase 8: Deliver, review, and hand off

Show the user the saved file paths, report actual returned billing/cost fields
per operation and any observed balance delta (or the documented estimate basis
when MuAPI returned no cost field), and ask: use all, use these, regenerate (a
new gated batch), or cancel. For the selected files, offer the next steps:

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
| Tool not found / schema mismatch | Refresh the MCP tool list, re-discover the registered `muapi_*` name and live schema, and re-issue the read/poll call. A generate call is never re-issued without its allowance. |
| `muapi_image_edit` has no multi-image field | Hosted `muapi_image_edit` exposes one `image_url` (REST GPT Image 2 accepts `images_list`). Use one reference, ask the user to choose one, or stay planning-only; the Nano Banana skill has the same hosted single-reference limit. |
| `muapi_upload_image` rejects base64 | Strip any `data:...;base64,` prefix; send raw base64 and set `filename` so content type is inferred. |
| Invalid aspect ratio / validation `400` | Use GPT Image 2 values from the live schema (`auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4`); no `4:5` or `2:3`. Tighten the prompt; the re-issue still needs its allowance. |
| `status: pending`/`processing` for minutes | Poll `muapi_predict_result` every 5-10 seconds; do not re-submit. If stuck beyond a reasonable window, report the `request_id` and check the provider platform; never blind-retry a billed call. |
| `status: failed` / empty `outputs` | Read the `error` field, do not resend the identical prompt, strip or reword flagged content. MuAPI documents failed requests as not charged, but check/record any billing evidence; retry is a new gated operation. |
| Garbled small text | Regenerate (inside the retry allowance or after a fresh yes): enlarge the text, use fewer words, add "all text large and legible", keep it inside the safe margin. |
| Both comparison columns identical | Restate BOTH columns' values explicitly in the prompt and regenerate inside the retry allowance or after a fresh yes. |
| Wordmark drift | Upload the actual wordmark file via `muapi_upload_image` and pass it as `image_url` in `muapi_image_edit` AND name it in the prompt ("the brand wordmark from image 1"). |
| UI proportion drift (iOS dialog too small) | Add "The iOS dialog occupies the central 70% of the canvas width." and regenerate within the allowance or after a fresh yes. |
| No adapter or no MuAPI tools | Stay in planning-only mode; tell the user which config/credential is missing (`muapi` server in `opencode.json`, `MUAPI_API_KEY` in environment) and stop. |

## Out of scope

- **Nano Banana / Gemini generation**: use `nano-banana-image-ad`.
- **Reverse-engineering an existing ad into a template**: not adapted; the prompt library is read-only reference.
- **Ad copy**: use `/meta-copy` (`human-ad-copy`).
- **Meta upload, campaigns, activation**: use `meta-campaigns` (paused-only creation; activation requires separate explicit human confirmation).
- **MuAPI account management** (`muapi_account_topup`, key create/delete, account setup): never called by this skill; the user manages MuAPI billing and keys in the MuAPI dashboard.
- **Video, carousel, DCO**: image only.
