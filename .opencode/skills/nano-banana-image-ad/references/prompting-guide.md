# Nano Banana prompting guide (nano-banana-image-ad)

Model-specific brain for generating standalone Meta ad creatives with the
Nano Banana family (`nano-banana-2` text-to-image, `nano-banana-2-edit`
reference edit; Google's Gemini Flash Image) through the MuAPI hosted MCP
server or another approved image-generation adapter in this OpenCode Meta Ads
workspace.

The shared template library (37 validated ad-format templates with per-model
notes) was adapted from the upstream `image-ad-clone` skill and lives beside
this guide at `.opencode/skills/nano-banana-image-ad/references/prompt-library.md`.
Check it before composing a fresh prompt.

## What nano-banana is good at

Pick this skill (over `chatgpt-image-ad` / gpt-image-2) when the ad's success
depends on any of these:

- **Photoreal handheld objects**: held-up whiteboard signs, hand-lettered cardboard, handwritten napkin notes, sticky-note + product flatlays, letter-board signs. Nano Banana renders held-paper texture, marker bleed, and hand-shadow naturalism better than typography-first models.
- **Aspirational lifestyle photography**: full-bleed scenic backgrounds (sunset coastline, mountain trail, kitchen at golden hour) with naturalistic lighting and shallow depth of field.
- **Reference-guided brand fidelity**: use one product, wordmark, character,
  or style reference to anchor identity while the prompt supplies the scene.
  The model supports reference blending, but the hosted MuAPI
  `muapi_image_edit` schema currently exposes one `image_url` string, so this
  workspace passes at most one reference per call.
- **Subject continuity across runs**: pass the same hero portrait as a reference in every run and the character stays consistent.
- **Rich material rendering**: leather, metal, fabric, foil, glass, liquid, plasticine. Anywhere the brief says "photoreal" or "tactile".
- **Stop-motion / claymation / Pixar-adjacent aesthetics**: material-based realism that text-first models flatten.

## What nano-banana struggles with

If any of these are core to the ad, route to the `chatgpt-image-ad` skill
through `meta-ad-creative` instead of forcing this skill:

- **Dense small body text**: chat bubbles, ChatGPT-response panels, table rows, calendar blocks, Slack messages, comment threads, search results pages. Letters blur or rearrange at small size.
- **UI mimicry of specific platforms**: iOS Messages chrome, Slack window proportions, Google search layout. The aesthetic is close but not pixel-faithful.
- **Brand wordmark fidelity**: text wordmarks can drift if not passed as a reference image.
- **Condensed-sans / brutalist typography hero quotes**: letter-spacing and condensed letterforms shift run to run.
- **Crossword grids, AirDrop dialogs, fake comment threads**: anything where small-text fidelity inside a rectangular UI element is the whole gag.

## Hard limits (MuAPI hosted MCP; verify the live schema and current model docs)

1. **Default model slugs are `nano-banana-2` for text-to-image and `nano-banana-2-edit` for a reference edit.** The live hosted schema also lists other Nano Banana entries (`nano-banana`, `nano-banana-pro`, `nano-banana-2-lite`, `nano-banana-2-1`, `nano-banana-3`, and edit analogues). Use only an exact slug exposed in the live enum, record it, and never switch model families silently.
2. **At most one reference image** per hosted `muapi_image_edit` call, passed as a single `image_url` string. The hosted tool exposes no `images_list` or array field (the raw MuAPI model endpoint accepts an images list, but do not bypass the hosted tool). For several references, ask the user to choose one or stay planning-only; never claim multiple references were supplied.
3. **Aspect ratios:** MuAPI's Nano Banana 2 model docs currently list native options including `1:1`, `4:5`, `9:16`, `16:9`, `2:3`, `3:2`, `3:4`, `4:3`, `5:4`, and `21:9`; the hosted tool's `aspect_ratio` is a string. Verify the chosen ratio against the selected model's live schema and current docs. Render the closest supported ratio and crop downstream to the exact target when needed.
4. **No platform/screenshot chrome** in output (the no-chrome suffix is always on unless the concept genuinely requires simulated chrome and the user agrees).
5. **Edge-safe rule always on**: text and focal subjects inside the central 84% of the canvas.
6. **Glyph-safety rule always on**: plain words inside body-text blocks; emoji OK in headlines.

## Composing the prompt

When writing or completing a prompt, anchor on:

- **Subject and pose**
- **Lighting and time of day**: Nano Banana renders natural light beautifully. Specify "golden hour through east-facing window", "diffuse overhead studio softbox", "harsh midday sun with crisp shadows".
- **Lens / framing**: "35mm shallow depth of field", "macro extreme close-up", "wide environmental".
- **Color palette / mood**: pull from `context/voice.md`, `context/positioning.md`, `context/offers.md`, `context/identity.md`, and the brief; never invent facts marked `UNKNOWN`.
- **Composition**: rule of thirds, leading lines, region-by-region layout in vertical order (top X%, middle, bottom).
- **Negative space for text overlay** if the ad carries headline or body copy.
- **Reference roles**: name the reference explicitly. "The product in image 1", "the lighting and mood from image 1", "the character in image 1". Other scenes, materials, or brand rules belong in the prompt because the hosted MuAPI `muapi_image_edit` tool accepts only one source image.
- **Material specifics**: "subsurface scattering on skin", "satin foil reflectivity", "knit fabric weave", "marker bleed at stroke edges". Nano Banana renders material distinctions; lean into them.
- **Standalone-creative scope**: never describe iOS chrome, Sponsored badges, engagement counts, or platform UI.
- **Avoid keyword-soup prompts**: Nano Banana responds better to one well-written paragraph than to a comma-separated keyword list.
- **Approved copy only**: if the image carries a headline or claim, use the approved strategy copy or `copy-handoff.md` wording; never invent numbers, guarantees, or testimonials.

Show the rewritten prompt to the user as one block, say which template (if
any) it is based on, and loop on "use / edit / start over" until approved.

## Always-on safety suffixes (append all three to every prompt)

There is no script auto-appending these: **you** append them to the end of
every image-ad prompt before generating. They fix recurring rendering failures
across every modern image model and total about 1,575 characters, well under
prompt caps. Do not silently drop them; skip the no-chrome guard only when the
ad's concept genuinely requires simulated platform chrome and the user has
agreed.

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
resend the same payload expecting a different outcome. A regeneration is a new
billable MuAPI operation: run it only inside the retry allowance the approval
named (never more than 2 per variant), otherwise ask first.

Common nano-banana defects and their fixes:

- **Garbled small text**: if the text is essential, route to `chatgpt-image-ad` (gpt-image-2). Otherwise scale the text block up to occupy at least 30% of the canvas and re-render.
- **Wordmark drift**: pass the wordmark as the single reference image via `muapi_upload_image` and name it in the prompt ("the brand wordmark from image 1").
- **Wrong character identity across runs**: pass the hero portrait as the single reference image in every run, or describe the character consistently when no reference is available.
- **Extra fingers / wrong limb count**: add an explicit anatomy clause: "exactly two hands, five fingers each, anatomically correct arms, no extra limbs."
- **Melted or warped objects**: name the object's material and rigidity explicitly ("rigid aluminum bottle with crisp edges").

**Retry cap:** 2 regeneration attempts per variant (3 total including the
first). If defects remain, stop, show the best attempt, and ask the user how
to proceed.

## Out of scope, fail clearly

- Meta upload/campaigns: `meta-campaigns` (creates everything paused; activation needs explicit human confirmation).
- Ad copy: `/meta-copy` (`human-ad-copy`).
- Video, carousel, DCO: image only.
- gpt-image-2 or other typography-first generation: use the `chatgpt-image-ad` skill through `meta-ad-creative`.
- Adding templates to the library: not adapted in this workspace; treat the prompt library as read-only reference.
