---
name: meta-business-context
description: Interview the business and fill the eight files in context/ (identity, audience, voice, positioning, offers, results, funnel, frameworks). Use when the user runs /meta-context, asks to set up or update business context, says their context is a template or full of UNKNOWN fields, or before strategy/creative work when context is missing. Also use when the user wants public social profiles researched with Agent Reach to inform brand identity, voice, visual style, or posting patterns.
---

# Meta Business Context

Fill the eight business context files through a structured interview. This adapts the upstream `cc-business-context` interview to OpenCode. The workspace router is `AGENTS.md` — do not write a `CLAUDE.md` and do not modify `AGENTS.md`.

Optionally research the brand's public social profiles first to bring evidence into the interview. Research is read-only and never replaces user confirmation.

## Inputs

Read before asking anything:

- `AGENTS.md`
- `context/README.md`
- all eight files in `context/`: `identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md`
- any brand knowledge base file or path the user supplied in `$ARGUMENTS`
- any social profile URLs or handles the user supplied, plus the requested depth (high-level or advanced)

## Hard rules

1. **Never invent facts.** If the user does not know, was not asked, or gave a vague answer, leave the field as `UNKNOWN`. Never infer prices, numbers, names, review quotes, URLs, or credentials.
2. **Never overwrite confirmed business facts** without showing the draft change and getting explicit confirmation. Preserve existing values in files that already have `status: complete` or `in_progress`.
3. **Quote the user's wording verbatim** for customer language (`audience.md`) and voice examples (`voice.md`). Do not polish quotes. Quote social captions verbatim and label them as observed until the user confirms they represent the brand voice.
4. **No secrets.** Do not write API keys, tokens, passwords, or personal customer data into context files.
5. **Only edit `context/*.md`.** Do not change `opencode.json`, `AGENTS.md`, or scripts.
6. **Social research is optional, read-only, and evidence-based.** Use the local `agent-reach` CLI for high-level research. Use the `agent-reach-cloud` MCP server only for advanced research and only after explicit user approval of potentially paid calls. Never install channels, log in for the user, post, comment, or trigger transcription without explicit approval. Do not store raw payloads or personal data in `context/`.

## Workflow

### 1. Assess current state

Inspect frontmatter `status` and count `UNKNOWN` fields per file. Tell the user which files are `template`, `in_progress`, or `complete`, and summarize open gaps. If a file already has confirmed content, interview only its `UNKNOWN` fields unless the user asks for a full refresh.

### 2. Optional knowledge base first

If the user provides a brand document, read it and pre-fill candidate answers. Confirm each answer with the user before writing. Do not treat the document as confirmation for fields it does not cover.

### 3. Optional social media profile research

Run this step only when the user supplies profile URLs or handles or asks for social research. It is optional and does not replace the interview. If the user only wants the interview, skip to step 4.

**Choose the depth**

| Depth | When | Tool |
|---|---|---|
| High-level (default) | Profile/bio, recent posts, voice, visual style, content patterns | Local `agent-reach` CLI |
| Advanced | Deeper account analysis, engagement baselines, breakout posts, selected post media/comments/transcripts | `agent-reach-cloud` MCP server |

**Confirm scope and ownership**

- Collect the exact profile URLs or handles and platform for each account.
- Confirm the account belongs to the brand (or is an authorized founder/executive profile). If ownership is ambiguous, label it a candidate and ask before using it.
- Use public brand profiles only. Do not collect personal customer data or private account content.
- For advanced research, state that `agent-reach-cloud` calls may be paid and get explicit approval before the first call. Do not invent a budget cap; use the user's cap if they give one.

**High-level research with the local CLI**

1. Run `agent-reach channels` to confirm the platform's available actions.
2. Read the profile and a bounded sample of recent posts. Prefer 6–12 recent posts per platform and record the date window. Examples:
   - `agent-reach instagram profile <handle>`
   - `agent-reach instagram posts <handle> --limit 12`
   - `agent-reach twitter profile <handle>`
   - `agent-reach twitter tweets <handle> --limit 12`
   - `agent-reach facebook profile <page>`
   - `agent-reach read <url>`
3. Use only the actions the channel exposes. If a platform has no profile action (for example LinkedIn), use `agent-reach read <url>` on public pages or skip it and note the gap.
4. If a local `agent-reach` MCP (not `agent-reach-cloud`) is mounted and covers the platform, follow the `agent-reach` skill's MCP-first rule instead of the CLI. Do not use `agent-reach-cloud` for high-level work.
5. On `NEED_LOGIN`, `NEED_SETUP`, `RATE_LIMITED`, `PLATFORM_BLOCKED`, or `TIMEOUT`, stop that attempt and report the gap. Do not loop, switch accounts, or log in for the user.

**Advanced research with the `agent-reach-cloud` MCP server**

Use only after the user asks for advanced or deeper analysis and approves the call. Follow the MCP tool descriptions.

1. Start with `creator_inspect` for each approved profile: pass the profile URL or `<platform>:<uid>` (or a bare handle with `platform`), and request `include: ["profile", "recent_posts", "baseline"]`. Use `breakout_multiple` only when the user wants breakout posts.
2. Use `read` on selected `item.url` posts for full captions, images, video first frames, or transcripts. Set `include_images`, `include_comments`, or `include_transcript` only when needed and approved; comments and transcripts can add cost.
3. Use `search` only for cross-platform discovery or brand-mention checks that the approved scope requires. Do not use `trend_scan` for a single account's profile or history.
4. Do not use `people_resolve` or contact/email discovery for brand context research.
5. If a call returns `queued` or `running` with a `task_ref`, continue with `read(ref=task_ref)` as the tool directs. Do not retry blindly.

**Analyze and present**

Produce a concise research brief before changing any context file. Include source URLs, access date, sample size/window, and separate **Observed** from **Inferred**. Cover:

- **Brand identity/profile:** name, bio, positioning, value proposition, links, categories, highlights, pinned content, founder/face-of-brand cues.
- **Brand voice:** tone, personality, vocabulary, sentence length, emoji/hashtag habits, CTAs, humor/formality. Quote captions verbatim as examples.
- **Design system:** colors, typography, logo usage, layout, image/video style, templates, thumbnails, recurring visual motifs. Only assess visuals you actually inspected; otherwise write "not assessed".
- **Posting styles and patterns:** formats (static, carousel, reel/short, story, thread, video), cadence, content pillars, hooks, CTAs, hashtags, top/pinned vs recent posts, cross-platform differences, and engagement signals available from the tool.
- **Gaps:** inaccessible profiles, login walls, missing visuals, or platforms not covered.

Do not treat engagement or longevity as proof of conversions or revenue. Do not infer customer language, prices, results, or claims from brand posts.

**Map findings to context files (after confirmation)**

| Research finding | Candidate context file |
|---|---|
| Name, description, links, founder cues, brand assets/design system | `context/identity.md` |
| Tone, vocabulary, do/don't examples, formatting, voice references | `context/voice.md` |
| One-liner, promise, mechanism, competitors explicitly stated | `context/positioning.md` |
| Audience cues explicitly stated by the brand | `context/audience.md` |
| Offers, prices, results, funnel steps, named frameworks only when explicitly evidenced | `offers.md`, `results.md`, `funnel.md`, `frameworks.md` |

Present the proposed field changes and get explicit confirmation before writing. Leave unsupported fields as `UNKNOWN`. Design-system observations that do not fit an existing field stay in the research brief; do not create new context files.

### 4. Interview one section at a time

Run the eight sections in order. Ask conversationally, one question at a time — do not dump a questionnaire. If an answer is thin, ask at most two follow-ups, then move on. Target 3–4 minutes per section.

| # | File | Ask about |
|---|---|---|
| 1 | `context/identity.md` | Business name, one-sentence description, model, founder(s), origin, mission |
| 2 | `context/audience.md` | ICP profile, top 3 pains, verbatim customer words, already tried, root-cause belief, where they are, buying triggers |
| 3 | `context/voice.md` | Personality adjectives, tone, energy, vocabulary, 3 do examples, 3 don't examples, formatting |
| 4 | `context/positioning.md` | One-liner, big promise, unique mechanism, not-for list, competitors and differentiation |
| 5 | `context/offers.md` | Every offer, price, deliverables, format, buyer, guarantee, lead offer, back-end, ascension path |
| 6 | `context/results.md` | Headline numbers with definitions, 3–5 case studies, testimonials, media mentions, authority markers, claims restrictions |
| 7 | `context/funnel.md` | Top of funnel, opt-in, nurture, sales mechanic, conversion time, post-purchase, measurement |
| 8 | `context/frameworks.md` | Named framework, steps/pillars, origin, elevator pitch, or closest repeatable process |

Guided prompts for each field are in the `<!-- Guided prompt -->` comments in each template. Use them to turn a blank `UNKNOWN` into a question.

### 5. Draft, confirm, write

For each section:

1. Synthesize answers into the existing file structure, keeping the heading layout and field labels.
2. Show the draft or a concise diff to the user before writing.
3. On confirmation, write `context/<section>.md` using the Write or Edit tool.
4. Update frontmatter: `status: in_progress` if any required field remains `UNKNOWN`, `status: complete` when all fields are confirmed or explicitly `NOT APPLICABLE`, and set `Last updated` to today's date (`YYYY-MM-DD`).

### 6. Ask gap questions before finishing

After all eight sections, list every remaining `UNKNOWN` field grouped by file. Ask the user to fill the ones that matter now; leave declined fields as `UNKNOWN` and mark them as accepted gaps in your summary. Never replace a gap with an assumption.

If the user says they do not know a field, keep `UNKNOWN`. If they say a field does not apply, write `NOT APPLICABLE` with the user's reason rather than deleting the field.

### 7. Verify and report

- All eight files exist in `context/` with valid frontmatter.
- No placeholder values other than `UNKNOWN` or `NOT APPLICABLE` were introduced.
- Report: files written, fields confirmed, remaining `UNKNOWN` fields, and any facts the user should review.
- If social research was used, report the profiles reviewed, access date/window, and which findings were confirmed, left as observations, or marked as gaps.
- Remind the user the files are editable Markdown and downstream workflows read them from `AGENTS.md`.

## Do not

- Do not fill gaps from general knowledge, competitor research, earlier assumptions, or unconfirmed social observations.
- Do not write marketing copy or strategy here; only capture business truth.
- Do not run `/meta-research`, `/meta-funnel`, or other research workflows. The only permitted external research is the optional social profile research in step 3.
- Do not use social research to infer customer language, prices, results, or claims; record only what is explicitly evidenced and confirmed.
- Do not store raw scraped payloads, tokens, or personal data in `context/`.
