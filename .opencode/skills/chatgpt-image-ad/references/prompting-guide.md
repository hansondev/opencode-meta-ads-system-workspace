# gpt-image-2 prompting guide (chatgpt-image-ad)

Model-specific brain for generating standalone Meta ad creatives with **ChatGPT
Image 2** (`gpt-image-2`) through the **MuAPI hosted MCP server** (`muapi`,
`https://api.muapi.ai/mcp`) or another approved adapter available in the live
OpenCode session.

The shared template library (37 validated ad-format templates with per-model
notes) lives in this workspace as a read-only reference at
`.opencode/skills/nano-banana-image-ad/references/prompt-library.md`. Check it
before composing a fresh prompt.

## What gpt-image-2 is good at

Pick this skill (over `nano-banana-image-ad`) when the ad's success depends on
any of these:

- **Dense text fidelity**: table rows, chat bubbles, ChatGPT-response panels, comment threads, Slack messages, comparison tables, Apple Notes lists, weather and forecast UI, fake search results pages.
- **UI mimicry**: iOS dialogs, iMessage threads, AirDrop modals, Google search pages, Slack conversations, Apple Notes / Calendar / Weather, dating-app cards. gpt-image-2 reproduces these patterns faithfully.
- **Logo and wordmark legibility**: publication wordmarks, brand wordmarks, small-caps subheads, monospace numbers.
- **Typography-led layouts**: brutalist big-statement hero quotes, magazine mastheads, editorial article heroes, condensed-sans hero stats.
- **Diagrammatic layouts**: flowcharts, stacked-bar comparisons, calendar timelines, annotated callouts with arrows.

## What gpt-image-2 struggles with

If any of these are core to the ad, prefer **`nano-banana-image-ad`** instead:

- **Photoreal handheld objects**: held-up whiteboard signs, handwritten napkin testimonials, flatlay product photography with rich material rendering (leather + metal + fabric textures side by side).
- **Aspirational lifestyle photography**: full-bleed scenic backgrounds with naturalistic lighting.
- **Stop-motion / claymation / Pixar / clay textures**: anything needing material-based realism.
- **Subject continuity with one reference**: `nano-banana-image-ad` can pass one reference image through the hosted MuAPI `muapi_image_edit` tool; use it when the scene needs one consistent character, product, or style anchor. Multiple references are not exposed by either hosted MuAPI image-edit tool as observed 2026-12-26, so plan a single reference or stay planning-only.

## Hard limits (MuAPI hosted MCP, observed 2026-12-26)

1. **Model family is `gpt-image-2`.** The live hosted MCP enum includes `gpt-image-2` plus endpoint slugs `gpt-image-2-text-to-image` (for `muapi_image_generate`) and `gpt-image-2-image-to-image` (for `muapi_image_edit`). Verify the live schema and record the exact slug used.
2. **One reference image per `muapi_image_edit` call** on the hosted MCP schema (`image_url` string). The REST GPT Image 2 image-to-image endpoint accepts `images_list` (up to 16 URLs), but the hosted MCP tool does not expose a multi-image field. Do not claim multi-reference support on hosted MCP.
3. **Aspect ratios (GPT Image 2 REST schema):** `auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4` only. No `4:5` or `2:3`; render `1:1` or `9:16` and crop downstream before upload.
4. **Variant count:** `muapi_image_generate` / `muapi_image_edit` expose `num_images` 1-4 (hosted MCP schema). Estimate cost per image and confirm returned outputs; prefer N=1 for calibration.
5. **No platform/screenshot chrome** in output (the no-chrome suffix is always on unless the concept genuinely requires simulated chrome and the user agrees).
6. **Edge-safe rule always on**: text and focal subjects inside the central 84% of the canvas.
7. **Glyph-safety rule always on**: plain words inside body-text blocks; emoji OK in headlines.
8. **Two-column comparison prompts must state BOTH columns' values explicitly** or the model duplicates one set into both columns.

## Composing the prompt

When writing or completing a prompt, anchor on:

- **Subject and pose**
- **Lighting and time of day**
- **Lens / framing**
- **Color palette / mood**: pull from `context/identity.md`, `context/voice.md`, and the other `context/` files.
- **Composition**: rule of thirds, leading lines, regions described in vertical order (top X%, middle, bottom).
- **Negative space for text overlay** if the ad carries headline or body copy.
- **Reference roles**: if a reference is passed, name its role explicitly ("the product in the reference image", "the brand wordmark in the reference image"). The hosted MuAPI `muapi_image_edit` tool takes one `image_url`.
- **Standalone-creative scope**: never describe iOS chrome, Sponsored badges, engagement counts, or platform UI. The no-chrome guard catches violations, but write the prompt as if the rule is on you.
- **gpt-image-2 strengths to lean on**: explicit typography (font weight and size feel), UI proportions ("iOS dialog with rounded corners, about 24px radius"), small-text body content treated as exact strings, exact element counts ("EXACTLY THREE message rows").

Show the rewritten prompt to the user as one block, say which template (if any)
it is based on, and loop on "use / edit / start over" until approved.

## Always-on safety suffixes (append all three to every prompt)

There is no script auto-appending these: **you** append them to the end of every
image-ad prompt before generating. They fix recurring rendering failures across
every modern image model and total about 1,575 characters, well under prompt
caps. Do not silently drop them; skip the no-chrome guard only when the ad's
concept genuinely requires simulated platform chrome and the user has agreed.

### 1. NO_CHROME_SUFFIX

```
[NO PLATFORM CHROME] Render only the standalone ad creative (the static image uploaded to Meta),
not a screenshot of how it displays in-feed. Exclude: iOS device chrome (status bar, home indicator);
platform brand-row above the ad (avatar + handle + Sponsored / Saved label); post body / caption text;
link-card footer (URL + headline + button); engagement rows (likes / comments / shares counts,
Followed-by, View comments); action buttons (Like / Comment / Share / Save); comment input boxes;
platform tab/nav bars (Instagram, Facebook, Twitter); Story chrome (progress bars, story header,
swipe-up arrows). Just the standalone image.
```

### 2. SAFE_ZONE_SUFFIX

```
[EDGE-SAFE] All text, headlines, CTAs, table headers, sign/board content, product wordmarks, and
key focal subjects must fit within the central 84% of the canvas (~8% padding from every edge).
Backgrounds and divider lines may bleed; text and focal elements may NOT touch or extend off any edge.
If a tall focal subject doesn't fit at the requested aspect ratio, scale it DOWN. Never crop a
headline, never let text run off-frame, never cut off the top/bottom of a sign, board, or product.
```

### 3. GLYPH_SAFETY_SUFFIX

```
[TEXT FIDELITY] Inside body-text blocks (chat bubbles, message threads, comment text, ChatGPT
responses, dense paragraphs): plain words only. NO emoji, NO unicode glyphs, NO special characters
mid-sentence. Emoji OK in headlines and short large-text positions where the prompt explicitly calls
for them. Render the EXACT count of conversation elements the prompt specifies. Do not invent
additional comments, messages, replies, or responses.
```

## Retry mode (when a variant fails visual QA)

Regenerate with a **revised** prompt that explicitly corrects the defect. Never
resend the same payload expecting a different outcome.

Common gpt-image-2 defects and their fixes:

- **Garbled small text**: "Render <specific text block> at LARGE size, occupying at least 25% of the canvas height. Plain English words only, no glyph artifacts." Fewer words beats more rules.
- **Wrong element count** (asked for 3 Slack messages, got 4): explicit count, for example "EXACTLY THREE message rows, no fourth row, no scroll cutoff at the bottom."
- **Wordmark drift**: upload the actual wordmark file via `muapi_upload_image`, pass it as `image_url` to `muapi_image_edit`, and name it in the prompt ("the brand wordmark from the reference image").
- **UI proportion drift** (iOS dialog too small): "The iOS dialog occupies the central 70% of the canvas width."
- **Duplicated comparison columns**: restate both columns' values explicitly, item by item.

**Retry cap:** 2 regeneration attempts per variant (3 total including the first). If defects remain, stop, show the best attempt, and ask the user how to proceed. Each retry is a billable MuAPI operation gated by the approval allowance.

## Out of scope, fail clearly

- Meta upload: `meta-campaigns` / `/meta-preflight` / `/meta-create-paused` (creates everything paused; activation needs explicit human confirmation).
- Ad copy: `/meta-copy` (`human-ad-copy`).
- Video, carousel, DCO: image only.
- Nano Banana generation: `nano-banana-image-ad`.
- MuAPI account/key management: user manages the dashboard; this skill only reads balance when useful.
- Adding templates to the library: not adapted in this workspace; the library is read-only.
