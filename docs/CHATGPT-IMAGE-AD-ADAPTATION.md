# ChatGPT Image Ad Adaptation (Hermes to OpenCode, MuAPI provider)

**Date:** 2026-12-26 (initial adaptation and provider migration)
**Source skill:** `skills/chatgpt-image-ad` from `https://github.com/mrpaidsocial/hermes-ad-agent` (commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`, MIT, Kruse Media LLC)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `scripts/`, `tests/`, `docs/`, `opencode.json`, `.env.example`, `AGENTS.md`, `README.md`)

> **Source-repo note.** The user-supplied repository
> `https://github.com/social-media-skills/skills.git` (commit
> `f28cef2b7067ec64e79c9d85421c022c06659e03`, 106 skills) does **not** contain a
> skill named `chatgpt-image-ad` on `main`, the
> `backup/pre-history-cleanup-2026-07-18` branch, or its v1.0.0/v1.0.1 tags.
> The skill named `chatgpt-image-ad` lives in `mrpaidsocial/hermes-ad-agent` as
> the typography sibling of `nano-banana-image-ad` — the same repository and
> pinned commit this workspace already uses for `nano-banana-image-ad`,
> `human-ad-copy`, `meta-ad-launcher`, and `meta-performance-loop`.

> **Provider migration (2026-12-26).** The upstream skill and the initial
> workspace adaptation targeted a different MCP provider. Per user request,
> `chatgpt-image-ad` and `nano-banana-image-ad` now share the **MuAPI hosted
> MCP server** (`muapi`, `https://api.muapi.ai/mcp`) using its live tool schema
> (`muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`,
> `muapi_predict_result`, `muapi_account_balance`, `search_models`). The
> previous provider entry was removed from `opencode.json`; MuAPI is the only
> remote image-generation MCP server configured.

## 1. What the skill provides

- Standalone Meta image-ad generation with **ChatGPT Image 2 (`gpt-image-2`)** for typography-heavy and UI-mimicry briefs (iMessage/Slack threads, ChatGPT-style conversations, iOS dialogs, comparison tables, Apple Notes lists, fake search results, calendar/weather UI, magazine mastheads, big-type hero statements); photoreal and lifestyle work routes to `nano-banana-image-ad`.
- A prompt rewrite flow: shared 37-template prompt library + per-template Model notes, typography/UI-proportion anchors, then three always-on safety suffixes (`NO_CHROME_SUFFIX`, `SAFE_ZONE_SUFFIX`, `GLYPH_SAFETY_SUFFIX`).
- Hard constraints carried into the workspace: model family locked to gpt-image-2; comparison-table and two-column prompts must state BOTH columns' values explicitly (confirmed failure: one column duplicated into both); no platform chrome; edge-safe central 84%; glyph/text fidelity.
- Reference handling, cost gate, async polling, mandatory visual QA, and a retry cap of 2 regenerations per variant (never resend the identical prompt).

## 2. Provider migration result

- `.opencode/skills/chatgpt-image-ad/SKILL.md` and `references/prompting-guide.md` use MuAPI hosted MCP tooling:
  - text generation `muapi_image_generate` (`prompt`, `model` gpt-image-2 entry, `aspect_ratio`, `num_images` 1-4);
  - reference edit `muapi_image_edit` (`prompt`, single `image_url`, gpt-image-2 edit entry, `aspect_ratio`, `num_images` 1-4);
  - local reference upload `muapi_upload_image` (raw base64 + filename -> hosted `image_url`);
  - polling `muapi_predict_result` (`request_id` -> status + `outputs`/`error`);
  - read-only helpers `muapi_account_balance` and hosted-only `search_models`;
  - no obsolete provider tool names, no per-asset credit field assumption, and no claim of more than one reference on hosted MCP.
- `opencode.json` configures the `muapi` remote server (`https://api.muapi.ai/mcp`, `oauth: false`, `Authorization: Bearer {env:MUAPI_API_KEY}`) and preserves the existing Meta MCP servers.
- `.env.example` carries the `MUAPI_API_KEY=your-muapi-api-key` placeholder (no real secret).
- `tests/chatgpt-image-ad-skill.test.mjs`, `meta-ad-creative`, `/meta-creative`, `meta-creative-reviewer`, `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `docs/NANO-BANANA-IMAGE-AD-ADAPTATION.md`, and `docs/UPSTREAM-REVISIONS.json` reflect the unified MuAPI setup.

## 3. Mapping: upstream concept to OpenCode + MuAPI

| Upstream concept | Workspace adaptation (MuAPI) |
|---|---|
| `BRAND.md` from `brand-setup` | `context/identity.md`, `voice.md`, `positioning.md`, `offers.md`, `audience.md`; `UNKNOWN` fields are gaps, never invented |
| Hermes skills directory / prefixed tool names | OpenCode `.opencode/skills/chatgpt-image-ad/` auto-discovered skill; live tool list used to find registered `muapi_*` callable names (OpenCode exposes them under the `muapi` server namespace) |
| External image MCP provider required | MuAPI hosted MCP (`muapi`, `https://api.muapi.ai/mcp`, Streamable HTTP, API-key bearer header via `{env:MUAPI_API_KEY}`) configured in `opencode.json`; another approved adapter is acceptable; otherwise planning-only draft manifest |
| Text-to-image call | `muapi_image_generate` with a live-schema gpt-image-2 model entry (`gpt-image-2` / `gpt-image-2-text-to-image`) |
| Presigned upload + HTTP PUT | `muapi_upload_image` (base64 without `data:` prefix + filename -> hosted `image_url`) passed to `muapi_image_edit` |
| Multi-reference upload | Hosted `muapi_image_edit` exposes a single `image_url` string; raw REST GPT Image 2 accepts `images_list` up to 16 but hosted MCP does not expose a multi-image field as observed 2026-12-26 |
| Per-asset credit field cost model | Report any returned billing/cost/usage fields or observed `muapi_account_balance` delta; otherwise documented model-page price with source/date is labeled an estimate; unknown-cost calibration of 1 with user-stated cap |
| Async polling | `muapi_predict_result({ request_id })` polling (`pending`/`processing` -> `completed`/`failed`, `outputs[]` URLs) |
| Product selector | Not carried over; MuAPI image tools have no product concept |
| Three aspect ratios only | GPT Image 2 REST schema: `auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4` (no `4:5` or `2:3`; crop downstream) |
| Standalone output folders | `assets/creatives/<strategy-id>/` with the existing manifest schema; strategy must validate via `scripts/validate-strategy.mjs` |
| Provider usage log | Non-secret, gitignored `logs/creative-usage.jsonl` |
| Standalone skill invocation | `meta-ad-creative` owns the phase; `/meta-creative` routes typography/UI concepts to `chatgpt-image-ad`; if no validated strategy exists, stay planning-only and point to `/meta-strategy` |
| `image-ad-clone` owns prompt library | Shared library stays at `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` as read-only reference; `image-ad-clone` reverse-engineering workflow is out of scope |
| Sibling `nano-banana-image-ad` | Also runs on MuAPI hosted MCP for photoreal/lifestyle; both skills cross-route by template Model notes and both expose one hosted `image_url` reference limit |
| Delivery handoff | `/meta-copy` (`human-ad-copy`), human review, `/meta-tracking`, `/meta-preflight`, `/meta-create-paused` (paused only; separate activation approval) |
| Dedicated reviewer | Existing read-only `meta-creative-reviewer` covers gpt-image-2 and Nano Banana MuAPI model/reference/cost checks |
| Hermes slash skill names | OpenCode `/meta-creative` routes to `meta-ad-creative` + `chatgpt-image-ad`; skill triggers cover "gpt image ad", "ChatGPT image ad", "typography ad", "comparison table ad", "fake iMessage ad", "UI-style ad" |

## 4. Workflow integration

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional, approved 5/5/3)
    -> /meta-creative
         meta-ad-creative: validate strategy, build asset list, manifest schema
         route by concept:
           nano-banana-image-ad  -> photoreal/lifestyle (MuAPI hosted MCP; one ref max)
           chatgpt-image-ad      -> typography/UI mimicry via MuAPI hosted MCP (gpt-image-2)
             -> shared prompt library + own prompting guide + 3 safety suffixes
             -> show prompt -> use/edit/start over
             -> discover muapi tools + credential check (MUAPI_API_KEY env)
             -> cost estimate + exact call list approval
             -> muapi_upload_image (single ref) -> muapi_image_generate or muapi_image_edit
             -> muapi_predict_result poll -> download outputs -> verify file -> visual QA
             -> retry only within allowance/cap -> manifest entry draft
         meta-creative-reviewer: read-only verdict -> fix BLOCKs
    -> human approval (approval_status: approved only by user)
    -> /meta-tracking -> /meta-preflight
    -> /meta-create-paused (PAUSED only) -> /meta-activate (separate approval)
```

Rules preserved from the existing system:

1. **Strategy gate.** No generation without a validated strategy; no invented `strategy_id`, claims, copy, or dimensions.
2. **Approval gate.** Exact prompt list, adapter/model, N, reference count, output paths, manifest path, and cost/billing estimate must be explicitly approved before any provider call; a new batch or changed prompt needs new approval.
3. **Credential gate.** MuAPI uses `MUAPI_API_KEY` in the OpenCode environment substituted into the header. Keys/base64/URLs never enter prompts, files, logs, manifests, or chat.
4. **Manifest gate.** Exact existing schema; `generated` requires verified on-disk file (`exists`, `bytes`, `image_signature_valid`, dimensions); `approval_status` stays `draft` until human review; approved entries are preserved.
5. **Write scope.** `assets/creatives/<strategy-id>/` (assets + manifest) plus non-secret `logs/creative-usage.jsonl`. No strategy/context/opencode/script edits by the skill, no Meta writes, no campaign activation, no MuAPI account/topup/key management calls.
6. **Review gate.** `meta-creative-reviewer` verdict before human approval or preflight; `meta-reviewer` still runs at preflight.

## 5. Contracts

- **Skill surface:** `.opencode/skills/chatgpt-image-ad/SKILL.md` (`name`/`description`), `references/prompting-guide.md`, `LICENSE.md`; shared prompt library cross-reference.
- **Prompt contract:** template check in `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` → model-note check (accept clean/strong/preferred/acceptable with caveat; route nano-banana-preferred to `nano-banana-image-ad`) → fill from `context/`/strategy/approved copy → both columns explicit for comparison tables → append all three suffixes → user use/edit/start-over loop before any provider call.
- **Cost/billing contract:** no baked-in fixed rates; user plan price → matching `logs/creative-usage.jsonl` actual cost/balance delta → documented MuAPI model-page price with source/date labeled estimate → unknown-cost calibration of 1 with explicit user cap. MuAPI tools return `request_id`/`status`/`outputs`/`error` in the observed MCP signatures; do not invent a per-asset credit field. Log any billing/cost/usage fields actually returned, plus optional read-only `muapi_account_balance` before/after. Batch `num_images` 1-4 multiplies the estimate.
- **MuAPI adapter contract:** live tool-name/schema discovery; `muapi_image_generate`/`muapi_image_edit` return `request_id`; `muapi_upload_image` base64 without `data:` prefix; hosted `muapi_image_edit` single `image_url`; `muapi_predict_result` polling 5-10s for several minutes; `-32001 Missing credentials` -> set `MUAPI_API_KEY` locally and stay planning-only; never call `muapi_account_topup`/`muapi_keys_*`.
- **QA contract:** verify file on disk, view every image, inspect garbled small text, wordmark drift, wrong element count, UI proportion drift, duplicated comparison columns, chrome/clipping, claim accuracy; retry cap 2 per variant; never resend identical prompt; failed or empty `outputs` are failures.
- **Manifest mapping:** existing `meta-ad-creative` schema unchanged; `source.adapter: "muapi-mcp"`, `source.model` exact gpt-image-2 live-schema slug, `source.prompt`, `source.references` (workspace-relative paths/role labels only), `dimensions`, `verified`, `status`, `notes`; `approval_status: "draft"`.
- **Reviewer:** `meta-creative-reviewer` checks `muapi-mcp` adapter, Nano Banana and gpt-image-2 model slugs, single-reference hosted MuAPI limit, BOTH columns, MuAPI cost evidence or documented estimate basis, QA categories, no obsolete non-MuAPI tooling, and secret/base64/provider-URL hygiene.

## 6. MCP servers: install and connection inspection

- **MuAPI hosted MCP (both image skills):**
  - Config in `opencode.json`: `mcp.servers.muapi` = `{ "type": "remote", "url": "https://api.muapi.ai/mcp", "oauth": false, "headers": { "Authorization": "Bearer {env:MUAPI_API_KEY}" } }`.
  - Documentation: `https://muapi.ai/docs/mcp`; API key from `https://muapi.ai/dashboard` or `https://muapi.ai/access-keys`.
  - Hosted Streamable HTTP server; no CLI install or OAuth sign-in is needed for OpenCode.
  - **Live endpoint probes (2026-12-26):** `GET https://api.muapi.ai/mcp` returns service metadata (`transport: streamable-http`, `tools: 23`); unauthenticated JSON-RPC `initialize` returns HTTP 200 (`protocolVersion: 2025-06-18`, server `muapi` 0.1.0); `tools/list` returns 23 tools including `muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`, `search_models`. Unauthenticated `tools/call` returns JSON-RPC error `-32001 Missing credentials. Pass Authorization: Bearer YOUR_MUAPI_KEY...`.
  - **Observed live image schemas:** `muapi_image_generate` (`prompt` required; `model` enum includes Nano Banana and `gpt-image-2` entries; `aspect_ratio`; `num_images` 1-4; optional `width`/`height`); `muapi_image_edit` (`prompt` required; single `image_url` string; `model` enum; `aspect_ratio`; `num_images` 1-4); `muapi_upload_image` (`image_base64` no `data:` prefix, `filename`) -> `image_url`; `muapi_predict_result` (`request_id`) -> `status`/`outputs`/`error`; `muapi_account_balance()` -> balance/currency; `search_models(query, category)`.
  - **`opencode mcp list` (2026-12-26):** `muapi` shows connected (tools listed); all other pre-existing servers remain connected. No separate image-provider server is configured.
  - **Credential status:** `MUAPI_API_KEY` is not set in this workspace's tool environment; live probes of `muapi_account_balance` and `search_models` via OpenCode returned `Missing credentials`. The user must set `MUAPI_API_KEY` in the environment where OpenCode runs (and reload/restart the background service or start a fresh session), then confirm `muapi_account_balance` returns data. Do not paste the key into chat or commit it; `.env.example` only carries a placeholder.
- **No secrets in repo:** no MuAPI key was added to `.env.example` (placeholder only), docs, logs, tests, or `opencode.json` (env reference only).

## 7. Files added or changed

| Path | Purpose |
|---|---|
| `.opencode/skills/chatgpt-image-ad/SKILL.md` | Adapted skill using MuAPI hosted MCP tools, limits, cost/billing, polling, QA |
| `.opencode/skills/chatgpt-image-ad/references/prompting-guide.md` | gpt-image-2 strengths/limits for MuAPI hosted schema, 3 safety suffixes, retry mode |
| `.opencode/skills/chatgpt-image-ad/LICENSE.md` | MIT license + adaptation/migration note |
| `.opencode/skills/nano-banana-image-ad/SKILL.md` | Adapted Nano Banana skill, now on the same MuAPI hosted MCP server |
| `.opencode/skills/nano-banana-image-ad/references/prompting-guide.md` | Nano Banana prompt craft, MuAPI single-reference limit, safety suffixes, retry mode |
| `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` | Shared read-only 37-template library with current MuAPI/Nano Banana ratio notes |
| `.opencode/skills/meta-ad-creative/SKILL.md` | Routes both skills to MuAPI hosted MCP with adapter/reference/ratio/QA notes |
| `.opencode/commands/meta-creative.md` | `/meta-creative` documents both skills on `muapi` with polling/auth gates |
| `.opencode/skills/meta-system/SKILL.md` | Phase 5 status/delegation mention `chatgpt-image-ad` |
| `.opencode/agents/meta-creative-reviewer.md` | MuAPI model/reference/cost checks and QA categories for both image skills |
| `opencode.json` | Configures remote `muapi` MCP server (`oauth: false`, env bearer header); preserves `meta-ads`, `meta-ads-library` |
| `.env.example` | Carries `MUAPI_API_KEY=your-muapi-api-key` placeholder |
| `scripts/validate-opencode.mjs` | Expects `chatgpt-image-ad` and `nano-banana-image-ad` skills |
| `tests/validate-opencode.test.mjs` | Missing skill failure tests |
| `tests/chatgpt-image-ad-skill.test.mjs`, `tests/nano-banana-skill.test.mjs` | MuAPI skill/guide/routing/reviewer/config adaptation guards |
| `docs/CHATGPT-IMAGE-AD-ADAPTATION.md`, `docs/NANO-BANANA-IMAGE-AD-ADAPTATION.md` | Adaptation and provider-migration records |
| `docs/IMPLEMENTATION_SPEC.md`, `docs/UPSTREAM-REVISIONS.json` | Records adaptation and unified MuAPI setup |
| `AGENTS.md`, `README.md` | Router, workflow notes, MCP/provider documentation |

## 8. Verification

```bash
npm test
node scripts/validate-opencode.mjs
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
opencode mcp list
```

No live MuAPI generation call was made.

## 9. Known limits

- **No live provider call was made or is made by tests.** `muapi` transport is configured and lists tools, but `MUAPI_API_KEY` is absent in this environment, so authenticated calls (including `muapi_account_balance`) fail with `-32001 Missing credentials`; both image skills stay planning-only until the user sets the key locally.
- **Hosted MCP vs REST surface differ.** Raw model endpoints accept extra fields (`images_list`, `resolution`, `quality`, `google_search`, `output_format`), but hosted `muapi_image_edit` exposes one `image_url`, and hosted `muapi_image_generate` exposes `width`/`height`/`aspect_ratio`/`num_images` rather than `resolution`/`quality`. Re-verify the live schema before relying on new fields; do not claim multi-reference support on hosted MCP. Never bypass the hosted tool with direct REST calls.
- **Model slug aliases.** The hosted MCP enums list family entries and endpoint slugs for both Nano Banana and gpt-image-2. The skills tell the operator to verify the live schema and record the exact slug; this has not been exercised with a paid call.
- **Cost fields unobserved.** The hosted MCP signatures show no per-call billing field; MuAPI's model pages publish cost estimates in credits per call (for example Nano Banana 2 lists `0.06 credits per call` and gpt-image-2 pages listed `0.09 credits per call` as read 2026-12-26), while `muapi_account_balance` returns USD/currency. Do not assume credits and USD are 1:1. The skills report only returned fields or documented estimates with source/date, plus optional balance deltas; no fixed rate is baked in.
- **Prompt library remains shared read-only reference.** `image-ad-clone` template authoring and reverse-engineering remain out of scope.
- **No standalone bypass.** Generation requires a validated strategy and the `meta-ad-creative` manifest; preflight/digest integrity is unchanged.
- **Reviewer agents are prompt-level checks**, matching the existing workspace pattern; they do not execute scripts or independently inspect binary pixels.
- **No Meta upload/writes.** `meta-campaigns`/preflight rules remain the only path to Meta, paused-first with separate activation approval.
