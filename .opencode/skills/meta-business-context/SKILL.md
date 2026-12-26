---
name: meta-business-context
description: Interview the business and fill the eight files in context/ (identity, audience, voice, positioning, offers, results, funnel, frameworks). Use when the user runs /meta-context, asks to set up or update business context, says their context is a template or full of UNKNOWN fields, or before strategy/creative work when context is missing. Also use when the user wants the business website or public social profiles researched to shorten the interview with evidence-backed single-select or multi-select answer suggestions.
---

# Meta Business Context

Fill the eight business context files through a structured interview. This adapts the upstream `cc-business-context` interview to OpenCode. The workspace router is `AGENTS.md` — do not write a `CLAUDE.md` and do not modify `AGENTS.md`.

After the user gives the business name, website, and social profiles (when they exist), research public business information with the available read-only web tools. Use findings to tailor each section's questions and answer suggestions, while carrying the user's answers forward across sections. Research is read-only and never replaces user confirmation.

## Inputs

Read before asking anything:

- `AGENTS.md`
- `context/README.md`
- all eight files in `context/`: `identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md`
- any brand knowledge base file or path the user supplied in `$ARGUMENTS`
- any business name, website URL, or social profile URLs/handles the user supplied, plus the requested research depth (high-level or advanced)

## Hard rules

1. **Never invent facts.** Suggested answers are evidence-backed candidates, not confirmed facts. If the user does not know, was not asked, or gave a vague answer, leave unsupported fields as `UNKNOWN`. Never invent prices, numbers, names, review quotes, URLs, or credentials.
2. **Never overwrite confirmed business facts** without showing the draft change and getting explicit confirmation. Preserve existing values in files that already have `status: complete` or `in_progress`. Treat an accepted suggestion as confirmed only when the user explicitly accepts or corrects it.
3. **Quote the user's wording verbatim** for customer language (`audience.md`) and voice examples (`voice.md`). Do not polish quotes. Quote public captions or website wording verbatim and label them as observed until the user confirms they represent the brand voice.
4. **No secrets.** Do not write API keys, tokens, passwords, or personal customer data into context files.
5. **Only edit `context/*.md`.** Do not change `opencode.json`, `AGENTS.md`, or scripts. Keep the running interview state in the conversation, not in a separate file.
6. **Public business research is read-only and evidence-based.** Use whichever connected read-only tool fits the source: TinyFish MCP (`search`, `fetch_content`), the local `agent-reach` CLI or its local MCP, or available built-in search/fetch tools. If a tool is unavailable or fails, try another available read-only tool for that source, then note the gap and continue the interview. Use `agent-reach-cloud` only for advanced research after explicit approval of potentially paid calls. Never install channels, log in for the user, post, comment, or trigger transcription without explicit approval. Do not store raw payloads or personal data in `context/`.

## Workflow

### 1. Assess current state

Inspect frontmatter `status` and count `UNKNOWN` fields per file. Tell the user which files are `template`, `in_progress`, or `complete`, and summarize open gaps. If a file already has confirmed content, interview only its `UNKNOWN` fields unless the user asks for a full refresh.

### 2. Gather business anchors first

Ask for the business name first, then the business website and public social profile URLs or handles. Website and profiles may be skipped. If any were already supplied in `$ARGUMENTS`, confirm them instead of asking again. Confirm each profile belongs to the business (or an authorized founder/executive profile); if ownership is ambiguous, label it a candidate and ask before using it.

If the user supplies a brand document, read it as candidate evidence too. Do not treat a document as confirmation for fields it does not cover.

### 3. Research public business context

After the anchors are supplied, gather as much relevant public context as the available tools allow before the interview, then revisit targeted sources as each section comes up. Do not re-fetch the same page or profile unless something needs checking. Keep research to public business information:

- **Website:** Read public pages relevant to the eight sections (home, about, products/services, pricing, FAQ, contact) with TinyFish `fetch_content` or `agent-reach read <url>`.
- **Social profiles:** Read public brand profiles and a bounded sample of recent posts with the local `agent-reach` CLI or its local MCP, or another available read-only tool covering that platform.
- **Public search:** Search the business name and website, plus section-specific terms when needed, with the first available tool (TinyFish `search`, `agent-reach`, or built-in web search). Search results locate pages; read the page before treating a detail as observed.

If a source is unavailable, blocked, or returns nothing useful, note the gap and continue the interview. If the user asks to skip web research, proceed with the interview.

**Choose the depth**

| Depth | When | Tool |
|---|---|---|
| High-level (default) | Website, profile/bio, recent posts, voice, visual style, content patterns | TinyFish, local `agent-reach` CLI/MCP, or available search/fetch |
| Advanced | Deeper account analysis, engagement baselines, breakout posts, selected post media/comments/transcripts | `agent-reach-cloud` MCP server |

Use public brand pages and profiles only. Do not collect personal customer data or private account content. For advanced research, state that `agent-reach-cloud` calls may be paid and get explicit approval before the first call. Do not invent a budget cap; use the user's cap if they give one.

**High-level profile research with the local CLI**

1. Run `agent-reach channels` to confirm the platform's available actions.
2. Read the profile and a bounded sample of recent posts. Prefer 6–12 recent posts per platform and record the date window. Examples:
   - `agent-reach instagram profile <handle>`
   - `agent-reach instagram posts <handle> --limit 12`
   - `agent-reach twitter profile <handle>`
   - `agent-reach twitter tweets <handle> --limit 12`
   - `agent-reach facebook profile <page>`
   - `agent-reach read <url>`
3. Use only the actions the channel exposes. If a platform has no profile action (for example LinkedIn), read the public page with `agent-reach read <url>` or TinyFish `fetch_content`, then skip it and note the gap if it remains inaccessible.
4. If a local `agent-reach` MCP (not `agent-reach-cloud`) is mounted and covers the platform, follow the `agent-reach` skill's MCP-first rule instead of the CLI. Do not use `agent-reach-cloud` for high-level work.
5. On `NEED_LOGIN`, `NEED_SETUP`, `RATE_LIMITED`, `PLATFORM_BLOCKED`, or `TIMEOUT`, stop that tool's attempt and try an available read-only alternative once for the same source; if it also fails, report the gap. Do not loop, switch accounts, or log in for the user.

**Advanced research with the `agent-reach-cloud` MCP server**

Use only after the user asks for advanced or deeper analysis and approves the call. Follow the MCP tool descriptions.

1. Start with `creator_inspect` for each approved profile: pass the profile URL or `<platform>:<uid>` (or a bare handle with `platform`), and request `include: ["profile", "recent_posts", "baseline"]`. Use `breakout_multiple` only when the user wants breakout posts.
2. Use `read` on selected `item.url` posts for full captions, images, video first frames, or transcripts. Set `include_images`, `include_comments`, or `include_transcript` only when needed and approved; comments and transcripts can add cost.
3. Use `search` only for cross-platform discovery or brand-mention checks that the approved scope requires. Do not use `trend_scan` for a single account's profile or history.
4. Do not use `people_resolve` or contact/email discovery for brand context research.
5. If a call returns `queued` or `running` with a `task_ref`, continue with `read(ref=task_ref)` as the tool directs. Do not retry blindly.

**Analyze and present**

Produce a concise research brief before changing any context file. Include source URLs, access date, sample size/window, and separate **Observed** from **Inferred**. Cover:

- **Brand identity/profile:** name, bio, positioning, value proposition, links, categories, highlights, pinned content, founder/face-of-brand cues. Include what the website says about the business, model, team, and mission.
- **Brand voice:** tone, personality, vocabulary, sentence length, emoji/hashtag habits, CTAs, humor/formality. Quote captions or website copy verbatim as examples.
- **Design system:** colors, typography, logo usage, layout, image/video style, templates, thumbnails, recurring visual motifs. Only assess visuals you actually inspected; otherwise write "not assessed".
- **Posting styles and patterns:** formats (static, carousel, reel/short, story, thread, video), cadence, content pillars, hooks, CTAs, hashtags, top/pinned vs recent posts, cross-platform differences, and engagement signals available from the tool.
- **Gaps:** inaccessible websites or profiles, login walls, missing visuals, or platforms/sources not covered.

Do not treat engagement or longevity as proof of conversions or revenue. Do not infer customer language, prices, results, or claims from brand posts or vague web mentions. A price, offer, result, or claim stated explicitly on a business-controlled page may be offered as a sourced suggestion, but record it only after the user confirms it.

**Map findings to context files (after confirmation)**

| Research finding | Candidate context file |
|---|---|
| Name, description, links, founder cues, brand assets/design system, website details | `context/identity.md` |
| Tone, vocabulary, do/don't examples, formatting, voice references | `context/voice.md` |
| One-liner, promise, mechanism, competitors explicitly stated | `context/positioning.md` |
| Audience cues explicitly stated by the brand | `context/audience.md` |
| Offers, prices, results, funnel steps, named frameworks only when explicitly evidenced | `offers.md`, `results.md`, `funnel.md`, `frameworks.md` |

Present the proposed field changes and get explicit confirmation before writing. Leave unsupported fields as `UNKNOWN`. Design-system observations that do not fit an existing field stay in the research brief; do not create new context files.

### 4. Interview one section at a time

**Track answers across sections.** Keep a running interview state in the conversation and update it after every reply:

- confirmed answers, with the section and field each one belongs to
- source-backed observations, with source URL and access date
- suggestions offered but not yet accepted
- contradictions, corrections, and changed answers
- open gaps, skipped answers, and `UNKNOWN` fields

Before each question, use the state to avoid re-asking answered fields, let earlier answers shape later questions (for example, the stated audience and offer inform positioning and funnel options), and flag any conflict with an earlier confirmed answer instead of silently resolving it. If the user corrects an earlier answer before its file is written, update the state and carry the correction forward. If that file was already written, show the changed draft for confirmation first. On resume, rebuild the state from existing `context/` files and the conversation.

**Offer suggested answers.** When the research and earlier answers support it, include a few concise suggested answer options with the question. Label their basis ("From your website...", "Suggested from your posts and your answer about..."), and allow a custom answer and "Not sure" so the user can always correct or decline. Treat an option as confirmed only when the user selects or accepts it. Ask openly without options for fields that need the user's own words or private facts (for example, verbatim customer language or actual results).

- Use **single-select** ("Choose one") when one option should win, such as primary business model, main conversion action, dominant tone, or core buyer.
- Use **multi-select** ("Choose all that apply") when several answers can coexist, such as audience pains, buying triggers, personality adjectives, content formats, channels, or offer deliverables.
- Choose the format from the question and context, not a fixed rule. Do not force mutually exclusive choices into multi-select or merge separate fields into one option. Record a custom answer as the user wrote it, not the nearest suggested option.

Run the eight sections in order. Ask conversationally, one question at a time — a question plus its inline suggested options is still one question; do not dump a questionnaire. If an answer is thin, ask at most two follow-ups, then move on. Target 3–4 minutes per section.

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

Guided prompts for each field are in the `<!-- Guided prompt -->` comments in each template. Use them with the research brief, running state, and earlier answers to turn a blank `UNKNOWN` into a tailored question and suggestions.

### 5. Draft, confirm, write

For each section:

1. Synthesize confirmed answers, including accepted suggestions and corrections to earlier sections, into the existing file structure while keeping the heading layout and field labels.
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
- If public business research was used, report the websites, profiles, and other sources reviewed, access date/window, and which findings were confirmed, left as observations, or marked as gaps.
- Remind the user the files are editable Markdown and downstream workflows read them from `AGENTS.md`.

## Do not

- Do not fill gaps from general knowledge, competitor research, earlier assumptions, unaccepted suggestions, or unconfirmed public observations.
- Do not write marketing copy or strategy here; only capture business truth.
- Do not run `/meta-research`, `/meta-funnel`, or other research workflows. The only permitted external research is the read-only public business research in step 3.
- Do not infer customer language, prices, results, or claims from brand posts or vague web mentions; record only what is explicitly evidenced and confirmed.
- Do not store raw scraped payloads, tokens, or personal data in `context/`.
