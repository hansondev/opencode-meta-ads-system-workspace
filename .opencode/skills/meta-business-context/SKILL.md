---
name: meta-business-context
description: Interview the business and fill the eight files in context/ (identity, audience, voice, positioning, offers, results, funnel, frameworks). Use when the user runs /meta-context, asks to set up or update business context, says their context is a template or full of UNKNOWN fields, or before strategy/creative work when context is missing.
---

# Meta Business Context

Fill the eight business context files through a structured interview. This adapts the upstream `cc-business-context` interview to OpenCode. The workspace router is `AGENTS.md` — do not write a `CLAUDE.md` and do not modify `AGENTS.md`.

## Inputs

Read before asking anything:

- `AGENTS.md`
- `context/README.md`
- all eight files in `context/`: `identity.md`, `audience.md`, `voice.md`, `positioning.md`, `offers.md`, `results.md`, `funnel.md`, `frameworks.md`
- any brand knowledge base file or path the user supplied in `$ARGUMENTS`

## Hard rules

1. **Never invent facts.** If the user does not know, was not asked, or gave a vague answer, leave the field as `UNKNOWN`. Never infer prices, numbers, names, review quotes, URLs, or credentials.
2. **Never overwrite confirmed business facts** without showing the draft change and getting explicit confirmation. Preserve existing values in files that already have `status: complete` or `in_progress`.
3. **Quote the user's wording verbatim** for customer language (`audience.md`) and voice examples (`voice.md`). Do not polish quotes.
4. **No secrets.** Do not write API keys, tokens, passwords, or personal customer data into context files.
5. **Only edit `context/*.md`.** Do not change `opencode.json`, `AGENTS.md`, or scripts. Do not run paid or external calls.

## Workflow

### 1. Assess current state

Inspect frontmatter `status` and count `UNKNOWN` fields per file. Tell the user which files are `template`, `in_progress`, or `complete`, and summarize open gaps. If a file already has confirmed content, interview only its `UNKNOWN` fields unless the user asks for a full refresh.

### 2. Optional knowledge base first

If the user provides a brand document, read it and pre-fill candidate answers. Confirm each answer with the user before writing. Do not treat the document as confirmation for fields it does not cover.

### 3. Interview one section at a time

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

### 4. Draft, confirm, write

For each section:

1. Synthesize answers into the existing file structure, keeping the heading layout and field labels.
2. Show the draft or a concise diff to the user before writing.
3. On confirmation, write `context/<section>.md` using the Write or Edit tool.
4. Update frontmatter: `status: in_progress` if any required field remains `UNKNOWN`, `status: complete` when all fields are confirmed or explicitly `NOT APPLICABLE`, and set `Last updated` to today's date (`YYYY-MM-DD`).

### 5. Ask gap questions before finishing

After all eight sections, list every remaining `UNKNOWN` field grouped by file. Ask the user to fill the ones that matter now; leave declined fields as `UNKNOWN` and mark them as accepted gaps in your summary. Never replace a gap with an assumption.

If the user says they do not know a field, keep `UNKNOWN`. If they say a field does not apply, write `NOT APPLICABLE` with the user's reason rather than deleting the field.

### 6. Verify and report

- All eight files exist in `context/` with valid frontmatter.
- No placeholder values other than `UNKNOWN` or `NOT APPLICABLE` were introduced.
- Report: files written, fields confirmed, remaining `UNKNOWN` fields, and any facts the user should review.
- Remind the user the files are editable Markdown and downstream workflows read them from `AGENTS.md`.

## Do not

- Do not fill gaps from general knowledge, competitor research, or earlier assumptions.
- Do not write marketing copy or strategy here; only capture business truth.
- Do not run `/meta-research`, `/meta-funnel`, or any paid provider call.
