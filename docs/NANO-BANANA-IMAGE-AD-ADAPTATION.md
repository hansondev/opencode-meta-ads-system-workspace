# Nano Banana Image Ad Adaptation (Hermes to OpenCode, MuAPI provider)

**Date:** 2026-12-25 (initial adaptation); 2026-12-26 (MuAPI provider migration)
**Source skill:** `skills/nano-banana-image-ad` and `skills/image-ad-clone/references/prompt-library.md` from `https://github.com/mrpaidsocial/hermes-ad-agent` (commit `9a705d7ffa5827269d75e23b3f136309fbb3f321`, MIT, Kruse Media LLC)
**Destination:** this OpenCode Meta Ads workspace (`.opencode/`, `scripts/`, `tests/`, `docs/`, `AGENTS.md`, `README.md`, `opencode.json`)

## 1. What the skill provides

- Standalone Meta image-ad generation with the Nano Banana family through the **MuAPI hosted MCP server** (`muapi`, `https://api.muapi.ai/mcp`): default `nano-banana-2` for text-to-image and `nano-banana-2-edit` for a reference-based edit.
- Model-selection guidance: photoreal, lifestyle, handheld-sign, sticky-note, material-rich, and product-in-scene concepts use Nano Banana; dense typography and UI mimicry route to `chatgpt-image-ad` (gpt-image-2).
- A prompt rewrite flow: check the read-only 37-template prompt library, apply per-template Model notes, compose fresh prompts from lighting/material/framing anchors, then append three always-on safety suffixes (`NO_CHROME_SUFFIX`, `SAFE_ZONE_SUFFIX`, `GLYPH_SAFETY_SUFFIX`).
- Reference handling through `muapi_upload_image` (raw base64 without a `data:` prefix plus `filename`) and a single hosted `image_url` in `muapi_image_edit`. The raw MuAPI model endpoint accepts an images list, but the hosted MCP edit tool exposes one `image_url` string as observed 2026-12-26; this skill therefore supports at most one reference per call and never claims multiple references were passed.
- A cost/billing gate built on what MuAPI returns or documents: user-stated plan price, actual cost or observed balance delta in the non-secret usage log, current MuAPI model-page price with source/date labeled as an estimate, or unknown-cost calibration of 1 with a user-stated maximum USD exposure. `muapi_account_balance` returns USD/currency; published model pages list a credit-denominated cost, so credits and USD are not assumed 1:1.
- Async polling with `muapi_predict_result`, output download, mandatory visual QA, and a retry cap of 2 regenerations per variant.
- A delivery step that saves verified files under `assets/creatives/<strategy-id>/` with the workspace manifest schema and hands off to copy, review, tracking, and paused Meta creation.

## 2. Workspace integration

| Upstream / Hermes concept | Workspace adaptation |
|---|---|
| `BRAND.md` from `brand-setup` | `context/identity.md`, `voice.md`, `positioning.md`, `offers.md`, `audience.md`; `UNKNOWN` fields are gaps, never invented |
| Hermes skills directory / tool search | OpenCode `.opencode/skills/nano-banana-image-ad/` auto-discovered skill; live tool list used to find registered `muapi_*` callable names |
| Provider requirement | MuAPI hosted MCP is optional; the configured server is `muapi` in `opencode.json`; another approved adapter must be exposed and approved; otherwise planning-only draft manifest |
| `outputs/nano-banana-image-ad/<slug>/` | `assets/creatives/<strategy-id>/` with the existing manifest schema; strategy must validate via `scripts/validate-strategy.mjs` |
| Provider usage log | Non-secret, gitignored `logs/creative-usage.jsonl` at the workspace root |
| Standalone skill invocation | `meta-ad-creative` owns the phase; `/meta-creative` invokes `nano-banana-image-ad` for Nano Banana concepts; if no validated strategy exists, stay planning-only and point to `/meta-strategy` |
| Delivery handoff | `/meta-copy` (`human-ad-copy`) for copy; human review; `/meta-tracking`; `/meta-preflight`; `/meta-create-paused` (paused only; separate activation approval) |
| `image-ad-clone` prompt library ownership | Library copied into `.opencode/skills/nano-banana-image-ad/references/prompt-library.md` as read-only reference; reverse-engineering workflow is out of scope |
| Sibling typography skill | `.opencode/skills/chatgpt-image-ad/` is adapted separately and uses the same MuAPI hosted server for gpt-image-2 (see `docs/CHATGPT-IMAGE-AD-ADAPTATION.md`) |
| Reviewer | Read-only `.opencode/agents/meta-creative-reviewer.md` checks manifest schema/strategy match, verified files, suffixes, claim integrity, single-reference limits, approval/cost gates, QA notes, and secret/URL hygiene |
| Hermes slash skill names | OpenCode `/meta-creative` command routes to `meta-ad-creative` + `nano-banana-image-ad`; skill triggers also cover direct "nano banana ad" requests |

## 3. Workflow

```text
/meta-context -> /meta-research -> /meta-funnel -> /meta-strategy
    -> /meta-copy (optional, approved 5/5/3)
    -> /meta-creative
         meta-ad-creative: validate strategy, build asset list, manifest schema
         nano-banana-image-ad: prompt library/guide rewrite + 3 safety suffixes
             -> show prompt -> use/edit/start over
             -> discover/authenticate muapi -> cost estimate + exact call list approval
             -> [upload one reference if any] -> generate/edit -> poll -> verify file -> QA
             -> retry only within allowance/cap -> manifest entry draft
         meta-creative-reviewer: read-only verdict -> fix BLOCKs
    -> human approval (approval_status: approved only by user)
    -> /meta-tracking -> /meta-preflight
    -> /meta-create-paused (PAUSED only) -> /meta-activate (separate approval)
```

Rules preserved from the existing system:

1. **Strategy gate.** No generation without a validated strategy; no invented `strategy_id`, claims, copy, or dimensions.
2. **Approval gate.** Exact prompt list, adapter/model, N, reference count, output paths, manifest path, and cost estimate must be explicitly approved before any provider call; a new batch or changed prompt needs new approval.
3. **Credential gate.** MuAPI uses `MUAPI_API_KEY` in the OpenCode environment, substituted into the `Authorization: Bearer` header; a different approved local adapter uses its own env auth. Keys never enter prompts, files, logs, manifests, or chat. Hosted URLs, base64 payloads, and output URLs never enter durable files.
4. **Manifest gate.** Exact existing schema; `generated` requires verified on-disk file (`exists`, `bytes`, `image_signature_valid`, dimensions); `approval_status` stays `draft` until human review; approved entries are preserved.
5. **Write scope.** `assets/creatives/<strategy-id>/` (assets + manifest) plus non-secret `logs/creative-usage.jsonl`. No strategy/context/opencode/script edits by the skill, no Meta writes, no campaign activation.
6. **Review gate.** `meta-creative-reviewer` verdict before human approval or preflight; `meta-reviewer` still runs at preflight.

## 4. Contracts

- **Skill surface:** `.opencode/skills/nano-banana-image-ad/SKILL.md` with `name`/`description`; references `prompting-guide.md`, `prompt-library.md`, `LICENSE.md`.
- **Prompt contract:** template check → model-note check → fill from `context/`/strategy/approved copy → composition from the selected model's prompt guidance → append all three suffixes from the prompting guide → user use/edit/start-over loop before any provider call.
- **MuAPI adapter contract:** live tool-name/schema discovery; `muapi_image_generate` (`prompt`, `model`, `aspect_ratio`, `num_images` 1-4; optional `width`/`height`) for text-only; `muapi_upload_image` (raw base64 + `filename`) returning a hosted `image_url`; `muapi_image_edit` (`prompt`, single `image_url`, `model`, `aspect_ratio`, `num_images` 1-4) for a reference edit; `muapi_predict_result(request_id)` polling; read-only `muapi_account_balance` (USD/currency) and hosted-only `search_models`. Never call `muapi_account_topup`, `muapi_keys_create`, or `muapi_keys_delete` from this skill.
- **Model contract:** default generation slug `nano-banana-2`; default edit slug `nano-banana-2-edit`. The live enums list other Nano Banana slugs; use only an exact live slug, record it in the manifest, and never switch families silently.
- **Reference contract:** at most one reference on the hosted `muapi_image_edit` single-`image_url` schema. A multi-image brief requires a verified changed live field or stays planning-only.
- **Aspect-ratio contract:** current MuAPI Nano Banana 2 model docs list native ratios including `1:1`, `4:5`, `9:16`, `16:9`, `2:3`, `3:2`, `3:4`, `4:3`, `5:4`, and `21:9`; verify the selected model and live schema. Generate the closest supported ratio and crop downstream to the exact target dimensions when needed; record the final verified dimensions and crop note.
- **Cost contract:** no fixed rates; user plan price → matching `logs/creative-usage.jsonl` actual cost/balance delta → current MuAPI model-page price with source/date → unknown-cost calibration of 1 with explicit user cap. Label documented prices as dated estimates; report any returned billing/cost/usage fields or observed balance delta; never invent field names or assume failed requests are free.
- **QA contract:** verify file on disk, view every image, inspect anatomy, small text, wordmarks, identity, warping, chrome, clipping, and claim accuracy; retry cap 2 per variant; never resend the identical prompt; failed/cancelled/empty `outputs` are failures.
- **Manifest mapping:** existing `meta-ad-creative` schema is unchanged; the skill populates `source.adapter: "muapi-mcp"`, `source.model` (exact slug), `source.prompt`, workspace-relative `source.references`, `dimensions`, `verified`, `status`, and `notes` (crop/QA/retry), and keeps `approval_status: "draft"`.
- **Reviewer:** `.opencode/agents/meta-creative-reviewer.md` with OpenCode V2 permission list, `mode: subagent`, denying edit/shell/web/subagent/external directory/glob/grep and secret reads.

## 5. MuAPI MCP configuration

- Config in `opencode.json`: `mcp.servers.muapi` = `{ "type": "remote", "url": "https://api.muapi.ai/mcp", "oauth": false, "headers": { "Authorization": "Bearer {env:MUAPI_API_KEY}" } }`.
- Hosted Streamable HTTP server; no local package, CLI install, or OAuth sign-in is required for OpenCode. The user creates an API key at `https://muapi.ai/dashboard` or `https://muapi.ai/access-keys` and sets `MUAPI_API_KEY` in the environment where OpenCode runs. `.env.example` carries only a placeholder.
- Documentation: `https://muapi.ai/docs/mcp` and `https://opencode.ai/docs/mcp-servers`.
- Live tool names observed through the hosted server on 2026-12-26: `muapi_image_generate`, `muapi_image_edit`, `muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`, `search_models`.
- If unauthenticated tool calls return `-32001 Missing credentials`, set/reload `MUAPI_API_KEY` in the OpenCode process; stay planning-only until authenticated. `opencode mcp list` showing connected only proves transport/tool discovery, not credential validity.

## 6. Verification

```bash
npm test
node scripts/validate-opencode.mjs
node scripts/validate-strategy.mjs templates/strategy-example.md --strict-assets
node scripts/validate-campaign-preflight.mjs templates/campaign-preflight.example.json
opencode mcp list
```

No live provider generation call was made. Tests cover the skill/reviewer presence, adaptation guards, MuAPI tool references, single-reference and cost-gate guards, and all existing validators.

## 7. Known limits

- **No live provider call was made or is made by tests.** Without an approved authenticated adapter and credential in the live session, the skill stays planning-only.
- **Hosted MCP is narrower than raw model endpoints.** The raw MuAPI Nano Banana 2 edit endpoint accepts an images list; hosted `muapi_image_edit` exposes only one `image_url` string. Hosted `muapi_image_generate` exposes `width`/`height`/`aspect_ratio`/`num_images` but not the raw model's `resolution`/`google_search`/`output_format` parameters. Re-verify the live schema before relying on new fields and never bypass the hosted MCP tool.
- **Cost fields are not returned by observed MCP image tools.** `muapi_account_balance` is USD/currency, while model pages publish a credit-denominated estimate; do not assume a conversion or reported per-call cost. Label estimates with source/date and use observed balance deltas as evidence only.
- **Prompt library templates remain reference text.** Some templates are designed around tall feed ratios; render at the selected model/live-schema supported ratio and crop downstream where needed. `image-ad-clone` template authoring is not adapted.
- **No standalone bypass.** Unlike the upstream standalone skill, generation here requires a validated strategy and the `meta-ad-creative` manifest; this keeps preflight/digest integrity intact.
- **Reviewer agents are prompt-level checks**, matching the existing workspace pattern; they do not execute scripts or independently inspect binary pixels. File verification is performed by the parent agent and recorded in the manifest.
- **No Meta upload/writes.** `meta-campaigns`/preflight rules remain the only path to Meta, paused-first with separate activation approval.
