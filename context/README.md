# Business Context

This folder is the business truth layer that every research, strategy, creative, and reporting workflow reads from. It contains eight editable Markdown files adapted from the upstream `cc-business-context` component.

## Status convention

Each file starts with YAML frontmatter:

```yaml
---
status: template
---
```

Use one of these statuses:

| Status | Meaning |
|---|---|
| `template` | Untouched scaffold. Every field is `UNKNOWN`. |
| `in_progress` | Some fields confirmed by the user; the rest remain `UNKNOWN`. |
| `complete` | All fields confirmed by the user, or explicitly marked `NOT APPLICABLE` with a reason. |

Every missing or unconfirmed fact is written as `UNKNOWN`. Never fill a field with a plausible guess, example value, or placeholder statistic. If the user says they do not know or do not track it yet, leave it as `UNKNOWN` and list it as an open gap.

## Files

| File | Contains | Commonly read by |
|---|---|---|
| `identity.md` | Business, founders, origin, mission | All workflows |
| `audience.md` | ICP, pains, customer language, objections | Ad copy, strategy, competitor research, funnel work |
| `voice.md` | Personality, tone, vocabulary, do/don't examples | Ad copy, landing pages, organic content |
| `positioning.md` | One-liner, big promise, unique mechanism, anti-positioning, competitors | Ad copy, strategy, competitor research |
| `offers.md` | Offer ladder, prices, deliverables, guarantees, ascension path | Strategy, landing pages, sales materials |
| `results.md` | Headline numbers, case studies, testimonials, authority markers | Ad copy, landing pages, sales materials |
| `funnel.md` | Current customer journey from first touch to retention | Funnel design, strategy, tracking |
| `frameworks.md` | Proprietary methodology or repeatable process | Content, strategy, creative |

## Filling these files

Run `/meta-context` (skill: `meta-business-context`) to interview the business and fill the files interactively. You can also edit any file directly — they are plain Markdown. After editing, update `status` in the frontmatter and record the change date in `Last updated`.

Do not store secrets, API keys, tokens, customer personal data, or credentials in this folder.

## Rules for consumers

- Read the relevant files before producing output (see the router in `AGENTS.md`).
- Treat `UNKNOWN` as a gap to ask about. Do not silently substitute assumptions.
- Quote customer language verbatim where it appears.
- Keep business facts traceable: if the user changes one, update the source file rather than overriding it in downstream output.
